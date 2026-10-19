//! Developer/QA CLI. Explicit local files only; this is never exposed through IPC.
use reels_media_core::{
    composition,
    render::{
        self,
        output::{Destination, Stage},
    },
    Library,
};
use std::{
    collections::HashMap,
    fs,
    path::PathBuf,
    sync::{atomic::AtomicBool, Arc},
};
#[tokio::main]
async fn main() {
    if let Err(e) = run().await {
        eprintln!("Synthetic renderer failed: {e}");
        std::process::exit(1)
    }
}
async fn run() -> Result<(), String> {
    let args: Vec<PathBuf> = std::env::args_os().skip(1).map(Into::into).collect();
    if args.len() != 4 {
        return Err("Usage: render_fixture SOURCE CONFIG OUTPUT_DIRECTORY LOGO_PNG".into());
    }
    let meta = fs::metadata(&args[1]).map_err(|_| "Fixture config absent")?;
    if meta.len() > 1024 * 1024 {
        return Err("Fixture config too large".into());
    }
    let body = serde_json::from_slice(&fs::read(&args[1]).map_err(|_| "Fixture unreadable")?)
        .map_err(|_| "Fixture JSON invalid")?;
    composition::composition(&body)?;
    let mut library = Library::default();
    let id = library
        .register(&args[0])?
        .ok_or("Fixture not supported")?
        .id;
    let source = library.get(&id)?;
    let bytes = fs::read(&args[3]).map_err(|_| "Synthetic logo unavailable")?;
    reels_media_core::artwork::inspect(&bytes)?;
    let mut images = HashMap::new();
    images.insert("art-1".into(), bytes);
    let dest = Destination::authorize(&args[2])?;
    let stage = Stage::create(&dest)?;
    let result = render::render(
        source,
        body,
        images,
        stage.dir.clone(),
        Arc::new(AtomicBool::new(false)),
        Arc::new(|_, _| {}),
    )
    .await
    .map_err(|_| "Real renderer rejected fixture".to_string())
    .and_then(|_| stage.publish(&dest, "result.mp4", None, &library.protected_paths()));
    let cleanup = stage.cleanup(&dest);
    result?;
    cleanup?;
    Ok(())
}
