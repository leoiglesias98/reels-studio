use crate::{local_path, AuthorizedFile};
use serde::Serialize;
use serde_json::Value;
use std::{
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};
use tokio::{
    io::{AsyncRead, AsyncReadExt},
    process::Command,
};

#[derive(Clone, Debug, Serialize)]
pub struct Metadata {
    pub duration: f64,
    pub width: u32,
    pub height: u32,
    pub aspect_ratio: f64,
    pub orientation: String,
    pub fps: Option<f64>,
    pub codec: String,
    pub size: u64,
    pub has_audio: bool,
    pub rotation: i32,
}
#[derive(Clone, Debug, Serialize)]
pub struct Diagnostic {
    pub available: bool,
    pub message: String,
}

pub fn find_ffprobe() -> Result<PathBuf, String> {
    let paths = std::env::var_os("PATH").ok_or("FFprobe ausente do PATH.")?;
    find_in_path(&paths)
}
fn find_in_path(paths: &std::ffi::OsStr) -> Result<PathBuf, String> {
    let cwd = std::env::current_dir()
        .ok()
        .and_then(|p| p.canonicalize().ok());
    for dir in std::env::split_paths(paths) {
        if !local_path(&dir) || dir.canonicalize().ok().as_ref() == cwd.as_ref() {
            continue;
        }
        #[cfg(windows)]
        let name = "ffprobe.exe";
        #[cfg(not(windows))]
        let name = "ffprobe";
        let candidate = dir.join(name);
        if candidate.is_file() {
            if let Ok(path) = candidate.canonicalize() {
                if local_path(&path) {
                    return Ok(path);
                }
            }
        }
    }
    Err("FFprobe não encontrado. Instale uma distribuição confiável do FFmpeg, adicione a pasta bin ao PATH e reinicie o Reels Studio.".into())
}
async fn bounded_read(reader: impl AsyncRead + Unpin, limit: u64) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    reader
        .take(limit + 1)
        .read_to_end(&mut bytes)
        .await
        .map_err(|_| "Falha ao ler resposta do FFprobe.")?;
    if bytes.len() as u64 > limit {
        return Err("Resposta do FFprobe excedeu o limite de segurança.".into());
    }
    Ok(bytes)
}
pub(crate) async fn execute(
    binary: &Path,
    args: &[&std::ffi::OsStr],
    timeout: Duration,
) -> Result<Vec<u8>, String> {
    let mut cmd = Command::new(binary);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    #[cfg(windows)]
    cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW, no shell.
    let mut child = cmd
        .spawn()
        .map_err(|_| "Não foi possível executar FFprobe. Verifique instalação e permissões.")?;
    let stdout = child.stdout.take().ok_or("Saída FFprobe indisponível.")?;
    let stderr = child
        .stderr
        .take()
        .ok_or("Diagnóstico FFprobe indisponível.")?;
    let result = tokio::time::timeout(timeout, async {
        tokio::try_join!(
            bounded_read(stdout, 1024 * 1024),
            bounded_read(stderr, 16 * 1024),
            async {
                child
                    .wait()
                    .await
                    .map_err(|_| "Falha ao aguardar FFprobe.".to_string())
            }
        )
    })
    .await;
    match result {
        Ok(Ok((out,_err,status))) if status.success() => Ok(out),
        Ok(Ok(_)) => Err("FFprobe não conseguiu analisar este arquivo. Formato inválido, corrompido ou não suportado.".into()),
        other => {
            let _ = child.kill().await;
            let _ = child.wait().await;
            match other { Ok(Err(e)) => Err(e), _ => Err(format!("FFprobe excedeu o tempo limite ({} s).",timeout.as_secs())) }
        }
    }
}
pub async fn diagnostic() -> Diagnostic {
    match find_ffprobe() {
        Err(message) => Diagnostic {
            available: false,
            message,
        },
        Ok(path) => match execute(&path, &["-version".as_ref()], Duration::from_secs(5)).await {
            Ok(bytes) => {
                let text = String::from_utf8_lossy(&bytes);
                let line = text.lines().next().unwrap_or("");
                if line.starts_with("ffprobe version") {
                    Diagnostic {
                        available: true,
                        message: line.chars().take(200).collect(),
                    }
                } else {
                    Diagnostic {
                        available: false,
                        message: "O executável encontrado não respondeu como FFprobe.".into(),
                    }
                }
            }
            Err(message) => Diagnostic {
                available: false,
                message,
            },
        },
    }
}
pub async fn analyze(file: &AuthorizedFile, binary: &Path) -> Result<Metadata, String> {
    file.validate_header()?;
    let args: Vec<&std::ffi::OsStr> = vec!["-v".as_ref(),"error".as_ref(),"-protocol_whitelist".as_ref(),"file,pipe".as_ref(),"-print_format".as_ref(),"json".as_ref(),"-show_entries".as_ref(),"format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate,sample_aspect_ratio,duration:stream_tags=rotate:stream_side_data=rotation:stream_disposition=attached_pic".as_ref(),"-i".as_ref(),file.path.as_os_str()];
    let bytes = execute(binary, &args, Duration::from_secs(30)).await?;
    file.revalidate()?;
    parse(&bytes, file.view.size)
}
fn number(v: &Value) -> Option<f64> {
    v.as_f64()
        .or_else(|| v.as_str()?.parse().ok())
        .filter(|n| n.is_finite())
}
fn rational(v: &Value) -> Option<f64> {
    let s = v.as_str()?;
    let (a, b) = s.split_once('/').or_else(|| s.split_once(':'))?;
    let (a, b) = (a.parse::<f64>().ok()?, b.parse::<f64>().ok()?);
    let n = a / b;
    (n.is_finite() && n > 0.).then_some(n)
}
pub fn parse(bytes: &[u8], size: u64) -> Result<Metadata, String> {
    let json: Value =
        serde_json::from_slice(bytes).map_err(|_| "FFprobe retornou JSON inválido.")?;
    let streams = json["streams"]
        .as_array()
        .ok_or("FFprobe não retornou streams.")?;
    let video = streams
        .iter()
        .find(|s| {
            s["codec_type"] == "video"
                && s["disposition"]["attached_pic"].as_i64().unwrap_or(0) == 0
        })
        .ok_or("Nenhum stream de vídeo encontrado.")?;
    let w = video["width"]
        .as_u64()
        .filter(|v| *v > 0 && *v <= u32::MAX as u64)
        .ok_or("Largura inválida.")? as u32;
    let h = video["height"]
        .as_u64()
        .filter(|v| *v > 0 && *v <= u32::MAX as u64)
        .ok_or("Altura inválida.")? as u32;
    let duration = number(&json["format"]["duration"])
        .or_else(|| number(&video["duration"]))
        .filter(|n| *n > 0.)
        .ok_or("Duração indisponível ou inválida.")?;
    let raw_rotation = video["side_data_list"]
        .as_array()
        .and_then(|a| a.iter().find_map(|v| number(&v["rotation"])))
        .or_else(|| number(&video["tags"]["rotate"]))
        .unwrap_or(0.);
    let rotation = (raw_rotation.round() as i32).rem_euclid(360);
    let sar = rational(&video["sample_aspect_ratio"]).unwrap_or(1.);
    let mut aspect_ratio = (w as f64 * sar) / h as f64;
    let (width, height) = if rotation == 90 || rotation == 270 {
        aspect_ratio = 1. / aspect_ratio;
        (h, w)
    } else {
        (w, h)
    };
    if !aspect_ratio.is_finite() || aspect_ratio <= 0. {
        return Err("Proporção inválida.".into());
    }
    let orientation = if (aspect_ratio - 1.).abs() < 0.01 {
        "Quadrado"
    } else if aspect_ratio > 1. {
        "Horizontal"
    } else {
        "Vertical"
    }
    .into();
    let fps = rational(&video["avg_frame_rate"]).or_else(|| rational(&video["r_frame_rate"]));
    let codec = video["codec_name"]
        .as_str()
        .filter(|s| !s.is_empty())
        .unwrap_or("Desconhecido")
        .chars()
        .take(80)
        .collect();
    Ok(Metadata {
        duration,
        width,
        height,
        aspect_ratio,
        orientation,
        fps,
        codec,
        size,
        has_audio: streams.iter().any(|s| s["codec_type"] == "audio"),
        rotation,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn missing_tool_and_untrusted_path() {
        assert!(find_in_path(std::ffi::OsStr::new("relative/path")).is_err());
        assert!(find_in_path(std::ffi::OsStr::new("")).is_err());
    }
    #[cfg(unix)]
    #[tokio::test]
    async fn kills_timed_out_process() {
        let now = std::time::Instant::now();
        assert!(execute(
            Path::new("/usr/bin/sleep"),
            &["5".as_ref()],
            Duration::from_millis(40)
        )
        .await
        .is_err());
        assert!(now.elapsed() < Duration::from_secs(2));
    }
    #[test]
    fn validates_probe_output() {
        let input=br#"{"format":{"duration":"2.5"},"streams":[{"codec_type":"video","width":1920,"height":1080,"avg_frame_rate":"30000/1001","codec_name":"h264","side_data_list":[{"rotation":-90}]},{"codec_type":"audio"}]}"#;
        let meta = parse(input, 123).unwrap();
        assert_eq!((meta.width, meta.height), (1080, 1920));
        assert_eq!(meta.orientation, "Vertical");
        assert!(meta.has_audio);
        assert!((meta.fps.unwrap() - 29.97).abs() < 0.01);
        assert!(parse(b"not json", 0).is_err());
        assert!(parse(br#"{"streams":[{"codec_type":"audio"}]}"#, 0).is_err());
        assert!(parse(
            br#"{"streams":[{"codec_type":"video","width":0,"height":3}]}"#,
            0
        )
        .is_err());
    }
    #[test]
    fn handles_unknown_fps_and_sar() {
        let m=parse(br#"{"format":{"duration":"1"},"streams":[{"codec_type":"video","width":720,"height":576,"sample_aspect_ratio":"16:15","avg_frame_rate":"0/0"}]}"#,10).unwrap();
        assert_eq!(m.fps, None);
        assert!(!m.has_audio);
        assert!((m.aspect_ratio - 4. / 3.).abs() < 0.001);
        assert!(parse(br#"{"format":{"duration":"NaN"},"streams":[{"codec_type":"video","width":1,"height":1}]}"#,0).is_err());
    }
    #[tokio::test]
    async fn bounds_output() {
        assert!(bounded_read(&b"12345"[..], 4).await.is_err());
        assert_eq!(bounded_read(&b"1234"[..], 4).await.unwrap(), b"1234");
    }
}
