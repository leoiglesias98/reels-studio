//! Transactional local documents. Database path is selected by the host, never IPC.
use crate::{artwork, composition, SavedVideo};
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Serialize;
use serde_json::Value;
use std::{collections::HashMap, path::Path, time::Duration};
pub const SCHEMA: i64 = 2;
const MAX_JSON: usize = 16 * 1024 * 1024;
const MAX_RESOURCES: usize = 128 * 1024 * 1024;
fn db_error(_: rusqlite::Error) -> String {
    "Falha no banco local (acesso, espaço, bloqueio ou corrupção). Dados anteriores preservados; não apague o banco. Feche outras instâncias e tente novamente.".into()
}
#[derive(Clone, Debug, Serialize)]
pub struct Summary {
    pub id: i64,
    pub name: String,
    pub revision: i64,
    pub updated: i64,
}
pub struct Loaded {
    pub body: Value,
    pub images: HashMap<String, Vec<u8>>,
    pub videos: Vec<SavedVideo>,
}
pub struct Store {
    conn: Connection,
    checkpointed: bool,
}
fn name(s: &str) -> Result<String, String> {
    let s = s.trim();
    if s.is_empty() || s.chars().count() > 80 || s.chars().any(char::is_control) {
        return Err("Nomeie o modelo com 1 a 80 caracteres, sem controles.".into());
    }
    Ok(s.into())
}
impl Store {
    pub fn open(path: &Path) -> Result<Self, String> {
        if path.exists()
            && (std::fs::symlink_metadata(path)
                .map_err(|_| "Banco inacessível.")?
                .file_type()
                .is_symlink()
                || !path.is_file())
        {
            return Err("Banco deve ser arquivo regular, sem links.".into());
        }
        let mut conn = Connection::open(path).map_err(db_error)?;
        conn.busy_timeout(Duration::from_secs(5))
            .map_err(db_error)?;
        let version: i64 = conn
            .pragma_query_value(None, "user_version", |r| r.get(0))
            .map_err(db_error)?;
        if version > SCHEMA {
            return Err(
                "Banco criado por versão mais recente. Atualize o Reels Studio; dados preservados."
                    .into(),
            );
        }
        let check: String = conn
            .query_row("PRAGMA quick_check", [], |r| r.get(0))
            .map_err(db_error)?;
        if check != "ok" {
            return Err("Banco local corrompido. Preserve uma cópia para recuperação; nenhum reset foi feito.".into());
        }
        conn.execute_batch("PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;")
            .map_err(db_error)?;
        let tx = conn.transaction().map_err(db_error)?;
        if version < 1 {
            tx.execute_batch("CREATE TABLE documents(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, body TEXT NOT NULL, videos TEXT NOT NULL DEFAULT '[]', updated INTEGER NOT NULL DEFAULT (unixepoch())); PRAGMA user_version=1;").map_err(db_error)?;
        }
        if version < 2 {
            tx.execute_batch("CREATE TABLE images(document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE, key TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY(document_id,key)); PRAGMA user_version=2;").map_err(db_error)?;
        }
        tx.commit().map_err(db_error)?;
        conn.pragma_update(None, "journal_mode", "WAL")
            .map_err(db_error)?;
        Ok(Self {
            conn,
            checkpointed: false,
        })
    }
    pub fn list(&self) -> Result<Vec<Summary>, String> {
        let mut query=self.conn.prepare("SELECT id,name,revision,updated FROM documents WHERE id>0 ORDER BY updated DESC,id DESC").map_err(db_error)?;
        let result = query
            .query_map([], |r| {
                Ok(Summary {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    revision: r.get(2)?,
                    updated: r.get(3)?,
                })
            })
            .map_err(db_error)?;
        result.collect::<Result<Vec<_>, _>>().map_err(db_error)
    }
    pub fn has_session(&self) -> Result<bool, String> {
        self.conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM documents WHERE id=0)",
                [],
                |r| r.get(0),
            )
            .map_err(db_error)
    }
    pub fn save(
        &mut self,
        id: Option<i64>,
        revision: Option<i64>,
        title: &str,
        body: Value,
        images: HashMap<String, Vec<u8>>,
        videos: &[SavedVideo],
    ) -> Result<Summary, String> {
        let session = id == Some(0);
        if id.is_some_and(|n| n < 0) {
            return Err("Modelo inválido.".into());
        }
        let title = name(title)?;
        let refs = composition::document(&body, session)?;
        let serialized = serde_json::to_string(&body).map_err(|_| "Configuração inválida.")?;
        if serialized.len() > MAX_JSON {
            return Err(
                "Sessão muito grande para gravação segura (16 MiB de configuração).".into(),
            );
        }
        let mut total = 0usize;
        for key in &refs {
            let bytes = images
                .get(key)
                .ok_or("Imagem ausente. Importe novamente antes de salvar.")?;
            total = total.saturating_add(bytes.len());
            if total > MAX_RESOURCES {
                return Err(
                    "Recursos da sessão excedem 128 MiB. Remova camadas não utilizadas.".into(),
                );
            }
            artwork::inspect(bytes)?;
        }
        let serialized_videos = serde_json::to_string(videos).map_err(|_| "Sessão inválida.")?;
        if serialized_videos.len() > MAX_JSON {
            return Err(
                "Referências da sessão excedem o limite seguro; dados anteriores preservados."
                    .into(),
            );
        }
        let tx = self.conn.transaction().map_err(db_error)?;
        if session && !self.checkpointed {
            // Keep the preceding committed session, including resources, in the same transaction.
            tx.execute("DELETE FROM documents WHERE id=-1", [])
                .map_err(db_error)?;
            tx.execute("INSERT INTO documents SELECT -1,name,revision,body,videos,updated FROM documents WHERE id=0",[]).map_err(db_error)?;
            tx.execute(
                "INSERT INTO images SELECT -1,key,data FROM images WHERE document_id=0",
                [],
            )
            .map_err(db_error)?;
        }
        let actual = if let Some(id) = id {
            if session {
                tx.execute("INSERT INTO documents(id,name,body,videos) VALUES(0,?1,?2,?3) ON CONFLICT(id) DO UPDATE SET body=excluded.body,videos=excluded.videos,revision=revision+1,updated=unixepoch()",params![title,serialized,serialized_videos]).map_err(db_error)?;
            } else {
                let changed=tx.execute("UPDATE documents SET name=?1,body=?2,revision=revision+1,updated=unixepoch() WHERE id=?3 AND revision=?4",params![title,serialized,id,revision]).map_err(db_error)?;
                if changed != 1 {
                    return Err("Modelo alterado ou excluído. Recarregue a lista; nenhuma sobrescrita foi feita.".into());
                }
            }
            tx.execute("DELETE FROM images WHERE document_id=?1", [id])
                .map_err(db_error)?;
            id
        } else {
            tx.execute(
                "INSERT INTO documents(name,body) VALUES(?1,?2)",
                params![title, serialized],
            )
            .map_err(db_error)?;
            tx.last_insert_rowid()
        };
        for key in refs {
            tx.execute(
                "INSERT INTO images VALUES(?1,?2,?3)",
                params![actual, key, images[&key]],
            )
            .map_err(db_error)?;
        }
        tx.commit().map_err(db_error)?;
        if session {
            self.checkpointed = true;
        }
        self.summary(actual)
    }
    fn summary(&self, id: i64) -> Result<Summary, String> {
        self.conn
            .query_row(
                "SELECT id,name,revision,updated FROM documents WHERE id=?1",
                [id],
                |r| {
                    Ok(Summary {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        revision: r.get(2)?,
                        updated: r.get(3)?,
                    })
                },
            )
            .map_err(db_error)
    }
    pub fn load(&self, id: i64) -> Result<Loaded, String> {
        let (body, videos): (String, String) = self
            .conn
            .query_row("SELECT body,videos FROM documents WHERE id=?1", [id], |r| {
                Ok((r.get(0)?, r.get(1)?))
            })
            .optional()
            .map_err(db_error)?
            .ok_or("Modelo ou sessão não encontrado. Nenhum dado foi removido.")?;
        if body.len() > MAX_JSON || videos.len() > MAX_JSON {
            return Err("Registro excede o limite seguro de leitura.".into());
        }
        let body: Value =
            serde_json::from_str(&body).map_err(|_| "Registro inválido; dados preservados.")?;
        let refs = composition::document(&body, id <= 0)?;
        let mut images = HashMap::new();
        let mut total = 0usize;
        for key in refs {
            let size: i64 = self
                .conn
                .query_row(
                    "SELECT length(data) FROM images WHERE document_id=?1 AND key=?2",
                    params![id, key],
                    |r| r.get(0),
                )
                .optional()
                .map_err(db_error)?
                .ok_or(
                    "Recurso do modelo ausente. Dados preservados; restaure uma cópia válida.",
                )?;
            if !(1..=artwork::MAX_BYTES as i64).contains(&size) {
                return Err("Recurso inválido ou grande demais.".into());
            }
            total = total.saturating_add(size as usize);
            if total > MAX_RESOURCES {
                return Err("Recursos excedem o limite seguro.".into());
            }
            let bytes: Vec<u8> = self
                .conn
                .query_row(
                    "SELECT data FROM images WHERE document_id=?1 AND key=?2",
                    params![id, key],
                    |r| r.get(0),
                )
                .map_err(db_error)?;
            artwork::inspect(&bytes)?;
            images.insert(key, bytes);
        }
        Ok(Loaded {
            body,
            images,
            videos: serde_json::from_str(&videos)
                .map_err(|_| "Referências de sessão inválidas; dados preservados.")?,
        })
    }
    pub fn rename(&mut self, id: i64, revision: i64, title: &str) -> Result<(), String> {
        if id <= 0 {
            return Err("Modelo inválido.".into());
        }
        let title = name(title)?;
        if self.conn.execute("UPDATE documents SET name=?1,revision=revision+1,updated=unixepoch() WHERE id=?2 AND revision=?3",params![title,id,revision]).map_err(db_error)?!=1 { return Err("Modelo alterado. Recarregue antes de renomear.".into()); }
        Ok(())
    }
    pub fn duplicate(&mut self, id: i64, revision: i64, title: &str) -> Result<Summary, String> {
        if id <= 0 || self.summary(id)?.revision != revision {
            return Err("Modelo alterado. Recarregue antes de duplicar.".into());
        }
        let loaded = self.load(id)?;
        self.save(None, None, title, loaded.body, loaded.images, &[])
    }
    pub fn delete(&mut self, id: i64, revision: i64) -> Result<(), String> {
        if id <= 0 {
            return Err("Modelo inválido.".into());
        }
        let tx = self.conn.transaction().map_err(db_error)?;
        delete_checked(&tx, id, revision)?;
        tx.commit().map_err(db_error)
    }
}
fn delete_checked(tx: &Transaction<'_>, id: i64, revision: i64) -> Result<(), String> {
    if tx
        .execute(
            "DELETE FROM documents WHERE id=?1 AND revision=?2",
            params![id, revision],
        )
        .map_err(db_error)?
        != 1
    {
        return Err("Modelo alterado ou excluído. Recarregue antes de excluir.".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{fs, path::PathBuf};
    struct Temp(PathBuf);
    impl Temp {
        fn new() -> Self {
            let path = std::env::temp_dir().join(format!(
                "reels-store-{}-{}",
                std::process::id(),
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            fs::create_dir(&path).unwrap();
            Self(path)
        }
        fn db(&self) -> PathBuf {
            self.0.join("test.sqlite3")
        }
    }
    impl Drop for Temp {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    fn config() -> Value {
        serde_json::from_str(include_str!("../../../tests/fixtures/composition-v1.json")).unwrap()
    }
    fn logo_config() -> (Value, HashMap<String, Vec<u8>>) {
        let mut c = config();
        c["images"] = serde_json::json!([{"id":"logo","assetId":"art-1","x":0.7,"y":0.05,"width":0.2,"opacity":0.8}]);
        let mut data = std::io::Cursor::new(Vec::new());
        image::RgbaImage::from_pixel(12, 6, image::Rgba([150, 30, 180, 255]))
            .write_to(&mut data, image::ImageFormat::Png)
            .unwrap();
        (c, HashMap::from([("art-1".into(), data.into_inner())]))
    }
    fn session(c: Value) -> Value {
        serde_json::json!({"version":1,"draft":c,"applied":{},"selected":[],"activeId":null})
    }
    #[test]
    fn persists_exact_configuration_resources_and_crud_across_reopen() {
        let temp = Temp::new();
        let (c, images) = logo_config();
        let saved = {
            let mut db = Store::open(&temp.db()).unwrap();
            db.save(
                None,
                None,
                "  Minha marca  ",
                c.clone(),
                images.clone(),
                &[],
            )
            .unwrap()
        };
        let mut db = Store::open(&temp.db()).unwrap();
        assert_eq!(db.list().unwrap()[0].name, "Minha marca");
        let loaded = db.load(saved.id).unwrap();
        assert_eq!(loaded.body, c);
        assert_eq!(loaded.images, images);
        let mut artwork = artwork::ArtworkCatalog::default();
        let view = artwork
            .register_bytes(loaded.images["art-1"].clone())
            .unwrap();
        assert_eq!(artwork.read(&view.id).unwrap().0, images["art-1"]);
        let mut updated = c.clone();
        updated["video"]["zoom"] = 2.into();
        let new = db
            .save(
                Some(saved.id),
                Some(1),
                "Atualizado",
                updated.clone(),
                images,
                &[],
            )
            .unwrap();
        assert_eq!(new.revision, 2);
        assert!(db
            .save(Some(saved.id), Some(1), "Conflito", c, HashMap::new(), &[])
            .is_err());
        assert!(db.rename(saved.id, 1, "Velho").is_err());
        assert!(db.delete(saved.id, 1).is_err());
        db.rename(saved.id, 2, "Renomeado").unwrap();
        let copy = db.duplicate(saved.id, 3, "Cópia").unwrap();
        assert_ne!(copy.id, saved.id);
        assert_eq!(db.load(copy.id).unwrap().body, updated);
        db.delete(saved.id, 3).unwrap();
        assert_eq!(db.list().unwrap().len(), 1);
        assert_eq!(db.load(copy.id).unwrap().images.len(), 1);
        assert!(db.load(saved.id).is_err());
    }
    #[test]
    fn transaction_rolls_back_failed_asset_write_and_conflicting_update() {
        let temp = Temp::new();
        let mut db = Store::open(&temp.db()).unwrap();
        let original = db
            .save(None, None, "Original", config(), HashMap::new(), &[])
            .unwrap();
        db.conn.execute_batch("CREATE TRIGGER fail_image BEFORE INSERT ON images BEGIN SELECT RAISE(ABORT,'simulated disk failure'); END;").unwrap();
        let (c, images) = logo_config();
        assert!(db
            .save(Some(original.id), Some(1), "Perda", c, images, &[])
            .is_err());
        assert_eq!(db.summary(original.id).unwrap().revision, 1);
        assert_eq!(db.summary(original.id).unwrap().name, "Original");
        assert_eq!(db.load(original.id).unwrap().body, config());
    }
    #[test]
    fn migrates_v1_without_losing_records_and_rejects_newer_schema() {
        let temp = Temp::new();
        let conn = Connection::open(temp.db()).unwrap();
        conn.execute_batch("CREATE TABLE documents(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,body TEXT NOT NULL,videos TEXT NOT NULL DEFAULT '[]',updated INTEGER NOT NULL DEFAULT (unixepoch())); PRAGMA user_version=1;").unwrap();
        conn.execute(
            "INSERT INTO documents(name,body) VALUES('Antigo',?1)",
            [config().to_string()],
        )
        .unwrap();
        drop(conn);
        {
            let db = Store::open(&temp.db()).unwrap();
            assert_eq!(db.list().unwrap()[0].name, "Antigo");
            assert_eq!(db.load(1).unwrap().body, config());
            assert_eq!(
                db.conn
                    .pragma_query_value(None, "user_version", |r| r.get::<_, i64>(0))
                    .unwrap(),
                2
            );
            db.conn.pragma_update(None, "user_version", 99).unwrap();
        }
        let before = fs::read(temp.db()).unwrap();
        assert!(Store::open(&temp.db())
            .err()
            .unwrap()
            .contains("mais recente"));
        assert_eq!(fs::read(temp.db()).unwrap(), before);
    }
    #[test]
    fn corruption_incompatible_versions_missing_resources_preserve_data() {
        let temp = Temp::new();
        fs::write(temp.db(), b"not a sqlite database").unwrap();
        assert!(Store::open(&temp.db()).is_err());
        assert_eq!(fs::read(temp.db()).unwrap(), b"not a sqlite database");
        fs::remove_file(temp.db()).unwrap();
        let mut db = Store::open(&temp.db()).unwrap();
        let (c, images) = logo_config();
        let model = db.save(None, None, "Logo", c, images, &[]).unwrap();
        db.conn
            .execute("DELETE FROM images WHERE document_id=?1", [model.id])
            .unwrap();
        assert!(db.load(model.id).err().unwrap().contains("ausente"));
        assert_eq!(db.list().unwrap().len(), 1);
        let mut old = config();
        old["version"] = 0.into();
        assert!(db
            .save(Some(model.id), Some(1), "Velho", old, HashMap::new(), &[])
            .is_err());
        assert_eq!(db.summary(model.id).unwrap().revision, 1);
        let mut future = config();
        future["version"] = 9.into();
        db.conn
            .execute(
                "UPDATE documents SET body=?1 WHERE id=?2",
                params![future.to_string(), model.id],
            )
            .unwrap();
        assert!(db.load(model.id).err().unwrap().contains("Versão"));
    }
    #[test]
    fn keeps_prior_launch_checkpoint_and_recovers_previous_session() {
        let temp = Temp::new();
        {
            let mut db = Store::open(&temp.db()).unwrap();
            db.save(
                Some(0),
                None,
                "Sessão",
                session(config()),
                HashMap::new(),
                &[],
            )
            .unwrap();
        }
        let mut db = Store::open(&temp.db()).unwrap();
        let mut changed = config();
        changed["background"] = "#abcdef".into();
        db.save(
            Some(0),
            None,
            "Sessão",
            session(changed.clone()),
            HashMap::new(),
            &[],
        )
        .unwrap();
        changed["video"]["zoom"] = 3.into();
        db.save(
            Some(0),
            None,
            "Sessão",
            session(changed.clone()),
            HashMap::new(),
            &[],
        )
        .unwrap();
        assert_eq!(db.load(-1).unwrap().body, session(config()));
        assert_eq!(db.load(0).unwrap().body, session(changed));
        db.conn
            .execute("UPDATE documents SET body='{}' WHERE id=0", [])
            .unwrap();
        assert!(db.load(0).is_err());
        assert_eq!(db.load(-1).unwrap().body, session(config()));
        assert!(db.has_session().unwrap());
    }
    #[test]
    fn lock_failure_does_not_overwrite_and_names_are_data() {
        let temp = Temp::new();
        let mut db = Store::open(&temp.db()).unwrap();
        let model = db
            .save(
                None,
                None,
                "O'Brien; DROP TABLE documents",
                config(),
                HashMap::new(),
                &[],
            )
            .unwrap();
        let lock = Connection::open(temp.db()).unwrap();
        lock.execute_batch("BEGIN IMMEDIATE").unwrap();
        db.conn.busy_timeout(Duration::from_millis(1)).unwrap();
        assert!(db
            .save(
                Some(model.id),
                Some(1),
                "Perdido",
                config(),
                HashMap::new(),
                &[]
            )
            .is_err());
        lock.execute_batch("ROLLBACK").unwrap();
        assert_eq!(db.list().unwrap()[0].name, "O'Brien; DROP TABLE documents");
        assert!(db.rename(model.id, 1, "   ").is_err());
        assert!(db.rename(model.id, 1, "ruim\n").is_ok()); // trim yields a safe name
        assert!(db.rename(model.id, 2, "a\nb").is_err());
    }
    #[test]
    fn restores_only_unchanged_authorized_videos_with_new_ids() {
        let temp = Temp::new();
        let path = temp.0.join("synthetic.mp4");
        fs::write(&path, b"test-ftyp").unwrap();
        let mut library = crate::Library::default();
        library.register(&path).unwrap();
        let saved = library.snapshot();
        let mut restored = crate::Library::default();
        let (entries, ids, warnings) = restored.restore_saved(&saved);
        assert_eq!(entries.len(), 1);
        assert_eq!(ids.len(), 1);
        assert!(warnings.is_empty());
        fs::write(&path, b"changed size").unwrap();
        let mut next = crate::Library::default();
        let (entries, _, warnings) = next.restore_saved(&saved);
        assert!(entries.is_empty());
        assert_eq!(warnings.len(), 1);
        fs::remove_file(path).unwrap();
        assert_eq!(next.restore_saved(&saved).2.len(), 1);
    }
    #[test]
    fn native_model_boundary_rejects_invalid_inputs_and_paths() {
        for (path, value) in [
            ("/video/zoom", serde_json::json!(99)),
            ("/canvas/width", serde_json::json!(1081)),
            ("/texts/0/font", serde_json::json!("remote-font")),
            ("/video/offsetX", serde_json::json!(-1)),
            ("/background", serde_json::json!("url(https://example.com)")),
            ("/version", serde_json::json!(0)),
        ] {
            let mut c = config();
            *c.pointer_mut(path).unwrap() = value;
            assert!(composition::document(&c, false).is_err(), "{path}");
        }
        let mut c = config();
        c["path"] = "/private/file".into();
        assert!(composition::document(&c, false).is_err());
        let (mut c, mut images) = logo_config();
        images.clear();
        let temp = Temp::new();
        let mut db = Store::open(&temp.db()).unwrap();
        assert!(db
            .save(None, None, "Missing", c.clone(), images, &[])
            .is_err());
        c["images"][0]["assetId"] = "../../file".into();
        assert!(composition::document(&c, false).is_err());
    }
    #[test]
    fn uncommitted_changes_are_recovered_after_connection_drop() {
        let temp = Temp::new();
        let id;
        {
            let mut db = Store::open(&temp.db()).unwrap();
            id = db
                .save(None, None, "Commit válido", config(), HashMap::new(), &[])
                .unwrap()
                .id;
        }
        {
            let conn = Connection::open(temp.db()).unwrap();
            conn.execute_batch(
                "BEGIN IMMEDIATE; UPDATE documents SET body='{}',name='Sem commit';",
            )
            .unwrap();
        }
        let db = Store::open(&temp.db()).unwrap();
        assert_eq!(db.summary(id).unwrap().name, "Commit válido");
        assert_eq!(db.load(id).unwrap().body, config());
    }
    #[test]
    fn saved_logo_survives_original_deletion_and_catalog_recreation() {
        let temp = Temp::new();
        let (body, images) = logo_config();
        let path = temp.0.join("owned-logo.png");
        std::fs::write(&path, &images["art-1"]).unwrap();
        let id;
        {
            let mut catalog = artwork::ArtworkCatalog::default();
            let original = catalog.register(&path).unwrap();
            let mut db = Store::open(&temp.db()).unwrap();
            id = db
                .save(
                    None,
                    None,
                    "Independente",
                    body,
                    HashMap::from([("art-1".into(), catalog.read(&original.id).unwrap().0)]),
                    &[],
                )
                .unwrap()
                .id;
        }
        std::fs::remove_file(path).unwrap();
        let db = Store::open(&temp.db()).unwrap();
        let loaded = db.load(id).unwrap();
        let mut recreated = artwork::ArtworkCatalog::default();
        let view = recreated
            .register_bytes(loaded.images["art-1"].clone())
            .unwrap();
        assert_eq!(recreated.read(&view.id).unwrap().0, images["art-1"]);
        assert_eq!(
            recreated
                .register_bytes(images["art-1"].clone())
                .unwrap()
                .id,
            view.id
        );
    }
    #[test]
    fn failed_migration_keeps_original_schema_and_records() {
        let temp = Temp::new();
        let conn = Connection::open(temp.db()).unwrap();
        conn.execute_batch("CREATE TABLE documents(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,body TEXT NOT NULL,videos TEXT NOT NULL DEFAULT '[]',updated INTEGER NOT NULL DEFAULT (unixepoch())); CREATE TABLE images(unrelated TEXT); PRAGMA user_version=1;").unwrap();
        conn.execute(
            "INSERT INTO documents(name,body) VALUES('Preservado',?1)",
            [config().to_string()],
        )
        .unwrap();
        drop(conn);
        assert!(Store::open(&temp.db()).is_err());
        let conn = Connection::open(temp.db()).unwrap();
        assert_eq!(
            conn.pragma_query_value(None, "user_version", |r| r.get::<_, i64>(0))
                .unwrap(),
            1
        );
        assert_eq!(
            conn.query_row("SELECT name FROM documents WHERE id=1", [], |r| r
                .get::<_, String>(0))
                .unwrap(),
            "Preservado"
        );
    }
    #[test]
    fn mixed_v1_v2_models_and_session_survive_reopen_without_rewriting_legacy() {
        let temp = Temp::new();
        let old = config();
        let mut new = config();
        new["version"] = serde_json::json!(2);
        for t in new["texts"].as_array_mut().unwrap() {
            t["layout"] = serde_json::json!("wrap");
            t["weight"] = serde_json::json!(700);
            t["font"] = serde_json::json!("mono");
            t["padding"] = serde_json::json!(12);
            t["leading"] = serde_json::json!(1.35);
        }
        let mut db = Store::open(&temp.db()).unwrap();
        let original = db
            .save(None, None, "Modelo M3", old.clone(), HashMap::new(), &[])
            .unwrap();
        let modern = db
            .save(None, None, "Modelo M5", new.clone(), HashMap::new(), &[])
            .unwrap();
        db.save(
            Some(0),
            None,
            "Sessão",
            session(new.clone()),
            HashMap::new(),
            &[],
        )
        .unwrap();
        let mut invalid = new.clone();
        invalid["texts"][0]["weight"] = serde_json::json!(500);
        assert!(db
            .save(
                Some(modern.id),
                Some(1),
                "Inválido",
                invalid,
                HashMap::new(),
                &[]
            )
            .is_err());
        drop(db);
        let db = Store::open(&temp.db()).unwrap();
        assert_eq!(db.load(original.id).unwrap().body, old);
        assert_eq!(db.load(modern.id).unwrap().body, new);
        assert_eq!(db.load(0).unwrap().body, session(new));
        assert_eq!(db.summary(modern.id).unwrap().revision, 1);
        assert_eq!(
            db.conn
                .pragma_query_value(None, "user_version", |r| r.get::<_, i64>(0))
                .unwrap(),
            2
        );
    }
}
