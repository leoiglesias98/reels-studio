//! CI evidence generator: fixed lavfi and project-authored graphics only. No input-media option.
use reels_media_core::{
    probe,
    render::{
        self,
        output::{Destination, Stage},
    },
    Library,
};
use std::{
    fs,
    path::PathBuf,
    process::Command,
    sync::{atomic::AtomicBool, Arc},
};
#[tokio::main]
async fn main() {
    if let Err(e) = run().await {
        eprintln!("Synthetic evidence failed: {e}");
        std::process::exit(1)
    }
}
async fn run() -> Result<(), String> {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../work/mission4-evidence");
    fs::create_dir_all(&root).map_err(|_| "Cannot create evidence directory")?;
    let source = root.join("synthetic-source.mp4");
    let status = Command::new(render::find_ffmpeg()?)
        .args([
            "-v",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=s=320x180:r=24:d=2",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=48000:duration=2",
            "-c:v",
            "libx264",
            "-threads",
            "1",
            "-c:a",
            "aac",
            "-t",
            "2",
        ])
        .arg(&source)
        .status()
        .map_err(|_| "Cannot create synthetic source")?;
    if !status.success() {
        return Err("Synthetic source generation failed".into());
    }
    let mut body: serde_json::Value =
        serde_json::from_str(include_str!("../../../tests/fixtures/composition-v1.json")).unwrap();
    body["images"] = serde_json::json!([]);
    body["texts"][0]["text"] = serde_json::json!("REELS STUDIO\nExportacao local");
    body["texts"][0]["size"] = serde_json::json!(64);
    let mut lib = Library::default();
    let id = lib
        .register(&source)?
        .ok_or("Synthetic source not registered")?
        .id;
    let dest = Destination::authorize(
        &root
            .canonicalize()
            .map_err(|_| "Evidence path unavailable")?,
    )?;
    let stage = Stage::create(&dest)?;
    let duration = render::render(
        lib.get(&id)?,
        body,
        Default::default(),
        stage.dir.clone(),
        Arc::new(AtomicBool::new(false)),
        Arc::new(|_, _| {}),
    )
    .await
    .map_err(|_| "Synthetic export failed")?;
    stage.publish(&dest, "synthetic.mp4", None, &lib.protected_paths())?;
    stage.cleanup(&dest)?;
    let out = dest.path.join("synthetic.mp4");
    let mut outputs = Library::default();
    let id = outputs
        .register(&out)?
        .ok_or("Synthetic output unavailable")?
        .id;
    let meta = probe::analyze(&outputs.get(&id)?, &probe::find_ffprobe()?).await?;
    let decode = Command::new(render::find_ffmpeg()?)
        .args(["-v", "error", "-xerror", "-i"])
        .arg(&out)
        .args(["-f", "null", "-"])
        .status()
        .map_err(|_| "Cannot validate full decode")?;
    if !decode.success() {
        return Err("Synthetic output failed full decode".into());
    }
    let evidence = serde_json::json!({"synthetic_only":true,"profile":{"crf":20,"preset":"fast","fps":30},"width":meta.width,"height":meta.height,"codec":meta.codec,"audio":meta.has_audio,"duration":meta.duration,"source_duration":duration,"full_decode":true});
    fs::write(
        root.join("metadata.json"),
        serde_json::to_vec_pretty(&evidence).unwrap(),
    )
    .map_err(|_| "Cannot write evidence metadata")?;
    println!(
        "Synthetic MP4 validated: {}x{}, H.264/AAC, {:.3}s, full decode passed",
        meta.width, meta.height, meta.duration
    );
    Ok(())
}
