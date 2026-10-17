use reels_media_core::{byte_range, probe, Library, Scanner, PREVIEW_CHUNK};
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
        let p = std::env::temp_dir().join(format!(
            "reels-test-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&p).unwrap();
        Self(p)
    }
}
impl Drop for Temp {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
#[test]
fn progressive_import_duplicates_remove_and_validation() {
    let dir = Temp::new();
    for i in 0..151 {
        fs::write(dir.0.join(format!("{i}.mp4")), b"synthetic placeholder").unwrap();
    }
    fs::create_dir(dir.0.join("nested")).unwrap();
    fs::write(dir.0.join("nested/extra.WEBM"), b"bad").unwrap();
    fs::write(dir.0.join("notes.txt"), b"not video").unwrap();
    let mut library = Library::default();
    let mut scanner = Scanner::new(vec![dir.0.clone()]);
    let mut entries = Vec::new();
    let mut calls = 0;
    loop {
        let batch = scanner.next(&mut library);
        calls += 1;
        entries.extend(batch.entries);
        if batch.done {
            break;
        }
    }
    assert_eq!(entries.len(), 152);
    assert!(calls > 1);
    let path = dir.0.join("0.mp4");
    assert!(library.register(&path).unwrap().is_none());
    assert!(library.register(&PathBuf::from("../unsafe.mp4")).is_err());
    assert!(library.register(&dir.0.join("notes.txt")).is_err());
    let entry = entries.iter().find(|e| e.name == "0.mp4").unwrap();
    assert!(library.get(&entry.id).unwrap().validate_header().is_err());
    library.remove(&entry.id).unwrap();
    assert!(path.exists());
    assert!(library.get(&entry.id).is_err());
    let fresh = library.register(&path).unwrap().unwrap();
    fs::write(&path, b"changed").unwrap();
    assert!(library.get(&fresh.id).is_err());
    let entry = entries.iter().find(|e| e.name == "1.mp4").unwrap();
    fs::remove_file(dir.0.join("1.mp4")).unwrap();
    assert!(library.get(&entry.id).is_err());
}
#[cfg(unix)]
#[test]
fn rejects_symlinks_and_does_not_traverse_linked_directories() {
    use std::os::unix::fs::symlink;
    let a = Temp::new();
    let b = Temp::new();
    fs::write(b.0.join("video.mp4"), b"bad").unwrap();
    symlink(&b.0, a.0.join("outside")).unwrap();
    symlink(b.0.join("video.mp4"), a.0.join("linked.mp4")).unwrap();
    let mut library = Library::default();
    let mut scanner = Scanner::new(vec![a.0.clone()]);
    let batch = scanner.next(&mut library);
    assert!(batch.entries.is_empty());
    assert!(library.register(&a.0.join("linked.mp4")).is_err());
}
#[test]
fn preview_ranges_are_bounded() {
    assert_eq!(
        byte_range(Some("bytes=10-19"), 100).unwrap(),
        (10, 19, true)
    );
    assert_eq!(byte_range(Some("bytes=-10"), 100).unwrap(), (90, 99, true));
    assert_eq!(
        byte_range(Some("bytes=0-"), PREVIEW_CHUNK * 4).unwrap(),
        (0, PREVIEW_CHUNK - 1, true)
    );
    for h in [
        "bytes=100-",
        "bytes=20-10",
        "bytes=0-1,2-3",
        "bytes=-0",
        "invalid",
    ] {
        assert!(byte_range(Some(h), 100).is_err());
    }
    assert!(byte_range(None, PREVIEW_CHUNK + 1).is_err());
    assert!(byte_range(None, 0).is_err());
}
#[tokio::test]
async fn synthetic_batch_real_ffprobe() {
    // Required integration test: fails if FFmpeg/FFprobe are unavailable, never silently skips.
    let dir = Temp::new();
    let video = dir.0.join("paisagem com espaço.mp4");
    let status = Command::new("ffmpeg")
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=320x180:rate=25",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=44100",
            "-t",
            "1",
            "-c:v",
            "mpeg4",
            "-c:a",
            "aac",
            "-shortest",
        ])
        .arg(&video)
        .status()
        .expect("Instale FFmpeg para os testes sintéticos");
    assert!(status.success());
    let silent = dir.0.join("vertical.mp4");
    assert!(Command::new("ffmpeg")
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=size=90x160:rate=24",
            "-t",
            "0.5",
            "-c:v",
            "mpeg4"
        ])
        .arg(&silent)
        .status()
        .unwrap()
        .success());
    let bad = dir.0.join("corrompido.mp4");
    fs::write(&bad, b"broken").unwrap();
    let mut library = Library::default();
    let binary = probe::find_ffprobe().unwrap();
    assert!(probe::diagnostic().await.available);
    let mut successes = 0;
    let mut errors = 0;
    for p in [&bad, &video, &silent] {
        let entry = library.register(p).unwrap().unwrap();
        let file = library.get(&entry.id).unwrap();
        match probe::analyze(&file, &binary).await {
            Ok(meta) => {
                successes += 1;
                assert!(meta.duration > 0.);
                assert!(meta.size > 0);
                assert_eq!(meta.codec, "mpeg4");
                if p == &video {
                    assert!(meta.has_audio);
                    assert_eq!((meta.width, meta.height), (320, 180));
                    assert_eq!(meta.fps, Some(25.));
                } else {
                    assert!(!meta.has_audio);
                    assert_eq!(meta.orientation, "Vertical");
                }
            }
            Err(_) => errors += 1,
        }
    }
    assert_eq!((successes, errors), (2, 1));
    assert!(video.exists());
}
