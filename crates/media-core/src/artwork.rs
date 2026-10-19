//! User-selected raster artwork. No SVG, remote URLs, generic file access or writes.
use crate::local_path;
use image::{metadata::Orientation, ImageDecoder, ImageFormat, ImageReader, Limits};
use serde::Serialize;
use std::{
    collections::HashMap,
    fs::{self, File},
    io::{Cursor, Read},
    path::{Path, PathBuf},
    time::SystemTime,
};
pub const MAX_BYTES: u64 = 8 * 1024 * 1024;
#[derive(Clone, Debug, Serialize)]
pub struct Artwork {
    pub id: String,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub size: u64,
    pub mime: String,
}
struct Registered {
    view: Artwork,
    path: PathBuf,
    modified: Option<SystemTime>,
    bytes: Option<Vec<u8>>,
}
#[derive(Default)]
pub struct ArtworkCatalog {
    files: HashMap<String, Registered>,
    next: u64,
}
fn read_limited(path: &Path) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    File::open(path)
        .map_err(|_| "Imagem inacessível.")?
        .take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| "Falha ao ler imagem.")?;
    if bytes.is_empty() || bytes.len() as u64 > MAX_BYTES {
        return Err("Use uma imagem PNG/JPEG de até 8 MiB.".into());
    }
    Ok(bytes)
}
pub fn inspect(bytes: &[u8]) -> Result<(u32, u32, &'static str), String> {
    if bytes.is_empty() || bytes.len() as u64 > MAX_BYTES {
        return Err("Imagem vazia ou maior que 8 MiB.".into());
    }
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        let mut at = 8usize;
        while at + 12 <= bytes.len() {
            let n = u32::from_be_bytes(bytes[at..at + 4].try_into().unwrap()) as usize;
            if &bytes[at + 4..at + 8] == b"acTL" {
                return Err("PNG animado não é aceito. Salve uma imagem estática.".into());
            }
            let Some(next) = at.checked_add(12).and_then(|v| v.checked_add(n)) else {
                break;
            };
            at = next;
        }
    }
    let mut reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|_| "Cabeçalho de imagem inválido.")?;
    let mime = match reader.format() {
        Some(ImageFormat::Png) => "image/png",
        Some(ImageFormat::Jpeg) => "image/jpeg",
        _ => return Err("Use PNG ou JPEG. SVG e imagens animadas não são aceitos.".into()),
    };
    let mut limits = Limits::default();
    limits.max_image_width = Some(4096);
    limits.max_image_height = Some(4096);
    limits.max_alloc = Some(64 * 1024 * 1024);
    reader.limits(limits);
    let mut decoder = reader
        .into_decoder()
        .map_err(|_| "Imagem inválida ou dimensões excedidas.")?;
    let (width, height) = decoder.dimensions();
    if u64::from(width) * u64::from(height) > 4194304 {
        return Err("Imagem excede 4 megapixels. Reduza a resolução do logotipo.".into());
    }
    if decoder
        .orientation()
        .map_err(|_| "Metadados de orientação inválidos.")?
        != Orientation::NoTransforms
    {
        return Err(
            "Imagem contém rotação EXIF. Salve-a como PNG sem orientação antes de importar.".into(),
        );
    }
    let decoded = image::DynamicImage::from_decoder(decoder)
        .map_err(|_| "Imagem corrompida ou excede o limite de decodificação.")?;
    Ok((decoded.width(), decoded.height(), mime))
}
impl ArtworkCatalog {
    pub fn register_bytes(&mut self, bytes: Vec<u8>) -> Result<Artwork, String> {
        let (width, height, mime) = inspect(&bytes)?;
        if let Some(existing) = self
            .files
            .values()
            .find(|f| f.bytes.as_deref() == Some(bytes.as_slice()))
        {
            return Ok(existing.view.clone());
        }
        self.next += 1;
        let view = Artwork {
            id: format!("art-{}", self.next),
            name: "Imagem do modelo".into(),
            width,
            height,
            size: bytes.len() as u64,
            mime: mime.into(),
        };
        self.files.insert(
            view.id.clone(),
            Registered {
                view: view.clone(),
                path: PathBuf::new(),
                modified: None,
                bytes: Some(bytes),
            },
        );
        Ok(view)
    }
    pub fn register(&mut self, path: &Path) -> Result<Artwork, String> {
        if !local_path(path) {
            return Err("Selecione uma imagem em disco local.".into());
        }
        let meta = fs::symlink_metadata(path).map_err(|_| "Imagem inacessível.")?;
        if !meta.is_file() || meta.file_type().is_symlink() || meta.len() > MAX_BYTES {
            return Err("Use um arquivo PNG/JPEG regular de até 8 MiB, sem links.".into());
        }
        let path = path
            .canonicalize()
            .map_err(|_| "Caminho de imagem inválido.")?;
        let ext = path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        if !local_path(&path) || !matches!(ext.as_str(), "png" | "jpg" | "jpeg") {
            return Err("Extensão de imagem não permitida.".into());
        }
        let bytes = read_limited(&path)?;
        let (width, height, mime) = inspect(&bytes)?;
        if (ext == "png") != (mime == "image/png") {
            return Err("Extensão não corresponde ao conteúdo da imagem.".into());
        }
        self.next += 1;
        let view = Artwork {
            id: format!("art-{}", self.next),
            name: path
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into(),
            width,
            height,
            size: meta.len(),
            mime: mime.into(),
        };
        self.files.insert(
            view.id.clone(),
            Registered {
                view: view.clone(),
                path,
                modified: meta.modified().ok(),
                bytes: None,
            },
        );
        Ok(view)
    }
    pub fn read(&self, id: &str) -> Result<(Vec<u8>, String), String> {
        let file = self
            .files
            .get(id)
            .ok_or("Imagem não autorizada nesta sessão.")?;
        if let Some(bytes) = &file.bytes {
            return Ok((bytes.clone(), file.view.mime.clone()));
        }
        let meta =
            fs::symlink_metadata(&file.path).map_err(|_| "Imagem removida ou inacessível.")?;
        if !meta.is_file()
            || meta.file_type().is_symlink()
            || meta.len() != file.view.size
            || meta.modified().ok() != file.modified
            || file.path.canonicalize().ok().as_ref() != Some(&file.path)
        {
            return Err("Imagem alterada. Remova a camada e importe novamente.".into());
        }
        Ok((read_limited(&file.path)?, file.view.mime.clone()))
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_and_registers_only_rasters() {
        let image = image::RgbaImage::from_pixel(32, 16, image::Rgba([100, 150, 200, 255]));
        let mut data = Cursor::new(Vec::new());
        image.write_to(&mut data, ImageFormat::Png).unwrap();
        assert_eq!(inspect(data.get_ref()).unwrap(), (32, 16, "image/png"));
        assert!(inspect(b"<svg/>").is_err());
        assert!(inspect(b"broken").is_err());
        let dir = std::env::temp_dir().join(format!("reels-artwork-test-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("logo.png");
        fs::write(&path, data.get_ref()).unwrap();
        let mut catalog = ArtworkCatalog::default();
        let asset = catalog.register(&path).unwrap();
        assert_eq!(catalog.read(&asset.id).unwrap().0, *data.get_ref());
        assert!(catalog.read("../../secret").is_err());
        let wrong = dir.join("wrong.jpg");
        fs::write(&wrong, data.get_ref()).unwrap();
        assert!(catalog.register(&wrong).is_err());
        fs::remove_file(&path).unwrap();
        assert!(catalog.read(&asset.id).is_err());
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn rejects_oversized_decoded_image() {
        let image = image::GrayImage::new(4097, 1);
        let mut bytes = Cursor::new(Vec::new());
        image.write_to(&mut bytes, ImageFormat::Png).unwrap();
        assert!(inspect(bytes.get_ref()).is_err());
    }
}

#[cfg(test)]
mod additional_tests {
    use super::*;
    #[test]
    fn rejects_animation_and_exif_rotation() {
        let mut apng = b"\x89PNG\r\n\x1a\n".to_vec();
        apng.extend_from_slice(&[0, 0, 0, 0]);
        apng.extend_from_slice(b"acTL");
        apng.extend_from_slice(&[0, 0, 0, 0]);
        assert!(inspect(&apng).unwrap_err().contains("animado"));
        let image = image::RgbImage::from_pixel(8, 4, image::Rgb([20, 30, 40]));
        let mut jpeg = Cursor::new(Vec::new());
        image.write_to(&mut jpeg, ImageFormat::Jpeg).unwrap();
        assert_eq!(inspect(jpeg.get_ref()).unwrap(), (8, 4, "image/jpeg"));
        let exif = b"Exif\0\0II\x2a\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0\0\0\0\0";
        let mut rotated = vec![0xff, 0xd8, 0xff, 0xe1];
        rotated.extend_from_slice(&((exif.len() + 2) as u16).to_be_bytes());
        rotated.extend_from_slice(exif);
        rotated.extend_from_slice(&jpeg.get_ref()[2..]);
        assert!(inspect(&rotated).unwrap_err().contains("EXIF"));
    }
}
