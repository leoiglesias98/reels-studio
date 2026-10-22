use reels_media_core::{render, thumbnail, Library};
use std::{
    fs,
    path::PathBuf,
    process::Command,
    sync::atomic::{AtomicU64, Ordering},
};
static NEXT: AtomicU64 = AtomicU64::new(0);
struct Temp(PathBuf);
impl Temp {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!(
            "reels-thumbnails-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&path).unwrap();
        Self(path)
    }
}
impl Drop for Temp {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
#[tokio::test]
async fn real_local_frames_are_small_preserve_aspect_and_never_change_originals() {
    let dir = Temp::new();
    let binary = render::find_ffmpeg().expect("FFmpeg is required for thumbnail integration tests");
    let mut library = Library::default();
    for (i, size, sar, expected) in [
        (0, "640x360", "1", (320, 180)),
        (1, "360x640", "1", (180, 320)),
        (2, "320x180", "2", (320, 90)),
    ] {
        let path = dir.0.join(format!("{i} ; original.mp4"));
        assert!(Command::new(&binary)
            .args([
                "-v",
                "error",
                "-f",
                "lavfi",
                "-i",
                &format!("color=c=purple:s={size},setsar={sar}"),
                "-t",
                "0.2",
                "-c:v",
                "libx264",
                "-threads",
                "1",
                "-pix_fmt",
                "yuv420p"
            ])
            .arg(&path)
            .status()
            .unwrap()
            .success());
        let original = fs::read(&path).unwrap();
        let entry = library.register(&path).unwrap().unwrap();
        let file = library.get(&entry.id).unwrap();
        let bytes = thumbnail::extract(&file, &binary).await.unwrap();
        assert!(bytes.len() <= thumbnail::MAX_BYTES);
        assert_eq!(
            image::guess_format(&bytes).unwrap(),
            image::ImageFormat::Jpeg
        );
        let frame = image::load_from_memory(&bytes).unwrap();
        assert_eq!((frame.width(), frame.height()), expected);
        assert_eq!(fs::read(&path).unwrap(), original);
        library.remove(&entry.id).unwrap();
        assert!(library.get(&entry.id).is_err());
        assert!(path.exists());
    }
    // Only the three original fixtures exist: no persistent thumbnail/cache files.
    assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 3);
}
#[tokio::test]
async fn rejects_missing_changed_corrupt_media_and_missing_decoder() {
    let dir = Temp::new();
    let path = dir.0.join("bad.mp4");
    fs::write(&path, b"bad data").unwrap();
    let mut library = Library::default();
    let entry = library.register(&path).unwrap().unwrap();
    let file = library.get(&entry.id).unwrap();
    let binary = render::find_ffmpeg().expect("FFmpeg is required");
    assert!(thumbnail::extract(&file, &binary).await.is_err());
    // Valid-looking container header still cannot yield an invented frame.
    fs::write(&path, b"\0\0\0\x18ftypisom\0\0\0\0isomiso2").unwrap();
    assert!(thumbnail::extract(&file, &binary).await.is_err());
    library.remove(&entry.id).unwrap();
    let entry = library.register(&path).unwrap().unwrap();
    let file = library.get(&entry.id).unwrap();
    assert!(thumbnail::extract(&file, &binary).await.is_err());
    assert!(thumbnail::extract(&file, &dir.0.join("no-ffmpeg"))
        .await
        .is_err());
    fs::remove_file(&path).unwrap();
    assert!(thumbnail::extract(&file, &binary).await.is_err());
    assert!(library.get("../arbitrary.mp4").is_err());
}
