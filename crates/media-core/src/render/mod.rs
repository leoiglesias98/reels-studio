//! Typed local rendering. No shell/filter/URL received from the frontend.
mod layers;
pub mod output;
mod process;
use crate::{composition, local_path, probe, AuthorizedFile};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::process::Stdio;
use std::{
    collections::HashMap,
    ffi::OsString,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::Duration,
};
use tokio::{io::AsyncReadExt, process::Command};

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Rect {
    pub x: i64,
    pub y: i64,
    pub width: i64,
    pub height: i64,
}
#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Geometry {
    pub frame: Rect,
    pub rect: Rect,
    pub visible: Rect,
}
pub(crate) fn n(v: &Value) -> f64 {
    v.as_f64().unwrap()
}
pub(crate) fn s(v: &Value) -> &str {
    v.as_str().unwrap()
}
pub(crate) fn round(v: f64) -> i64 {
    (v + 0.5).floor() as i64
} // Math.round, including negative ties.
pub fn geometry(body: &Value, aspect: f64) -> Result<Geometry, String> {
    composition::composition(body)?;
    if !aspect.is_finite() || aspect <= 0. || aspect > 1000. {
        return Err("Proporção inválida; analise novamente.".into());
    }
    let c = &body["canvas"];
    let w = n(&c["width"]);
    let h = n(&c["height"]);
    let v = &body["video"];
    let f = &v["frame"];
    let frame = Rect {
        x: round(n(&f["x"]) * w),
        y: round(n(&f["y"]) * h),
        width: round(n(&f["width"]) * w).max(1),
        height: round(n(&f["height"]) * h).max(1),
    };
    let base = if v["fit"] == "contain" {
        (frame.width as f64 / aspect).min(frame.height as f64)
    } else {
        (frame.width as f64 / aspect).max(frame.height as f64)
    } * n(&v["zoom"]);
    let mut rect = Rect {
        x: 0,
        y: 0,
        width: round(base * aspect).max(1),
        height: round(base).max(1),
    };
    if rect.width > 32768 || rect.height > 32768 {
        return Err("Escala extrema; reduza o zoom.".into());
    }
    rect.x = round(
        frame.x as f64
            + (frame.width - rect.width) as f64 * n(&v["alignX"])
            + n(&v["offsetX"]) * frame.width as f64,
    );
    rect.y = round(
        frame.y as f64
            + (frame.height - rect.height) as f64 * n(&v["alignY"])
            + n(&v["offsetY"]) * frame.height as f64,
    );
    let x = 0.max(frame.x).max(rect.x);
    let y = 0.max(frame.y).max(rect.y);
    let right = (w as i64)
        .min(frame.x + frame.width)
        .min(rect.x + rect.width);
    let bottom = (h as i64)
        .min(frame.y + frame.height)
        .min(rect.y + rect.height);
    Ok(Geometry {
        frame,
        rect,
        visible: Rect {
            x,
            y,
            width: if composition::hidden(body, "@video") {
                0
            } else {
                (right - x).max(0)
            },
            height: (bottom - y).max(0),
        },
    })
}
pub fn find_ffmpeg() -> Result<PathBuf, String> {
    let paths = std::env::var_os("PATH").ok_or("FFmpeg ausente no PATH.")?;
    let cwd = std::env::current_dir()
        .ok()
        .and_then(|p| p.canonicalize().ok());
    for dir in std::env::split_paths(&paths) {
        if !local_path(&dir) || dir.canonicalize().ok().as_ref() == cwd.as_ref() {
            continue;
        }
        let path = dir.join(if cfg!(windows) {
            "ffmpeg.exe"
        } else {
            "ffmpeg"
        });
        if path.is_file() {
            if let Ok(p) = path.canonicalize() {
                if local_path(&p) {
                    return Ok(p);
                }
            }
        }
    }
    Err("FFmpeg não encontrado. Instale FFmpeg/FFprobe confiáveis e reinicie o aplicativo.".into())
}
pub async fn diagnostic() -> probe::Diagnostic {
    let result = async {
        let binary = find_ffmpeg()?;
        let pd = probe::diagnostic().await;
        if !pd.available {
            return Err(pd.message);
        }
        let bytes = probe::execute(&binary, &["-version".as_ref()], Duration::from_secs(5)).await?;
        if !bytes.starts_with(b"ffmpeg version") {
            return Err("Executável não respondeu como FFmpeg.".into());
        }
        let enc = probe::execute(
            &binary,
            &["-hide_banner".as_ref(), "-encoders".as_ref()],
            Duration::from_secs(5),
        )
        .await?;
        let enc = String::from_utf8_lossy(&enc);
        if !enc
            .lines()
            .any(|l| l.split_whitespace().nth(1) == Some("libx264"))
            || !enc
                .lines()
                .any(|l| l.split_whitespace().nth(1) == Some("aac"))
        {
            return Err("Esta distribuição precisa dos encoders libx264 e AAC.".into());
        }
        Ok("FFmpeg/FFprobe disponíveis · H.264 (libx264) e AAC.".to_string())
    }
    .await;
    match result {
        Ok(message) => probe::Diagnostic {
            available: true,
            message,
        },
        Err(message) => probe::Diagnostic {
            available: false,
            message,
        },
    }
}
pub type Progress = Arc<dyn Fn(f64, &str) + Send + Sync>;
#[derive(Debug, PartialEq)]
pub enum RenderError {
    Cancelled,
    Failed(String),
}
impl From<String> for RenderError {
    fn from(e: String) -> Self {
        Self::Failed(e)
    }
}
/// Render only into an owned staging directory. Publication is a separate queue commit.
pub async fn render(
    source: AuthorizedFile,
    body: Value,
    images: HashMap<String, Vec<u8>>,
    stage: PathBuf,
    cancel: Arc<AtomicBool>,
    progress: Progress,
) -> Result<f64, RenderError> {
    progress(0., "Verificando fonte e recursos");
    let probe = probe::find_ffprobe()?;
    let binary = find_ffmpeg()?;
    let meta = tokio::select! { result=probe::analyze(&source,&probe)=>result?, _=cancelled(&cancel)=>return Err(RenderError::Cancelled) };
    if cancel.load(Ordering::Acquire) {
        return Err(RenderError::Cancelled);
    }
    let aspect = meta.aspect_ratio;
    let copy = stage.clone();
    let (geo, width, height) = tokio::task::spawn_blocking(move || {
        let geo = geometry(&body, aspect)?;
        layers::prepare(&body, &geo, &images, &copy)?;
        Ok::<_, String>((
            geo,
            n(&body["canvas"]["width"]) as u32,
            n(&body["canvas"]["height"]) as u32,
        ))
    })
    .await
    .map_err(|_| RenderError::Failed("Falha ao preparar camadas.".into()))??;
    if cancel.load(Ordering::Acquire) {
        return Err(RenderError::Cancelled);
    }
    source.revalidate()?;
    let mut args: Vec<OsString> = [
        "-hide_banner",
        "-loglevel",
        "error",
        "-nostdin",
        "-y",
        "-threads",
        "2",
        "-protocol_whitelist",
        "file,pipe",
        "-i",
    ]
    .map(Into::into)
    .to_vec();
    args.push(source.path.as_os_str().to_owned());
    for name in ["background.png", "foreground.png"] {
        args.extend(
            [
                "-threads",
                "1",
                "-loop",
                "1",
                "-framerate",
                "30",
                "-i",
                name,
            ]
            .map(Into::into),
        )
    }
    let graph = if geo.visible.width > 0 && geo.visible.height > 0 {
        format!("[0:V:0]format=rgba,scale={}:{}:flags=bilinear,setsar=1,crop={}:{}:{}:{},setpts=PTS-STARTPTS[v];[1:v][v]overlay={}:{}:eof_action=repeat:format=rgb[base];[base][2:v]overlay=0:0:format=rgb,format=yuv420p[out]",geo.rect.width,geo.rect.height,geo.visible.width,geo.visible.height,geo.visible.x-geo.rect.x,geo.visible.y-geo.rect.y,geo.visible.x,geo.visible.y)
    } else {
        "[1:v][2:v]overlay=0:0:format=rgb,format=yuv420p[out]".into()
    };
    args.extend([
        "-filter_complex_threads".into(),
        "1".into(),
        "-filter_complex".into(),
        graph.into(),
        "-map".into(),
        "[out]".into(),
    ]);
    if meta.has_audio {
        args.extend(
            [
                "-map",
                "0:a:0",
                "-af",
                "aresample=async=1:first_pts=0,apad",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
            ]
            .map(Into::into),
        )
    } else {
        args.push("-an".into())
    }
    args.extend(
        [
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "20",
            "-threads",
            "2",
            "-r",
            "30",
            "-fps_mode",
            "cfr",
            "-pix_fmt",
            "yuv420p",
            "-map_metadata",
            "-1",
            "-map_chapters",
            "-1",
            "-metadata:s:v:0",
            "rotate=0",
            "-movflags",
            "+faststart",
            "-t",
        ]
        .map(Into::into),
    );
    args.push(meta.duration.to_string().into());
    args.extend(["-progress", "pipe:1", "-nostats", "result.mp4"].map(Into::into));
    let mut cmd = Command::new(binary);
    cmd.args(args)
        .current_dir(&stage)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    process::configure(&mut cmd)?;
    let mut child = cmd.spawn().map_err(|_| {
        RenderError::Failed(
            "Não foi possível iniciar FFmpeg; verifique instalação/permissões.".into(),
        )
    })?;
    let _life = process::contain(&child)?;
    let mut stdout = child
        .stdout
        .take()
        .ok_or_else(|| RenderError::Failed("Progresso indisponível.".into()))?;
    let mut stderr = child
        .stderr
        .take()
        .ok_or_else(|| RenderError::Failed("Diagnóstico indisponível.".into()))?;
    let errors = tokio::spawn(async move {
        let mut saved = Vec::new();
        let mut buf = [0u8; 4096];
        loop {
            match stderr.read(&mut buf).await {
                Ok(0) | Err(_) => break,
                Ok(count) => {
                    if saved.len() < 32768 {
                        let take = count.min(32768 - saved.len());
                        saved.extend_from_slice(&buf[..take]);
                    }
                }
            }
        }
        saved
    });
    let mut buf = [0u8; 4096];
    let mut pending = Vec::<u8>::new();
    let mut dropping = false;
    let mut eof = false;
    let start = tokio::time::Instant::now();
    let limit = Duration::from_secs_f64((meta.duration * 100. + 120.).min(86400.));
    progress(0., "Renderizando no computador");
    let status = loop {
        tokio::select! {
         status=child.wait()=>break status.map_err(|_|RenderError::Failed("Falha ao aguardar FFmpeg.".into()))?,
         chunk=stdout.read(&mut buf),if !eof=>match chunk{
          Ok(0)|Err(_)=>eof=true,
          Ok(count)=>for byte in &buf[..count]{if *byte==b'\n'{if !dropping{if let Ok(line)=std::str::from_utf8(&pending){if let Some(us)=line.trim().strip_prefix("out_time_us=").and_then(|v|v.parse::<f64>().ok()).filter(|v|v.is_finite()){progress((us/1_000_000./meta.duration).clamp(0.,0.99),"Renderizando no computador");}}}pending.clear();dropping=false;}else if pending.len()<256{pending.push(*byte)}else{dropping=true;}}
         },
         _=tokio::time::sleep(Duration::from_millis(100))=>{
          if cancel.load(Ordering::Acquire)||start.elapsed()>limit{let _=child.kill().await;let _=child.wait().await;let _=errors.await;
           return Err(if cancel.load(Ordering::Acquire){RenderError::Cancelled}else{RenderError::Failed("Renderização excedeu o tempo limite; temporário não publicado.".into())})}
         }
        }
    };
    let raw = errors.await.unwrap_or_default();
    if cancel.load(Ordering::Acquire) {
        return Err(RenderError::Cancelled);
    }
    if !status.success() {
        let text = String::from_utf8_lossy(&raw).to_lowercase();
        return Err(RenderError::Failed(if text.contains("no space left"){"Sem espaço no destino. Libere espaço e tente novamente."}else if text.contains("permission denied"){"Sem permissão de gravação/leitura. Confira o destino e a fonte."}else{"FFmpeg falhou ao decodificar ou codificar este vídeo; verifique codecs, arquivos e instalação. Nenhum MP4 final foi publicado."}.into()));
    }
    progress(0.99, "Validando o MP4 antes de publicar");
    source.revalidate()?;
    let output = stage.join("result.mp4");
    tokio::select! { result=verify(&output,&probe,width,height,meta.duration,meta.has_audio)=>result?, _=cancelled(&cancel)=>return Err(RenderError::Cancelled) };
    std::fs::OpenOptions::new()
        .read(true)
        .write(true)
        .open(stage.join("result.mp4"))
        .and_then(|f| f.sync_all())
        .map_err(|_| RenderError::Failed("Não foi possível confirmar os bytes no disco.".into()))?;
    Ok(meta.duration)
}
pub async fn verify(
    path: &Path,
    binary: &Path,
    width: u32,
    height: u32,
    duration: f64,
    audio: bool,
) -> Result<(), String> {
    let args:Vec<&std::ffi::OsStr>=vec!["-v".as_ref(),"error".as_ref(),"-protocol_whitelist".as_ref(),"file,pipe".as_ref(),"-show_entries".as_ref(),"format=duration:stream=codec_type,codec_name,width,height,pix_fmt:stream_side_data=rotation".as_ref(),"-of".as_ref(),"json".as_ref(),"-i".as_ref(),path.as_os_str()];
    let bytes = probe::execute(binary, &args, Duration::from_secs(30)).await?;
    let v: Value = serde_json::from_slice(&bytes).map_err(|_| "Verificação MP4 inválida.")?;
    let streams = v["streams"].as_array().ok_or("MP4 sem streams.")?;
    let video = streams
        .iter()
        .find(|s| s["codec_type"] == "video")
        .ok_or("MP4 sem vídeo.")?;
    let d = v["format"]["duration"]
        .as_str()
        .and_then(|s| s.parse::<f64>().ok())
        .ok_or("Duração MP4 inválida.")?;
    let sound = streams.iter().find(|s| s["codec_type"] == "audio");
    if video["codec_name"] != "h264"
        || video["width"] != width
        || video["height"] != height
        || video["pix_fmt"] != "yuv420p"
        || !d.is_finite()
        || (d - duration).abs() > 0.25
        || audio != sound.is_some()
        || sound.is_some_and(|a| a["codec_name"] != "aac")
        || video["side_data_list"]
            .as_array()
            .is_some_and(|a| a.iter().any(|s| s["rotation"].as_i64().unwrap_or(0) != 0))
    {
        return Err("MP4 não passou na verificação de dimensões, codecs, áudio ou duração; temporário preservado como não concluído.".into());
    }
    Ok(())
}

async fn cancelled(token: &AtomicBool) {
    while !token.load(Ordering::Acquire) {
        tokio::time::sleep(Duration::from_millis(50)).await
    }
}
