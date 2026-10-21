//! Destination grants, owned staging and publication. Never delete original/final videos.
use crate::{local_path, AuthorizedFile};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File, OpenOptions},
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};
fn linked(meta: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    meta.file_type().is_symlink()
}
static SEQUENCE: AtomicU64 = AtomicU64::new(0);
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Destination {
    pub path: PathBuf,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Fingerprint {
    len: u64,
    modified: Option<SystemTime>,
    digest: String,
}
pub fn fingerprint(path: &Path) -> Result<Fingerprint, String> {
    let meta = fs::symlink_metadata(path).map_err(|_| "Arquivo de destino inacessível.")?;
    if !meta.is_file() || linked(&meta) {
        return Err("Destino existente precisa ser arquivo regular, sem links.".into());
    }
    let mut file = File::open(path).map_err(|_| "Saída inacessível.")?;
    let mut hash = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let count = file
            .read(&mut buf)
            .map_err(|_| "Não foi possível verificar a saída existente.")?;
        if count == 0 {
            break;
        }
        hash.update(&buf[..count]);
    }
    Ok(Fingerprint {
        len: meta.len(),
        modified: meta.modified().ok(),
        digest: format!("{:x}", hash.finalize()),
    })
}
impl Destination {
    pub fn authorize(path: &Path) -> Result<Self, String> {
        if !local_path(path) {
            return Err("Escolha uma pasta absoluta em disco local; UNC não é suportado.".into());
        }
        for ancestor in path.ancestors() {
            if linked(&fs::symlink_metadata(ancestor).map_err(|_| "Pasta de destino inacessível.")?)
            {
                return Err("Pasta de destino não pode atravessar links/junções.".into());
            }
        }
        let path = path
            .canonicalize()
            .map_err(|_| "Não foi possível resolver o destino.")?;
        if !path.is_dir() || !local_path(&path) {
            return Err("Destino precisa ser uma pasta local.".into());
        }
        Ok(Self { path })
    }
    pub fn revalidate(&self) -> Result<(), String> {
        let current = Self::authorize(&self.path)?;
        if current.path != self.path {
            return Err("Pasta de destino alterada; selecione novamente.".into());
        }
        Ok(())
    }
    pub fn file(&self, name: &str) -> Result<PathBuf, String> {
        self.revalidate()?;
        validate_name(name)?;
        Ok(self.path.join(name))
    }
}
pub fn validate_pattern(pattern: &str) -> Result<(), String> {
    if pattern.trim().is_empty()
        || pattern.chars().count() > 160
        || pattern
            .chars()
            .any(|c| c.is_control() || "/\\:*?\"<>|".contains(c))
    {
        return Err("Padrão de nome inválido: use texto e {nome}/{indice}, sem separadores ou caracteres reservados.".into());
    }
    let stripped = pattern
        .replace("{nome}", "video")
        .replace("{indice}", "1")
        .replace("{ordem}", "001")
        .replace("{ordem4}", "0001");
    if stripped.contains(['{', '}']) {
        return Err("Tokens permitidos: {nome}, {indice}, {ordem} e {ordem4}.".into());
    }
    validate_name(&format!("{stripped}.mp4"))
}
pub fn filename(pattern: &str, source: &AuthorizedFile, index: i64) -> Result<String, String> {
    filename_numbered(pattern, source, index, index)
}
pub fn filename_numbered(
    pattern: &str,
    source: &AuthorizedFile,
    index: i64,
    order: i64,
) -> Result<String, String> {
    validate_pattern(pattern)?;
    if order < 1 || order > 1_000_000_000 {
        return Err("Índice de lote inválido.".into());
    }
    let original = source
        .path
        .file_stem()
        .unwrap_or_default()
        .to_string_lossy();
    let safe: String = original
        .chars()
        .map(|c| {
            if c.is_control() || "/\\:*?\"<>|{}".contains(c) {
                '-'
            } else {
                c
            }
        })
        .collect();
    let safe = safe.trim_matches([' ', '.']);
    let base = if safe.is_empty() { "video" } else { safe };
    let name = format!(
        "{}.mp4",
        pattern
            .replace("{nome}", base)
            .replace("{indice}", &index.to_string())
            .replace("{ordem}", &format!("{order:03}"))
            .replace("{ordem4}", &format!("{order:04}"))
    );
    validate_name(&name)?;
    Ok(name)
}
pub fn validate_name(name: &str) -> Result<(), String> {
    let stem = name
        .split('.')
        .next()
        .unwrap_or("")
        .trim_end()
        .to_ascii_uppercase();
    if name.encode_utf16().count() > 220
        || name.trim() != name
        || name.ends_with('.')
        || name.contains("..")
        || !name.ends_with(".mp4")
        || name
            .chars()
            .any(|c| c.is_control() || "/\\:*?\"<>|".contains(c))
        || [
            "CON", "PRN", "AUX", "NUL", "COM¹", "COM²", "COM³", "LPT¹", "LPT²", "LPT³",
        ]
        .contains(&stem.as_str())
        || (stem.len() == 4
            && (stem.starts_with("COM") || stem.starts_with("LPT"))
            && matches!(stem.as_bytes()[3], b'1'..=b'9'))
    {
        return Err("Nome de saída inválido/reservado no Windows. Use um padrão simples.".into());
    }
    Ok(())
}
pub fn protect(target: &Path, sources: &[PathBuf]) -> Result<(), String> {
    if let Ok(meta) = fs::symlink_metadata(target) {
        if linked(&meta) || !meta.is_file() {
            return Err("Destino existente não é um arquivo regular seguro.".into());
        }
    }
    for source in sources {
        if source == target
            || (target.exists() && same_file::is_same_file(source, target).unwrap_or(false))
        {
            return Err("A saída coincide com uma fonte original (inclusive hard link). Nenhum original pode ser substituído.".into());
        }
    }
    Ok(())
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Stage {
    pub dir: PathBuf,
    token: String,
}
impl Stage {
    pub fn create(dest: &Destination) -> Result<Self, String> {
        dest.revalidate()?;
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|_| "Relógio indisponível.")?
            .as_nanos();
        let token = format!(
            "{now:x}-{}-{}",
            std::process::id(),
            SEQUENCE.fetch_add(1, Ordering::Relaxed)
        );
        let dir = dest.path.join(format!(".reels-studio-{token}"));
        fs::create_dir(&dir).map_err(|_| "Sem permissão/espaço para temporários no destino.")?;
        OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(dir.join("owner"))
            .and_then(|mut f| f.write_all(token.as_bytes()))
            .map_err(|_| "Falha ao registrar temporário próprio.")?;
        Ok(Self { dir, token })
    }
    pub fn cleanup(&self, dest: &Destination) -> Result<(), String> {
        dest.revalidate()?;
        if self.dir.parent() != Some(dest.path.as_path())
            || self.dir.file_name().unwrap_or_default()
                != format!(".reels-studio-{}", self.token).as_str()
        {
            return Err("Temporário não pertence à tarefa; nada removido.".into());
        }
        if !self.dir.exists() {
            return Ok(());
        }
        if linked(&fs::symlink_metadata(&self.dir).map_err(|_| "Temporário inacessível.")?) {
            return Err("Temporário alterado; nada removido.".into());
        }
        let owner = self.dir.join("owner");
        let meta = fs::symlink_metadata(&owner).map_err(|_| "Identidade do temporário ausente.")?;
        if !meta.is_file() || linked(&meta) || meta.len() > 128 {
            return Err("Identidade do temporário inválida.".into());
        }
        let mut value = String::new();
        File::open(&owner)
            .and_then(|mut f| f.read_to_string(&mut value))
            .map_err(|_| "Identidade do temporário inacessível.")?;
        if value != self.token {
            return Err("Temporário não autorizado; nada removido.".into());
        }
        for name in ["background.png", "foreground.png", "result.mp4"] {
            let p = self.dir.join(name);
            if let Ok(m) = fs::symlink_metadata(&p) {
                if !m.is_file() || linked(&m) {
                    return Err("Temporário alterado; limpeza interrompida.".into());
                }
                fs::remove_file(p).map_err(|_| "Temporário ainda em uso; não removido.")?
            }
        }
        // Never recurse: unexpected files may belong to someone else.
        if fs::read_dir(&self.dir)
            .map_err(|_| "Temporário inacessível.")?
            .filter_map(Result::ok)
            .any(|e| e.file_name() != "owner")
        {
            return Err("Arquivos desconhecidos no temporário; pasta preservada.".into());
        }
        fs::remove_file(owner)
            .and_then(|_| fs::remove_dir(&self.dir))
            .map_err(|_| "Não foi possível limpar temporários próprios.".into())
    }
    pub fn publish(
        &self,
        dest: &Destination,
        name: &str,
        replace: Option<&Fingerprint>,
        sources: &[PathBuf],
    ) -> Result<(), String> {
        let target = dest.file(name)?;
        protect(&target, sources)?;
        if self.dir.parent() != Some(dest.path.as_path())
            || self.dir.file_name().unwrap_or_default()
                != format!(".reels-studio-{}", self.token).as_str()
            || linked(&fs::symlink_metadata(&self.dir).map_err(|_| "Temporário inacessível.")?)
        {
            return Err("Temporário alterado; publicação recusada.".into());
        }
        let owner = self.dir.join("owner");
        let m = fs::symlink_metadata(&owner).map_err(|_| "Identidade ausente.")?;
        if !m.is_file()
            || linked(&m)
            || m.len() > 128
            || fs::read_to_string(owner).map_err(|_| "Identidade inacessível.")? != self.token
        {
            return Err("Identidade do temporário inválida; publicação recusada.".into());
        }
        let input = self.dir.join("result.mp4");
        let meta = fs::symlink_metadata(&input).map_err(|_| "MP4 temporário ausente.")?;
        if !meta.is_file() || linked(&meta) || meta.len() == 0 {
            return Err("MP4 temporário inválido.".into());
        }
        if let Some(expected) = replace {
            if &fingerprint(&target)? != expected {
                return Err("Saída existente mudou desde a confirmação. Nada substituído; confirme novamente.".into());
            }
            fs::rename(input, target)
                .map_err(|_| "Substituição atômica falhou; arquivo anterior preservado.")?;
        } else {
            // Atomic no-clobber on the same volume. Unsupported filesystems fail closed.
            fs::hard_link(&input,&target).map_err(|_|"Publicação segura falhou (colisão/permissão ou volume sem hard links). Use pasta local NTFS e tente novamente; nada foi sobrescrito.".to_string())?;
        }
        #[cfg(unix)]
        {
            let _ = File::open(&dest.path).and_then(|f| f.sync_all());
        }
        Ok(())
    }
}
