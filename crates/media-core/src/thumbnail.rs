//! Small, disposable previews. Never writes a source, thumbnail, or database.
use crate::{probe, AuthorizedFile};
use std::{io::Cursor, path::Path, time::Duration};

pub const MAX_BYTES: usize = 256 * 1024;
pub async fn extract(file: &AuthorizedFile, binary: &Path) -> Result<Vec<u8>, String> {
    file.validate_header()?;
    // First frame: bounded sequential decoding, no full-file scan or arbitrary filters.
    // dar includes sample aspect ratio; FFmpeg applies display rotation by default.
    let filter = "scale=w='max(2,trunc(min(320,320*dar)/2)*2)':h='max(2,trunc(min(320,320/dar)/2)*2)',setsar=1";
    let args: Vec<&std::ffi::OsStr> = vec![
        "-v".as_ref(),
        "error".as_ref(),
        "-nostdin".as_ref(),
        "-max_alloc".as_ref(),
        "67108864".as_ref(),
        "-protocol_whitelist".as_ref(),
        "file,pipe".as_ref(),
        "-probesize".as_ref(),
        "5242880".as_ref(),
        "-analyzeduration".as_ref(),
        "2000000".as_ref(),
        "-threads".as_ref(),
        "1".as_ref(),
        "-i".as_ref(),
        file.path.as_os_str(),
        "-map".as_ref(),
        "0:v:0".as_ref(),
        "-an".as_ref(),
        "-sn".as_ref(),
        "-dn".as_ref(),
        "-frames:v".as_ref(),
        "1".as_ref(),
        "-vf".as_ref(),
        filter.as_ref(),
        "-threads".as_ref(),
        "1".as_ref(),
        "-filter_threads".as_ref(),
        "1".as_ref(),
        "-c:v".as_ref(),
        "mjpeg".as_ref(),
        "-q:v".as_ref(),
        "5".as_ref(),
        "-f".as_ref(),
        "image2pipe".as_ref(),
        "pipe:1".as_ref(),
    ];
    let bytes = probe::execute(binary, &args, Duration::from_secs(8)).await
        .map_err(|_| "Miniatura indisponível: FFmpeg não decodificou o quadro dentro dos limites. Verifique a ferramenta e o arquivo.".to_string())?;
    file.revalidate()?;
    validate(&bytes)?;
    Ok(bytes)
}
fn validate(bytes: &[u8]) -> Result<(), String> {
    if bytes.is_empty() || bytes.len() > MAX_BYTES {
        return Err("Miniatura excedeu o limite de segurança.".into());
    }
    let reader = image::ImageReader::with_format(Cursor::new(bytes), image::ImageFormat::Jpeg);
    let (w, h) = reader
        .into_dimensions()
        .map_err(|_| "Miniatura inválida.")?;
    if !(1..=320).contains(&w) || !(1..=320).contains(&h) {
        return Err("Dimensões da miniatura inválidas.".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_invalid_or_oversized_rasters() {
        assert!(validate(&[]).is_err());
        assert!(validate(&vec![0; MAX_BYTES + 1]).is_err());
        assert!(validate(b"not a JPEG").is_err());
        let mut bytes = Cursor::new(Vec::new());
        image::DynamicImage::new_rgb8(321, 2)
            .write_to(&mut bytes, image::ImageFormat::Jpeg)
            .unwrap();
        assert!(validate(bytes.get_ref()).is_err());
    }
}
