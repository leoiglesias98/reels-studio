//! Private queue v1, independent from Mission 3 documents. Sources are references, never video BLOBs.
use crate::{
    artwork, composition,
    render::output::{self, Destination, Fingerprint, Stage},
    AuthorizedFile,
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs::{self, File, OpenOptions},
    path::{Path, PathBuf},
    time::Duration,
};
fn db(_: rusqlite::Error) -> String {
    "Fila indisponível (permissão, espaço, bloqueio ou corrupção). Dados preservados; não apague o banco.".into()
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Policy {
    Rename,
    Skip,
    Ask,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Input {
    pub source: AuthorizedFile,
    pub body: Value,
    pub destination: Destination,
    pub policy: Policy,
}
#[derive(Clone, Debug, Serialize)]
pub struct JobView {
    pub id: i64,
    pub name: String,
    pub output_name: String,
    pub state: String,
    pub progress: f64,
    pub message: String,
    pub revision: i64,
}
pub struct Job {
    pub view: JobView,
    pub input: Input,
    pub images: HashMap<String, Vec<u8>>,
    pub stage: Option<Stage>,
    pub replacement: Option<Fingerprint>,
}
#[derive(Serialize)]
pub struct Overview {
    pub jobs: Vec<JobView>,
    pub total: i64,
    pub finished: i64,
    pub waiting: i64,
    pub interrupted: i64,
    pub active: Option<JobView>,
    pub counts: HashMap<String, i64>,
    pub filtered_total: i64,
}
/// Explicit unlock matters on Unix: a fork child can temporarily share the open
/// file description even with CLOEXEC, retaining flock after the owner closes it.
struct QueueLock(File);
impl Drop for QueueLock {
    fn drop(&mut self) {
        let _ = self.0.unlock();
    }
}
pub struct QueueStore {
    // Fields drop in declaration order: close SQLite before releasing ownership.
    conn: Connection,
    _lock: QueueLock,
}
fn json<T: Serialize>(v: &T) -> Result<String, String> {
    serde_json::to_string(v).map_err(|_| "Dados da fila não puderam ser serializados.".into())
}
fn view(row: &rusqlite::Row<'_>) -> rusqlite::Result<JobView> {
    Ok(JobView {
        id: row.get(0)?,
        name: row.get(1)?,
        output_name: row.get(2)?,
        state: row.get(3)?,
        progress: row.get::<_, f64>(4)?.clamp(0., 1.),
        message: row.get(5)?,
        revision: row.get(6)?,
    })
}
const VIEW: &str = "id,name,output_name,state,progress,message,revision";
impl QueueStore {
    pub fn open(path: &Path) -> Result<Self, String> {
        for file in [
            path.to_path_buf(),
            PathBuf::from(format!("{}-lock", path.to_string_lossy())),
        ] {
            if let Ok(meta) = fs::symlink_metadata(&file) {
                if !meta.is_file() || meta.file_type().is_symlink() {
                    return Err("Fila e lock precisam ser arquivos regulares, sem links.".into());
                }
            }
        }
        let lock = OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(format!("{}-lock", path.to_string_lossy()))
            .map_err(|_| "Lock da fila inacessível.")?;
        lock.try_lock().map_err(|_| {
            "Outra instância controla a fila. Feche-a antes de exportar nesta instância."
        })?;
        let lock = QueueLock(lock);
        let mut conn = Connection::open(path).map_err(db)?;
        conn.busy_timeout(Duration::from_secs(5)).map_err(db)?;
        let version: i64 = conn
            .pragma_query_value(None, "user_version", |r| r.get(0))
            .map_err(db)?;
        if version > 1 {
            return Err(
                "Fila criada por versão mais recente. Atualize o aplicativo; dados preservados."
                    .into(),
            );
        }
        let check: String = conn
            .query_row("PRAGMA quick_check", [], |r| r.get(0))
            .map_err(db)?;
        if check != "ok" {
            return Err("Banco da fila corrompido; preserve os arquivos para recuperação.".into());
        }
        conn.execute_batch("PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;")
            .map_err(db)?;
        let tx = conn.transaction().map_err(db)?;
        if version == 0 {
            tx.execute_batch("CREATE TABLE jobs(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,output_name TEXT NOT NULL,state TEXT NOT NULL,progress REAL NOT NULL DEFAULT 0,message TEXT NOT NULL DEFAULT '',revision INTEGER NOT NULL DEFAULT 1,input TEXT NOT NULL,stage TEXT,replacement TEXT); CREATE TABLE assets(hash TEXT PRIMARY KEY,data BLOB NOT NULL); CREATE TABLE job_assets(job INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,key TEXT NOT NULL,hash TEXT NOT NULL REFERENCES assets(hash),PRIMARY KEY(job,key)); CREATE TABLE protected_sources(path TEXT PRIMARY KEY); PRAGMA user_version=1;").map_err(db)?;
        }
        tx.execute("UPDATE jobs SET state='interrupted',progress=0,message='Aplicativo interrompido. Reinicie esta tarefa do início; confira se já existe resultado na pasta.',revision=revision+1 WHERE state IN ('queued','running','publishing')",[]).map_err(db)?;
        tx.commit().map_err(db)?;
        conn.pragma_update(None, "journal_mode", "WAL")
            .map_err(db)?;
        Ok(Self { conn, _lock: lock })
    }
    pub fn protect_sources(&mut self, paths: &[PathBuf]) -> Result<(), String> {
        let tx = self.conn.transaction().map_err(db)?;
        for path in paths {
            tx.execute(
                "INSERT OR IGNORE INTO protected_sources(path)VALUES(?)",
                [path.to_string_lossy().as_ref()],
            )
            .map_err(db)?;
        }
        tx.commit().map_err(db)?;
        Ok(())
    }
    pub fn destination(&self, id: i64) -> Result<Destination, String> {
        let input: String = self
            .conn
            .query_row("SELECT input FROM jobs WHERE id=?", [id], |r| r.get(0))
            .map_err(db)?;
        let value: Input = serde_json::from_str(&input).map_err(|_| "Tarefa incompatível.")?;
        value.destination.revalidate()?;
        Ok(value.destination)
    }
    pub fn enqueue(
        &mut self,
        jobs: &[(AuthorizedFile, Value)],
        images: &HashMap<String, Vec<u8>>,
        destination: &Destination,
        pattern: &str,
        policy: Policy,
        protected: &[PathBuf],
    ) -> Result<usize, String> {
        self.enqueue_numbered(jobs, images, destination, pattern, policy, protected, None)
    }
    pub fn enqueue_numbered(
        &mut self,
        jobs: &[(AuthorizedFile, Value)],
        images: &HashMap<String, Vec<u8>>,
        destination: &Destination,
        pattern: &str,
        policy: Policy,
        protected: &[PathBuf],
        start_index: Option<i64>,
    ) -> Result<usize, String> {
        if start_index.is_some_and(|n| n < 1 || n > 1_000_000_000) {
            return Err("Índice de lote inválido.".into());
        }

        destination.revalidate()?;
        output::validate_pattern(pattern)?;
        if jobs.is_empty() {
            return Err("Selecione ao menos um vídeo analisado.".into());
        }
        let mut hashes = HashMap::new();
        let mut resource_bytes = 0usize;
        for (id, bytes) in images {
            artwork::inspect(bytes)?;
            resource_bytes += bytes.len();
            if resource_bytes > 128 * 1024 * 1024 {
                return Err("Recursos do lote excedem 128 MiB. Exporte em lotes menores.".into());
            }
            hashes.insert(id.clone(), format!("{:x}", Sha256::digest(bytes)));
        }
        let tx = self.conn.transaction().map_err(db)?;
        for source in protected {
            tx.execute(
                "INSERT OR IGNORE INTO protected_sources(path) VALUES(?)",
                [source.to_string_lossy().as_ref()],
            )
            .map_err(db)?;
        }
        let sequence: i64 = tx
            .query_row("SELECT coalesce(max(id),0)+1 FROM jobs", [], |r| r.get(0))
            .map_err(db)?;
        for (index, (source, body)) in jobs.iter().enumerate() {
            composition::composition(body)?;
            let name = output::filename_numbered(
                pattern,
                source,
                sequence + index as i64,
                start_index.unwrap_or(sequence) + index as i64,
            )?;
            destination.file(&name)?;
            let input = Input {
                source: source.clone(),
                body: body.clone(),
                destination: destination.clone(),
                policy: policy.clone(),
            };
            tx.execute(
                "INSERT INTO jobs(name,output_name,state,input)VALUES(?,?,'queued',?)",
                params![source.view.name, name, json(&input)?],
            )
            .map_err(db)?;
            let id = tx.last_insert_rowid();
            for layer in body["images"].as_array().unwrap() {
                let key = layer["assetId"].as_str().unwrap();
                let hash = hashes
                    .get(key)
                    .ok_or("Imagem da composição ausente; importe/abra o modelo novamente.")?;
                let bytes = &images[key];
                tx.execute(
                    "INSERT OR IGNORE INTO assets(hash,data)VALUES(?,?)",
                    params![hash, bytes],
                )
                .map_err(db)?;
                tx.execute(
                    "INSERT OR IGNORE INTO job_assets(job,key,hash)VALUES(?,?,?)",
                    params![id, key, hash],
                )
                .map_err(db)?;
            }
        }
        tx.commit().map_err(db)?;
        Ok(jobs.len())
    }
    pub fn overview(&self, offset: i64) -> Result<Overview, String> {
        self.overview_filtered(offset, None)
    }
    pub fn overview_filtered(&self, offset: i64, group: Option<&str>) -> Result<Overview, String> {
        let filter = match group {
            None => "1=1",
            Some("processing") => "state IN ('running','publishing')",
            Some("waiting") => "state IN ('queued','awaiting_confirmation')",
            Some("completed") => "state='completed'",
            Some("errors") => "state IN ('failed','interrupted')",
            Some("cancelled") => "state IN ('cancelled','skipped')",
            _ => return Err("Filtro de fila inválido.".into()),
        };

        if offset < 0 {
            return Err("Página inválida.".into());
        }
        let mut q = self
            .conn
            .prepare(&format!(
                "SELECT {VIEW} FROM jobs WHERE {filter} ORDER BY id ASC LIMIT 25 OFFSET ?"
            ))
            .map_err(db)?;
        let jobs = q
            .query_map([offset], view)
            .map_err(db)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(db)?;
        let counts=self.conn.query_row("SELECT count(*),coalesce(sum(state IN ('completed','failed','cancelled','skipped')),0),coalesce(sum(state IN ('queued','awaiting_confirmation')),0),coalesce(sum(state='interrupted'),0) FROM jobs",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?))).map_err(db)?;
        let active = self
            .conn
            .query_row(
                &format!("SELECT {VIEW} FROM jobs WHERE state IN ('running','publishing') LIMIT 1"),
                [],
                view,
            )
            .optional()
            .map_err(db)?;
        let mut counts_by_group = HashMap::new();
        for (key, condition) in [
            ("processing", "state IN ('running','publishing')"),
            ("waiting", "state IN ('queued','awaiting_confirmation')"),
            ("completed", "state='completed'"),
            ("errors", "state IN ('failed','interrupted')"),
            ("cancelled", "state IN ('cancelled','skipped')"),
        ] {
            let count = self
                .conn
                .query_row(
                    &format!("SELECT count(*) FROM jobs WHERE {condition}"),
                    [],
                    |r| r.get::<_, i64>(0),
                )
                .map_err(db)?;
            counts_by_group.insert(key.to_string(), count);
        }
        let filtered_total = self
            .conn
            .query_row(
                &format!("SELECT count(*) FROM jobs WHERE {filter}"),
                [],
                |r| r.get(0),
            )
            .map_err(db)?;
        Ok(Overview {
            counts: counts_by_group,
            filtered_total,
            jobs,
            total: counts.0,
            finished: counts.1,
            waiting: counts.2,
            interrupted: counts.3,
            active,
        })
    }
    pub fn job_view(&self, id: i64) -> Result<JobView, String> {
        self.conn
            .query_row(&format!("SELECT {VIEW} FROM jobs WHERE id=?"), [id], view)
            .map_err(db)
    }
    pub fn load(&self, id: i64) -> Result<Job, String> {
        let view = self.job_view(id)?;
        let (input, stage, replacement): (String, Option<String>, Option<String>) = self
            .conn
            .query_row(
                "SELECT input,stage,replacement FROM jobs WHERE id=?",
                [id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .map_err(db)?;
        if input.len() > 1024 * 1024 {
            return Err("Registro da fila excede limite seguro.".into());
        }
        let input: Input = serde_json::from_str(&input)
            .map_err(|_| "Registro da fila incompatível; dados preservados.")?;
        composition::composition(&input.body)?;
        input.destination.revalidate()?;
        let stage = stage
            .map(|s| serde_json::from_str::<Stage>(&s).map_err(|_| "Temporário da fila inválido."))
            .transpose()?;
        let replacement = replacement
            .map(|s| {
                serde_json::from_str::<Fingerprint>(&s).map_err(|_| "Confirmação da fila inválida.")
            })
            .transpose()?;
        let mut q=self.conn.prepare("SELECT key,data FROM job_assets JOIN assets ON assets.hash=job_assets.hash WHERE job=?").map_err(db)?;
        let images = q
            .query_map([id], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, Vec<u8>>(1)?))
            })
            .map_err(db)?
            .collect::<Result<HashMap<_, _>, _>>()
            .map_err(db)?;
        let mut total = 0usize;
        for bytes in images.values() {
            total += bytes.len();
            if total > 128 * 1024 * 1024 {
                return Err("Recursos da fila excedem o limite.".into());
            }
            artwork::inspect(bytes)?;
        }
        for layer in input.body["images"].as_array().unwrap() {
            if !images.contains_key(layer["assetId"].as_str().unwrap()) {
                return Err(
                    "Recurso da tarefa ausente; reabra o modelo e exporte novamente.".into(),
                );
            }
        }
        Ok(Job {
            view,
            input,
            images,
            stage,
            replacement,
        })
    }
    pub fn next(&self) -> Result<Option<i64>, String> {
        self.conn
            .query_row(
                "SELECT id FROM jobs WHERE state='queued' ORDER BY id LIMIT 1",
                [],
                |r| r.get(0),
            )
            .optional()
            .map_err(db)
    }
    pub fn update(
        &mut self,
        id: i64,
        state: &str,
        progress: f64,
        message: &str,
    ) -> Result<(), String> {
        if ![
            "queued",
            "running",
            "publishing",
            "awaiting_confirmation",
            "completed",
            "failed",
            "cancelled",
            "interrupted",
            "skipped",
        ]
        .contains(&state)
        {
            return Err("Estado de fila inválido.".into());
        }
        self.conn
            .execute(
                "UPDATE jobs SET state=?,progress=?,message=?,revision=revision+1 WHERE id=?",
                params![state, progress.clamp(0., 1.), message, id],
            )
            .map_err(db)?;
        Ok(())
    }
    pub fn output_name(&mut self, id: i64, name: &str) -> Result<(), String> {
        output::validate_name(name)?;
        self.conn
            .execute(
                "UPDATE jobs SET output_name=?,revision=revision+1 WHERE id=?",
                params![name, id],
            )
            .map_err(db)?;
        Ok(())
    }
    pub fn stage(&mut self, id: i64, stage: Option<&Stage>) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE jobs SET stage=? WHERE id=?",
                params![stage.map(json).transpose()?, id],
            )
            .map_err(db)?;
        Ok(())
    }
    pub fn awaiting(&mut self, id: i64, snapshot: &Fingerprint) -> Result<(), String> {
        let tx = self.conn.transaction().map_err(db)?;
        tx.execute("UPDATE jobs SET state='awaiting_confirmation',replacement=?,message='Arquivo já existe. Confirme a substituição ou cancele esta tarefa.',revision=revision+1 WHERE id=?",params![json(snapshot)?,id]).map_err(db)?;
        tx.commit().map_err(db)?;
        Ok(())
    }
    pub fn confirm(&mut self, id: i64, revision: i64) -> Result<(), String> {
        let job = self.load(id)?;
        if job.view.state != "awaiting_confirmation" || job.view.revision != revision {
            return Err("Confirmação antiga; atualize a fila e confira novamente.".into());
        }
        let target = job.input.destination.file(&job.view.output_name)?;
        output::protect(&target, &self.protected()?)?;
        if job.replacement.as_ref() != Some(&output::fingerprint(&target)?) {
            self.awaiting(id, &output::fingerprint(&target)?)?;
            return Err("Arquivo mudou; a confirmação precisa ser repetida.".into());
        }
        self.update(
            id,
            "queued",
            0.,
            "Substituição confirmada para este arquivo.",
        )
    }
    pub fn retry(&mut self, id: i64) -> Result<(), String> {
        let state = self.job_view(id)?.state;
        if !["failed", "interrupted", "cancelled"].contains(&state.as_str()) {
            return Err("Esta tarefa não pode ser reiniciada neste estado.".into());
        }
        self.conn.execute("UPDATE jobs SET state='queued',progress=0,replacement=NULL,message='Reiniciando do início.',revision=revision+1 WHERE id=?",[id]).map_err(db)?;
        Ok(())
    }
    pub fn retry_interrupted(&mut self) -> Result<(), String> {
        self.conn.execute("UPDATE jobs SET state='queued',progress=0,replacement=NULL,message='Reiniciando do início.',revision=revision+1 WHERE state='interrupted'",[]).map_err(db)?;
        Ok(())
    }
    /// Cancel the entire waiting set in one transaction, independent of pagination.
    /// Running/publishing/completed rows are intentionally untouched here.
    pub fn cancel_waiting(&mut self) -> Result<usize, String> {
        let tx = self.conn.transaction().map_err(db)?;
        let count = tx.execute("UPDATE jobs SET state='cancelled',progress=0,replacement=NULL,message='Lote cancelado; originais e resultados preservados.',revision=revision+1 WHERE state IN ('queued','awaiting_confirmation','interrupted')", []).map_err(db)?;
        tx.commit().map_err(db)?;
        Ok(count)
    }
    pub fn interrupt_waiting(&mut self) -> Result<(), String> {
        self.conn.execute("UPDATE jobs SET state='interrupted',progress=0,message='Aplicativo fechado; reinicie do início.',revision=revision+1 WHERE state='queued'",[]).map_err(db)?;
        Ok(())
    }
    pub fn protected(&self) -> Result<Vec<PathBuf>, String> {
        let mut q = self
            .conn
            .prepare("SELECT path FROM protected_sources")
            .map_err(db)?;
        let rows = q
            .query_map([], |r| Ok(PathBuf::from(r.get::<_, String>(0)?)))
            .map_err(db)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(db);
        rows
    }
    pub fn clear_finished(&mut self) -> Result<(), String> {
        let ids = {
            let mut q=self.conn.prepare("SELECT id FROM jobs WHERE state IN ('completed','failed','cancelled','skipped')").map_err(db)?;
            let rows = q
                .query_map([], |r| r.get::<_, i64>(0))
                .map_err(db)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(db)?;
            rows
        };
        for id in ids {
            let job = self.load(id)?;
            if let Some(stage) = job.stage {
                stage.cleanup(&job.input.destination)?;
            }
        }
        let tx = self.conn.transaction().map_err(db)?;
        tx.execute(
            "DELETE FROM jobs WHERE state IN ('completed','failed','cancelled','skipped')",
            [],
        )
        .map_err(db)?;
        tx.execute(
            "DELETE FROM assets WHERE hash NOT IN(SELECT hash FROM job_assets)",
            [],
        )
        .map_err(db)?;
        tx.execute(
            "DELETE FROM protected_sources WHERE NOT EXISTS(SELECT 1 FROM jobs)",
            [],
        )
        .map_err(db)?;
        tx.commit().map_err(db)?;
        Ok(())
    }
}

pub mod runner;
