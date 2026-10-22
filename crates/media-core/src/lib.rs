//! Local media catalog: no writes to user files, no shell, no arbitrary-path IPC.
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet, VecDeque},
    fs::{self, File},
    io::{Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    time::SystemTime,
};
use walkdir::{IntoIter, WalkDir};

pub mod artwork;
pub mod composition;
pub mod probe;
pub mod queue;
pub mod render;
pub mod storage;
pub mod thumbnail;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct MediaEntry {
    pub id: String,
    pub name: String,
    pub folder: String,
    pub size: u64,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct AuthorizedFile {
    pub view: MediaEntry,
    pub path: PathBuf,
    modified: Option<SystemTime>,
}
#[derive(Default)]
pub struct Library {
    files: HashMap<String, AuthorizedFile>,
    paths: HashSet<PathBuf>,
    next_id: u64,
}
#[derive(Debug, Serialize)]
pub struct ImportError {
    pub name: String,
    pub error: String,
}
#[derive(Default, Debug, Serialize)]
pub struct ImportBatch {
    pub entries: Vec<MediaEntry>,
    pub errors: Vec<ImportError>,
    pub duplicates: usize,
    pub skipped: usize,
    pub done: bool,
}
pub fn local_path(path: &Path) -> bool {
    if !path.is_absolute() {
        return false;
    }
    let s = path.to_string_lossy();
    // Windows extended-length drive paths are local; UNC, device and remote paths are not.
    if s.starts_with(r"\\?\") {
        let rest = &s[4..];
        return rest.as_bytes().get(1) == Some(&b':') && rest.as_bytes().get(2) == Some(&b'\\');
    }
    !s.starts_with(r"\\") && !s.starts_with("//")
}
pub fn supported(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|s| s.to_str())
            .map(str::to_ascii_lowercase)
            .as_deref(),
        Some(
            "mp4"
                | "mov"
                | "m4v"
                | "mkv"
                | "webm"
                | "avi"
                | "mpeg"
                | "mpg"
                | "ts"
                | "mts"
                | "m2ts"
                | "ogv"
                | "wmv"
                | "flv"
        )
    )
}
fn key(path: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        PathBuf::from(path.to_string_lossy().to_lowercase())
    }
    #[cfg(not(windows))]
    {
        path.to_owned()
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SavedVideo {
    pub id: String,
    path: PathBuf,
    size: u64,
    modified: Option<SystemTime>,
}
impl Library {
    pub fn authorized_snapshot(&self, id: &str) -> Result<AuthorizedFile, String> {
        self.files
            .get(id)
            .cloned()
            .ok_or_else(|| "Vídeo não está autorizado na lista de trabalho.".into())
    }
    pub fn protected_paths(&self) -> Vec<PathBuf> {
        self.files.values().map(|f| f.path.clone()).collect()
    }

    pub fn snapshot(&self) -> Vec<SavedVideo> {
        let mut files: Vec<_> = self
            .files
            .values()
            .map(|f| SavedVideo {
                id: f.view.id.clone(),
                path: f.path.clone(),
                size: f.view.size,
                modified: f.modified,
            })
            .collect();
        files.sort_by_key(|f| f.id.parse::<u64>().unwrap_or(0));
        files
    }
    pub fn restore_saved(
        &mut self,
        saved: &[SavedVideo],
    ) -> (Vec<MediaEntry>, HashMap<String, String>, Vec<String>) {
        let mut entries = Vec::new();
        let mut mapping = HashMap::new();
        let mut warnings = Vec::new();
        for file in saved {
            let valid = fs::symlink_metadata(&file.path).is_ok_and(|m| {
                m.is_file()
                    && !m.file_type().is_symlink()
                    && m.len() == file.size
                    && m.modified().ok() == file.modified
            });
            if valid {
                match self.register(&file.path) {
                    Ok(Some(entry)) => {
                        mapping.insert(file.id.clone(), entry.id.clone());
                        entries.push(entry);
                        continue;
                    }
                    Ok(None) => {
                        warnings.push("Vídeo já presente; a sessão atual foi preservada.".into());
                        continue;
                    }
                    Err(_) => {}
                }
            }
            warnings.push(format!(
                "{}: arquivo ausente, alterado ou incompatível; importe novamente.",
                file.path.file_name().unwrap_or_default().to_string_lossy()
            ));
        }
        (entries, mapping, warnings)
    }

    pub fn register(&mut self, path: &Path) -> Result<Option<MediaEntry>, String> {
        if !local_path(path) {
            return Err("Selecione um caminho absoluto em disco local.".into());
        }
        let meta = fs::symlink_metadata(path).map_err(|_| "Arquivo inacessível.".to_string())?;
        if meta.file_type().is_symlink() || !meta.is_file() {
            return Err("Links e arquivos especiais não são aceitos.".into());
        }
        let path = fs::canonicalize(path)
            .map_err(|_| "Não foi possível resolver o caminho.".to_string())?;
        if !local_path(&path) || !supported(&path) {
            return Err("Formato ou caminho não permitido.".into());
        }
        let meta = fs::metadata(&path).map_err(|_| "Arquivo inacessível.".to_string())?;
        let canonical_key = key(&path);
        if self.paths.contains(&canonical_key) {
            return Ok(None);
        }
        self.next_id += 1;
        let view = MediaEntry {
            id: self.next_id.to_string(),
            name: path
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            folder: path
                .parent()
                .unwrap_or(Path::new(""))
                .to_string_lossy()
                .into_owned(),
            size: meta.len(),
        };
        self.files.insert(
            view.id.clone(),
            AuthorizedFile {
                view: view.clone(),
                path,
                modified: meta.modified().ok(),
            },
        );
        self.paths.insert(canonical_key);
        Ok(Some(view))
    }
    pub fn get(&self, id: &str) -> Result<AuthorizedFile, String> {
        let file = self
            .files
            .get(id)
            .ok_or("Vídeo não está na lista de trabalho.")?
            .clone();
        file.revalidate()?;
        Ok(file)
    }
    pub fn remove(&mut self, id: &str) -> Result<(), String> {
        let file = self
            .files
            .remove(id)
            .ok_or("Vídeo não está na lista de trabalho.")?;
        self.paths.remove(&key(&file.path));
        Ok(())
    }
}
impl AuthorizedFile {
    pub fn revalidate(&self) -> Result<(), String> {
        let meta =
            fs::symlink_metadata(&self.path).map_err(|_| "Arquivo removido ou inacessível.")?;
        if !meta.is_file()
            || meta.file_type().is_symlink()
            || meta.len() != self.view.size
            || meta.modified().ok() != self.modified
        {
            return Err(
                "Arquivo alterado desde a importação. Remova da lista e importe novamente.".into(),
            );
        }
        let canonical = fs::canonicalize(&self.path).map_err(|_| "Caminho inacessível.")?;
        if canonical != self.path || !local_path(&canonical) {
            return Err("Caminho foi alterado.".into());
        }
        Ok(())
    }
    pub fn validate_header(&self) -> Result<(), String> {
        self.revalidate()?;
        let mut header = [0u8; 64];
        let n = File::open(&self.path)
            .and_then(|mut f| f.read(&mut header))
            .map_err(|_| "Não foi possível ler o arquivo.")?;
        let h = &header[..n];
        let known = h.get(4..8) == Some(b"ftyp")
            || h.starts_with(&[0x1a, 0x45, 0xdf, 0xa3])
            || (h.starts_with(b"RIFF") && h.get(8..12) == Some(b"AVI "))
            || h.starts_with(b"OggS")
            || h.starts_with(b"FLV")
            || h.starts_with(&[0x30, 0x26, 0xb2, 0x75])
            || h.starts_with(&[0, 0, 1])
            || h.first() == Some(&0x47)
            || h.get(4) == Some(&0x47);
        if n == 0 || !known {
            return Err("Cabeçalho incompatível ou arquivo corrompido.".into());
        }
        Ok(())
    }
}
/// Keeps only a directory iterator and its traversal stack, never video contents.
pub struct Scanner {
    roots: VecDeque<PathBuf>,
    walker: Option<IntoIter>,
    explicit_file: bool,
}
impl Scanner {
    pub fn new(roots: Vec<PathBuf>) -> Self {
        Self {
            roots: roots.into(),
            walker: None,
            explicit_file: false,
        }
    }
    pub fn next(&mut self, library: &mut Library) -> ImportBatch {
        let mut batch = ImportBatch::default();
        // Bound discovery work per IPC call, including non-video entries and errors.
        for _ in 0..128 {
            if self.walker.is_none() {
                let Some(root) = self.roots.pop_front() else {
                    batch.done = true;
                    break;
                };
                if !local_path(&root) {
                    batch.errors.push(ImportError {
                        name: root
                            .file_name()
                            .unwrap_or_default()
                            .to_string_lossy()
                            .into(),
                        error: "Pastas de rede e caminhos relativos não são aceitos.".into(),
                    });
                    continue;
                }
                self.explicit_file = root.is_file();
                self.walker = Some(
                    WalkDir::new(root)
                        .follow_links(false)
                        .follow_root_links(false)
                        .max_open(16)
                        .into_iter(),
                );
            }
            let Some(item) = self.walker.as_mut().unwrap().next() else {
                self.walker = None;
                continue;
            };
            match item {
                Err(_) => batch.errors.push(ImportError {
                    name: "Pasta ou arquivo".into(),
                    error: "Acesso negado ou caminho indisponível.".into(),
                }),
                Ok(item) => {
                    if item.file_type().is_dir() {
                        continue;
                    }
                    if !self.explicit_file && !supported(item.path()) {
                        batch.skipped += 1;
                        continue;
                    }
                    match library.register(item.path()) {
                        Ok(Some(entry)) => batch.entries.push(entry),
                        Ok(None) => batch.duplicates += 1,
                        Err(error) => batch.errors.push(ImportError {
                            name: item.file_name().to_string_lossy().into(),
                            error,
                        }),
                    }
                }
            }
        }
        batch
    }
}

pub const PREVIEW_CHUNK: u64 = 1024 * 1024;
pub fn byte_range(header: Option<&str>, size: u64) -> Result<(u64, u64, bool), String> {
    if size == 0 {
        return Err("Arquivo vazio.".into());
    }
    let Some(header) = header else {
        if size > PREVIEW_CHUNK {
            return Err("Esta prévia exige suporte a requisições parciais.".into());
        }
        return Ok((0, size - 1, false));
    };
    let value = header.strip_prefix("bytes=").ok_or("Intervalo inválido.")?;
    let (a, b) = value.split_once('-').ok_or("Intervalo inválido.")?;
    let (start, end) = if a.is_empty() {
        let suffix: u64 = b.parse().map_err(|_| "Intervalo inválido.")?;
        if suffix == 0 {
            return Err("Intervalo inválido.".into());
        }
        (size.saturating_sub(suffix), size - 1)
    } else {
        let start: u64 = a.parse().map_err(|_| "Intervalo inválido.")?;
        let end = if b.is_empty() {
            size - 1
        } else {
            b.parse::<u64>()
                .map_err(|_| "Intervalo inválido.")?
                .min(size - 1)
        };
        (start, end)
    };
    if start >= size || start > end {
        return Err("Intervalo fora do arquivo.".into());
    }
    Ok((
        start,
        end.min(start.saturating_add(PREVIEW_CHUNK - 1)),
        true,
    ))
}
pub fn read_preview(
    file: &AuthorizedFile,
    range: Option<&str>,
) -> Result<(Vec<u8>, u64, u64, bool), String> {
    file.revalidate()?;
    let (start, end, partial) = byte_range(range, file.view.size)?;
    let mut reader = File::open(&file.path).map_err(|_| "Arquivo inacessível.")?;
    reader
        .seek(SeekFrom::Start(start))
        .map_err(|_| "Não foi possível buscar no arquivo.")?;
    let mut bytes = vec![0; (end - start + 1) as usize];
    reader
        .read_exact(&mut bytes)
        .map_err(|_| "Arquivo mudou durante a leitura.")?;
    Ok((bytes, start, end, partial))
}

mod font_sources;
pub mod typography;
