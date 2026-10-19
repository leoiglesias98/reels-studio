use reels_media_core::{
    probe,
    queue::{
        runner::{access, Runner},
        Policy, QueueStore,
    },
    render::{
        self,
        output::{Destination, Stage},
    },
    Library,
};
use serde_json::Value;
use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc,
    },
    time::Duration,
};
static NEXT: AtomicU64 = AtomicU64::new(0);
struct Temp(PathBuf);
impl Temp {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!(
            "reels-export-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir(&path).unwrap();
        Self(path.canonicalize().unwrap())
    }
}
impl Drop for Temp {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
fn config() -> Value {
    let mut v: Value =
        serde_json::from_str(include_str!("../../../tests/fixtures/composition-v1.json")).unwrap();
    v["images"] = serde_json::json!([]);
    v
}
fn generate(path: &Path, size: &str, fps: &str, duration: &str, audio: bool) {
    let mut cmd = Command::new(render::find_ffmpeg().unwrap());
    cmd.args([
        "-v",
        "error",
        "-y",
        "-f",
        "lavfi",
        "-i",
        &format!("testsrc2=s={size}:r={fps}:d={duration}"),
    ]);
    if audio {
        cmd.args([
            "-f",
            "lavfi",
            "-i",
            &format!("sine=frequency=440:sample_rate=48000:duration={duration}"),
            "-c:a",
            "aac",
        ]);
    }
    cmd.args([
        "-c:v", "libx264", "-threads", "1", "-pix_fmt", "yuv420p", "-t", duration,
    ])
    .arg(path);
    assert!(cmd.status().unwrap().success());
}
async fn idle(runner: &Arc<Runner>) {
    tokio::time::timeout(Duration::from_secs(90), async {
        while runner.active.load(Ordering::Acquire) {
            tokio::time::sleep(Duration::from_millis(50)).await
        }
    })
    .await
    .expect("Queue must finish");
    assert!(runner.error.lock().unwrap().is_none());
}
#[tokio::test]
async fn real_mp4_has_dimensions_h264_aac_duration_and_unicode_paths() {
    let dir = Temp::new();
    let source = dir.0.join("vídeo ação fonte.mp4");
    generate(&source, "160x90", "12", "1", true);
    let mut library = Library::default();
    let entry = library.register(&source).unwrap().unwrap();
    let file = library.get(&entry.id).unwrap();
    let dest = Destination::authorize(&dir.0).unwrap();
    let stage = Stage::create(&dest).unwrap();
    let fractions = Arc::new(std::sync::Mutex::new(Vec::new()));
    let copy = fractions.clone();
    let progress: render::Progress = Arc::new(move |p, _| copy.lock().unwrap().push(p));
    render::render(
        file.clone(),
        config(),
        Default::default(),
        stage.dir.clone(),
        Arc::new(AtomicBool::new(false)),
        progress,
    )
    .await
    .unwrap();
    stage
        .publish(&dest, "resultado ação.mp4", None, &[source.clone()])
        .unwrap();
    stage.cleanup(&dest).unwrap();
    let out = dir.0.join("resultado ação.mp4");
    let mut outputs = Library::default();
    let id = outputs.register(&out).unwrap().unwrap().id;
    let meta = probe::analyze(&outputs.get(&id).unwrap(), &probe::find_ffprobe().unwrap())
        .await
        .unwrap();
    assert_eq!((meta.width, meta.height), (1080, 1920));
    assert_eq!(meta.codec, "h264");
    assert!(meta.has_audio);
    assert!((meta.duration - 1.).abs() < 0.1);
    assert!((meta.fps.unwrap() - 30.).abs() < 0.01);
    assert!(source.exists());
    assert!(fractions
        .lock()
        .unwrap()
        .iter()
        .all(|p| *p >= 0. && *p <= 0.99));
    let status = Command::new(render::find_ffmpeg().unwrap())
        .args(["-v", "error", "-xerror", "-i"])
        .arg(&out)
        .args(["-f", "null", "-"])
        .status()
        .unwrap();
    assert!(status.success());
}
#[tokio::test]
async fn mixed_batch_continues_after_missing_source_and_preserves_silent_video() {
    let dir = Temp::new();
    let a = dir.0.join("ausente.mp4");
    let b = dir.0.join("vertical.mp4");
    generate(&a, "80x80", "24", "0.4", false);
    generate(&b, "90x160", "60", "0.5", false);
    let mut library = Library::default();
    let a_id = library.register(&a).unwrap().unwrap().id;
    let b_id = library.register(&b).unwrap().unwrap().id;
    let a = library.get(&a_id).unwrap();
    let b = library.get(&b_id).unwrap();
    fs::remove_file(&a.path).unwrap();
    let dest = Destination::authorize(&dir.0).unwrap();
    let mut store = QueueStore::open(&dir.0.join("queue.sqlite3")).unwrap();
    let mut body = config();
    body["canvas"] = serde_json::json!({"width":360,"height":640});
    body["texts"][0]["size"] = serde_json::json!(24);
    store
        .enqueue(
            &[(a, body.clone()), (b, body)],
            &Default::default(),
            &dest,
            "{nome}_editado",
            Policy::Rename,
            &library.protected_paths(),
        )
        .unwrap();
    let runner = Runner::new(Ok(store));
    runner.start();
    idle(&runner).await;
    let view = access(&runner.store, |s| s.overview(0)).unwrap();
    assert_eq!(view.total, 2);
    assert_eq!(view.finished, 2);
    assert!(view.jobs.iter().any(|j| j.state == "failed"));
    assert!(view.jobs.iter().any(|j| j.state == "completed"));
    let output = dir.0.join("vertical_editado.mp4");
    let mut out = Library::default();
    let id = out.register(&output).unwrap().unwrap().id;
    let meta = probe::analyze(&out.get(&id).unwrap(), &probe::find_ffprobe().unwrap())
        .await
        .unwrap();
    assert!(!meta.has_audio);
    assert_eq!((meta.width, meta.height), (360, 640));
}

#[test]
fn geometry_matches_canvas_shared_fixtures_and_rejects_invalid_input() {
    let cases: Value =
        serde_json::from_str(include_str!("../../../tests/fixtures/render-scenes.json")).unwrap();
    for c in cases.as_array().unwrap() {
        assert_eq!(
            serde_json::to_value(
                render::geometry(&c["config"], c["aspect"].as_f64().unwrap()).unwrap()
            )
            .unwrap(),
            c["expected"],
            "{}",
            c["name"]
        );
    }
    assert!(render::geometry(&config(), f64::NAN).is_err());
    let mut invalid = config();
    invalid["video"]["zoom"] = serde_json::json!(-1);
    assert!(render::geometry(&invalid, 1.).is_err());
}
#[test]
fn names_publication_and_cleanup_fail_closed() {
    use render::output::*;
    for name in [
        "../x.mp4",
        "C:\\x.mp4",
        "CON.mp4",
        "LPT1.mp4",
        "a/b.mp4",
        "x..mp4",
        "a.mp4 ",
    ] {
        assert!(validate_name(name).is_err(), "{name}");
    }
    for pattern in ["../{nome}", "{command}", "{nome}:x"] {
        assert!(validate_pattern(pattern).is_err());
    }
    let dir = Temp::new();
    let dest = Destination::authorize(&dir.0).unwrap();
    let original = dir.0.join("original.mp4");
    fs::write(&original, b"original bytes").unwrap();
    let alias = dir.0.join("alias.mp4");
    fs::hard_link(&original, &alias).unwrap();
    assert!(protect(&alias, &[original.clone()]).is_err());
    let stage = Stage::create(&dest).unwrap();
    fs::write(stage.dir.join("result.mp4"), b"new bytes").unwrap();
    assert!(stage.publish(&dest, "original.mp4", None, &[]).is_err());
    assert_eq!(fs::read(&original).unwrap(), b"original bytes");
    let fingerprint = fingerprint(&original).unwrap();
    fs::write(&original, b"changed bytes").unwrap();
    assert!(stage
        .publish(&dest, "original.mp4", Some(&fingerprint), &[])
        .is_err());
    fs::write(stage.dir.join("unknown.txt"), b"preserve").unwrap();
    assert!(stage.cleanup(&dest).is_err());
    assert_eq!(
        fs::read(stage.dir.join("unknown.txt")).unwrap(),
        b"preserve"
    );
    assert!(original.exists());
}
#[test]
fn queue_lock_recovery_future_version_and_transaction_rollback() {
    let dir = Temp::new();
    let source = dir.0.join("fonte.mp4");
    fs::write(&source, b"synthetic placeholder").unwrap();
    let mut library = Library::default();
    let id = library.register(&source).unwrap().unwrap().id;
    let file = library.get(&id).unwrap();
    let dest = Destination::authorize(&dir.0).unwrap();
    let db = dir.0.join("queue.sqlite3");
    let mut store = QueueStore::open(&db).unwrap();
    assert!(QueueStore::open(&db).is_err());
    let mut invalid = config();
    invalid["version"] = serde_json::json!(99);
    assert!(store
        .enqueue(
            &[(file.clone(), config()), (file.clone(), invalid)],
            &Default::default(),
            &dest,
            "{nome}_editado",
            Policy::Rename,
            &[source.clone()]
        )
        .is_err());
    assert_eq!(store.overview(0).unwrap().total, 0);
    store
        .enqueue(
            &[(file, config())],
            &Default::default(),
            &dest,
            "{nome}_editado",
            Policy::Rename,
            &[source],
        )
        .unwrap();
    let id = store.next().unwrap().unwrap();
    store.update(id, "running", 0.4, "test").unwrap();
    let stage = Stage::create(&dest).unwrap();
    fs::write(stage.dir.join("result.mp4"), b"partial").unwrap();
    store.stage(id, Some(&stage)).unwrap();
    drop(store);
    let mut reopened = QueueStore::open(&db).unwrap();
    assert_eq!(reopened.job_view(id).unwrap().state, "interrupted");
    assert_eq!(reopened.job_view(id).unwrap().progress, 0.);
    assert!(reopened.load(id).unwrap().stage.is_some());
    reopened.retry(id).unwrap();
    assert_eq!(reopened.job_view(id).unwrap().state, "queued");
    drop(reopened);
    let conn = rusqlite::Connection::open(&db).unwrap();
    conn.pragma_update(None, "user_version", 99).unwrap();
    drop(conn);
    assert!(QueueStore::open(&db)
        .err()
        .unwrap()
        .contains("mais recente"));
    assert!(stage.dir.exists());
}
#[tokio::test]
async fn collisions_require_fresh_confirmation_and_sources_are_never_replaced() {
    let dir = Temp::new();
    let source = dir.0.join("fonte.mp4");
    generate(&source, "80x80", "24", "0.4", false);
    let mut lib = Library::default();
    let id = lib.register(&source).unwrap().unwrap().id;
    let file = lib.get(&id).unwrap();
    let dest = Destination::authorize(&dir.0).unwrap();
    let mut body = config();
    body["canvas"] = serde_json::json!({"width":360,"height":640});
    body["texts"] = serde_json::json!([]);
    let mut store = QueueStore::open(&dir.0.join("queue.sqlite3")).unwrap();
    fs::write(dir.0.join("existente.mp4"), b"old").unwrap();
    for policy in [Policy::Skip, Policy::Ask, Policy::Rename] {
        store
            .enqueue(
                &[(file.clone(), body.clone())],
                &Default::default(),
                &dest,
                "existente",
                policy,
                &lib.protected_paths(),
            )
            .unwrap();
    }
    store
        .enqueue(
            &[(file, body)],
            &Default::default(),
            &dest,
            "fonte",
            Policy::Ask,
            &lib.protected_paths(),
        )
        .unwrap();
    let runner = Runner::new(Ok(store));
    runner.start();
    idle(&runner).await;
    let view = access(&runner.store, |s| s.overview(0)).unwrap();
    assert!(view.jobs.iter().any(|j| j.state == "skipped"));
    assert!(view
        .jobs
        .iter()
        .any(|j| j.state == "completed" && j.output_name == "existente (2).mp4"));
    assert!(view
        .jobs
        .iter()
        .any(|j| j.state == "failed" && j.output_name == "fonte.mp4"));
    let job = view
        .jobs
        .iter()
        .find(|j| j.state == "awaiting_confirmation")
        .unwrap();
    fs::write(dir.0.join("existente.mp4"), b"modified").unwrap();
    assert!(access(&runner.store, |s| s.confirm(job.id, job.revision)).is_err());
    let fresh = access(&runner.store, |s| s.job_view(job.id)).unwrap();
    assert!(fresh.revision > job.revision);
    access(&runner.store, |s| s.confirm(fresh.id, fresh.revision)).unwrap();
    runner.start();
    idle(&runner).await;
    assert_eq!(
        access(&runner.store, |s| s.job_view(fresh.id))
            .unwrap()
            .state,
        "completed"
    );
    assert!(source.exists());
}
#[tokio::test]
async fn active_cancellation_removes_only_owned_temporary_and_allows_retry() {
    let dir = Temp::new();
    let source = dir.0.join("longa.mp4");
    generate(&source, "160x90", "15", "20", false);
    let original = fs::read(&source).unwrap();
    let mut lib = Library::default();
    let id = lib.register(&source).unwrap().unwrap().id;
    let mut store = QueueStore::open(&dir.0.join("queue.sqlite3")).unwrap();
    let dest = Destination::authorize(&dir.0).unwrap();
    store
        .enqueue(
            &[(lib.get(&id).unwrap(), config())],
            &Default::default(),
            &dest,
            "cancelado",
            Policy::Rename,
            &lib.protected_paths(),
        )
        .unwrap();
    let id = store.next().unwrap().unwrap();
    let runner = Runner::new(Ok(store));
    runner.start();
    tokio::time::timeout(Duration::from_secs(15), async {
        loop {
            let view = access(&runner.store, |s| s.job_view(id)).unwrap();
            if view.progress > 0. {
                break;
            }
            assert_ne!(view.state, "failed", "{}", view.message);
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
    })
    .await
    .unwrap();
    runner.cancel(id).unwrap();
    idle(&runner).await;
    let view = access(&runner.store, |s| s.job_view(id)).unwrap();
    assert_eq!(view.state, "cancelled");
    assert!(!dir.0.join("cancelado.mp4").exists());
    assert_eq!(fs::read(&source).unwrap(), original);
    assert!(!fs::read_dir(&dir.0)
        .unwrap()
        .filter_map(Result::ok)
        .any(|e| e
            .file_name()
            .to_string_lossy()
            .starts_with(".reels-studio-")));
    access(&runner.store, |s| s.retry(id)).unwrap();
    assert_eq!(
        access(&runner.store, |s| s.job_view(id)).unwrap().progress,
        0.
    );
}
#[tokio::test]
async fn corrupt_source_and_unsupported_text_report_errors_without_raw_paths() {
    let dir = Temp::new();
    let bad = dir.0.join("private-invalid.mp4");
    fs::write(&bad, b"not a video").unwrap();
    let mut lib = Library::default();
    let id = lib.register(&bad).unwrap().unwrap().id;
    let dest = Destination::authorize(&dir.0).unwrap();
    let stage = Stage::create(&dest).unwrap();
    let err = render::render(
        lib.get(&id).unwrap(),
        config(),
        Default::default(),
        stage.dir.clone(),
        Arc::new(AtomicBool::new(false)),
        Arc::new(|_, _| {}),
    )
    .await
    .unwrap_err();
    assert!(!format!("{err:?}").contains("private-invalid"));
    stage.cleanup(&dest).unwrap();
    let good = dir.0.join("good.mp4");
    generate(&good, "80x80", "24", "0.2", false);
    let id = lib.register(&good).unwrap().unwrap().id;
    let mut c = config();
    c["texts"][0]["text"] = serde_json::json!("😀");
    let stage = Stage::create(&dest).unwrap();
    assert!(render::render(
        lib.get(&id).unwrap(),
        c,
        Default::default(),
        stage.dir.clone(),
        Arc::new(AtomicBool::new(false)),
        Arc::new(|_, _| {})
    )
    .await
    .is_err());
    assert!(!stage.dir.join("result.mp4").exists());
    stage.cleanup(&dest).unwrap();
}

#[tokio::test]
async fn interrupted_queue_restarts_with_embedded_images_and_keeps_completed_outputs() {
    use image::{ImageFormat, Rgba, RgbaImage};
    use std::io::Cursor;
    let dir = Temp::new();
    let source = dir.0.join("fonte.mp4");
    generate(&source, "90x160", "60", "0.5", true);
    let mut lib = Library::default();
    let id = lib.register(&source).unwrap().unwrap().id;
    let source = lib.get(&id).unwrap();
    let mut png = Cursor::new(Vec::new());
    RgbaImage::from_pixel(40, 20, Rgba([255u8, 0, 255, 255]))
        .write_to(&mut png, ImageFormat::Png)
        .unwrap();
    let image_file = dir.0.join("logo.png");
    fs::write(&image_file, png.get_ref()).unwrap();
    let images = std::collections::HashMap::from([("art-1".to_string(), png.into_inner())]);
    let mut body = config();
    body["canvas"] = serde_json::json!({"width":360,"height":640});
    body["texts"][0]["size"] = serde_json::json!(24);
    body["images"] = serde_json::json!([{"id":"logo","assetId":"art-1","x":0.1,"y":0.8,"width":0.2,"opacity":0.7}]);
    let dest = Destination::authorize(&dir.0).unwrap();
    let db = dir.0.join("queue.sqlite3");
    let mut store = QueueStore::open(&db).unwrap();
    store
        .enqueue(
            &[(source.clone(), body.clone()), (source, body)],
            &images,
            &dest,
            "persistente_{indice}",
            Policy::Rename,
            &lib.protected_paths(),
        )
        .unwrap();
    let first = store.next().unwrap().unwrap();
    let stage = Stage::create(&dest).unwrap();
    fs::write(stage.dir.join("result.mp4"), b"interrupted bytes").unwrap();
    store.stage(first, Some(&stage)).unwrap();
    store
        .update(first, "publishing", 0.99, "test interruption")
        .unwrap();
    drop(store);
    fs::remove_file(&image_file).unwrap();
    let conn = rusqlite::Connection::open(&db).unwrap();
    assert_eq!(
        conn.query_row("SELECT count(*) FROM assets", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        1
    );
    drop(conn);
    let mut reopened = QueueStore::open(&db).unwrap();
    assert_eq!(reopened.overview(0).unwrap().interrupted, 2);
    reopened.retry_interrupted().unwrap();
    let runner = Runner::new(Ok(reopened));
    runner.start();
    idle(&runner).await;
    let view = access(&runner.store, |s| s.overview(0)).unwrap();
    assert!(
        view.jobs.iter().all(|j| j.state == "completed"),
        "{:?}",
        view.jobs
    );
    assert!(!stage.dir.exists());
    access(&runner.store, |s| s.clear_finished()).unwrap();
    assert_eq!(access(&runner.store, |s| s.overview(0)).unwrap().total, 0);
    for name in ["persistente_1.mp4", "persistente_2.mp4", "fonte.mp4"] {
        assert!(dir.0.join(name).exists());
    }
}

#[tokio::test]
async fn normalizes_rotation_sar_and_preserves_longer_narration() {
    let dir = Temp::new();
    let base = dir.0.join("base.mp4");
    generate(&base, "160x90", "24", "0.5", false);
    let rotated = dir.0.join("rotacao.mp4");
    assert!(Command::new(render::find_ffmpeg().unwrap())
        .args(["-v", "error", "-display_rotation:v:0", "90", "-i"])
        .arg(&base)
        .args(["-c", "copy"])
        .arg(&rotated)
        .status()
        .unwrap()
        .success());
    let sar = dir.0.join("sar-audio.mp4");
    assert!(Command::new(render::find_ffmpeg().unwrap())
        .args([
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=s=160x90:r=12:d=0.4",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=330:sample_rate=48000:duration=1.2",
            "-vf",
            "setsar=2",
            "-c:v",
            "libx264",
            "-threads",
            "1",
            "-c:a",
            "aac"
        ])
        .arg(&sar)
        .status()
        .unwrap()
        .success());
    let dest = Destination::authorize(&dir.0).unwrap();
    let mut library = Library::default();
    let mut body = config();
    body["canvas"] = serde_json::json!({"width":360,"height":640});
    body["texts"] = serde_json::json!([]);
    for (path, name, audio) in [
        (&rotated, "rotated-result.mp4", false),
        (&sar, "sar-result.mp4", true),
    ] {
        let id = library.register(path).unwrap().unwrap().id;
        let file = library.get(&id).unwrap();
        let source_meta = probe::analyze(&file, &probe::find_ffprobe().unwrap())
            .await
            .unwrap();
        if audio {
            assert!((source_meta.aspect_ratio - 32. / 9.).abs() < 0.001);
            assert!(source_meta.duration >= 1.2)
        } else {
            assert!(source_meta.rotation == 90);
            assert!((source_meta.aspect_ratio - 9. / 16.).abs() < 0.001)
        }
        let stage = Stage::create(&dest).unwrap();
        render::render(
            file,
            body.clone(),
            Default::default(),
            stage.dir.clone(),
            Arc::new(AtomicBool::new(false)),
            Arc::new(|_, _| {}),
        )
        .await
        .unwrap();
        stage
            .publish(&dest, name, None, &library.protected_paths())
            .unwrap();
        stage.cleanup(&dest).unwrap();
        let mut out = Library::default();
        let id = out.register(&dir.0.join(name)).unwrap().unwrap().id;
        let result = probe::analyze(&out.get(&id).unwrap(), &probe::find_ffprobe().unwrap())
            .await
            .unwrap();
        assert_eq!(result.rotation, 0);
        assert_eq!(result.has_audio, audio);
        assert!((source_meta.duration - result.duration).abs() < 0.1);
        assert!(Command::new(render::find_ffmpeg().unwrap())
            .args(["-v", "error", "-xerror", "-i"])
            .arg(dir.0.join(name))
            .args(["-f", "null", "-"])
            .status()
            .unwrap()
            .success());
    }
}

#[tokio::test]
async fn ffmpeg_failure_is_sanitized_and_does_not_remove_unexpected_files() {
    let dir = Temp::new();
    let source = dir.0.join("private-source-name.mp4");
    generate(&source, "80x80", "24", "0.2", false);
    let mut lib = Library::default();
    let id = lib.register(&source).unwrap().unwrap().id;
    let dest = Destination::authorize(&dir.0).unwrap();
    let stage = Stage::create(&dest).unwrap();
    // Deterministic real FFmpeg output-open failure, without changing global PATH or process mocks.
    fs::create_dir(stage.dir.join("result.mp4")).unwrap();
    fs::write(stage.dir.join("result.mp4/unknown.txt"), b"preserve").unwrap();
    let error = render::render(
        lib.get(&id).unwrap(),
        config(),
        Default::default(),
        stage.dir.clone(),
        Arc::new(AtomicBool::new(false)),
        Arc::new(|_, _| {}),
    )
    .await
    .unwrap_err();
    let message = format!("{error:?}");
    // Windows reports a directory output as EACCES; Unix reports EISDIR.
    // Both must stay classified, without forwarding stderr or the source path.
    assert!(
        matches!(&error, render::RenderError::Failed(text) if text.starts_with("FFmpeg falhou") || text.starts_with("Sem permissão de gravação/leitura"))
    );
    assert!(!message.contains("private-source-name"));
    assert!(source.exists());
    assert!(stage.cleanup(&dest).is_err());
    assert_eq!(
        fs::read(stage.dir.join("result.mp4/unknown.txt")).unwrap(),
        b"preserve"
    );
}

#[test]
fn cancel_all_covers_every_page_is_idempotent_and_survives_reopen() {
    let dir = Temp::new();
    let source = dir.0.join("fonte.mp4");
    fs::write(&source, b"synthetic placeholder").unwrap();
    let mut library = Library::default();
    let id = library.register(&source).unwrap().unwrap().id;
    let file = library.get(&id).unwrap();
    let dest = Destination::authorize(&dir.0).unwrap();
    let db = dir.0.join("queue.sqlite3");
    let mut store = QueueStore::open(&db).unwrap();
    store
        .enqueue(
            &vec![(file, config()); 64],
            &Default::default(),
            &dest,
            "{indice}",
            Policy::Rename,
            &[source.clone()],
        )
        .unwrap();
    for (id, state) in [
        (1, "completed"),
        (2, "publishing"),
        (3, "running"),
        (4, "interrupted"),
        (5, "awaiting_confirmation"),
    ] {
        store.update(id, state, 0., "synthetic").unwrap();
    }
    let runner = Runner::new(Ok(store));
    let token = Arc::new(AtomicBool::new(false));
    *runner.current.lock().unwrap() = Some((3, token.clone()));
    runner.cancel_all(false).unwrap();
    assert!(!token.load(Ordering::Acquire));
    let revision = access(&runner.store, |s| s.job_view(64)).unwrap().revision;
    runner.cancel_all(true).unwrap();
    runner.cancel_all(true).unwrap();
    assert!(token.load(Ordering::Acquire));
    assert_eq!(
        access(&runner.store, |s| s.job_view(64)).unwrap().revision,
        revision
    );
    assert_eq!(
        access(&runner.store, |s| s.job_view(1)).unwrap().state,
        "completed"
    );
    assert_eq!(
        access(&runner.store, |s| s.job_view(2)).unwrap().state,
        "publishing"
    );
    assert_eq!(
        access(&runner.store, |s| s.job_view(64)).unwrap().state,
        "cancelled"
    );
    drop(runner);
    let reopened = QueueStore::open(&db).unwrap();
    assert_eq!(reopened.job_view(64).unwrap().state, "cancelled");
    assert_eq!(reopened.overview(0).unwrap().waiting, 0);
    assert_eq!(fs::read(source).unwrap(), b"synthetic placeholder");
}

#[tokio::test]
async fn cancel_all_stops_active_worker_without_starting_waiting_jobs() {
    let dir = Temp::new();
    let source = dir.0.join("fonte.mp4");
    generate(&source, "320x180", "30", "30", false);
    let mut library = Library::default();
    let id = library.register(&source).unwrap().unwrap().id;
    let file = library.get(&id).unwrap();
    let dest = Destination::authorize(&dir.0).unwrap();
    let db = dir.0.join("queue.sqlite3");
    let mut store = QueueStore::open(&db).unwrap();
    store
        .enqueue(
            &vec![(file, config()); 4],
            &Default::default(),
            &dest,
            "{indice}",
            Policy::Rename,
            &[source.clone()],
        )
        .unwrap();
    let runner = Runner::new(Ok(store));
    runner.start();
    tokio::time::timeout(Duration::from_secs(20), async {
        loop {
            if access(&runner.store, |s| s.overview(0))
                .unwrap()
                .active
                .is_some_and(|j| j.progress > 0.)
            {
                break;
            }
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    })
    .await
    .unwrap();
    runner.cancel_all(false).unwrap();
    assert!(!runner
        .current
        .lock()
        .unwrap()
        .as_ref()
        .unwrap()
        .1
        .load(Ordering::Acquire));
    assert_eq!(access(&runner.store, |s| s.overview(0)).unwrap().waiting, 0);
    runner.cancel_all(true).unwrap();
    idle(&runner).await;
    let view = access(&runner.store, |s| s.overview(0)).unwrap();
    assert_eq!(view.finished, 4);
    assert!(view.jobs.iter().all(|j| j.state == "cancelled"));
    assert!(!dir.0.join("1.mp4").exists());
    assert!(source.exists());
    assert!(!fs::read_dir(&dir.0).unwrap().any(|p| p
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with(".reels-studio-")));
    drop(runner);
    let reopened = QueueStore::open(&db).unwrap();
    assert_eq!(reopened.overview(0).unwrap().interrupted, 0);
}

#[tokio::test]
async fn wrapped_overflow_and_outside_canvas_fail_before_publication() {
    let dir = Temp::new();
    let source = dir.0.join("fonte.mp4");
    generate(&source, "160x90", "12", "0.3", false);
    let mut lib = Library::default();
    let id = lib.register(&source).unwrap().unwrap().id;
    let dest = Destination::authorize(&dir.0).unwrap();
    for outside in [false, true] {
        let mut body = config();
        body["version"] = serde_json::json!(2);
        for t in body["texts"].as_array_mut().unwrap() {
            t["layout"] = serde_json::json!("wrap");
            t["weight"] = serde_json::json!(700);
            t["padding"] = serde_json::json!(12);
            t["leading"] = serde_json::json!(1.2);
            t["text"] = serde_json::json!("TÍTULO AÇÃO E EDIÇÃO MUITO LONGO".repeat(5));
            t["height"] = serde_json::json!(0.02);
            if outside {
                t["x"] = serde_json::json!(0.95);
            }
        }
        let stage = Stage::create(&dest).unwrap();
        let error = render::render(
            lib.get(&id).unwrap(),
            body,
            Default::default(),
            stage.dir.clone(),
            Arc::new(AtomicBool::new(false)),
            Arc::new(|_, _| {}),
        )
        .await
        .unwrap_err();
        let render::RenderError::Failed(message) = error else {
            panic!("must diagnose")
        };
        assert!(message.contains(if outside {
            "fora do canvas"
        } else {
            "excede a caixa"
        }));
        assert!(!stage.dir.join("result.mp4").exists());
        stage.cleanup(&dest).unwrap();
        assert!(source.exists());
    }
}

#[cfg(target_os = "linux")]
#[test]
fn queue_drop_unlocks_even_while_a_fork_child_inherits_the_descriptor() {
    let dir = Temp::new();
    let db = dir.0.join("queue.sqlite3");
    let store = QueueStore::open(&db).unwrap();
    let mut pipe = [0; 2];
    // Deterministic fork->exec window. Child uses only async-signal-safe libc calls.
    assert_eq!(unsafe { libc::pipe(pipe.as_mut_ptr()) }, 0);
    let pid = unsafe { libc::fork() };
    assert!(pid >= 0);
    if pid == 0 {
        unsafe {
            libc::close(pipe[1]);
            let mut byte = 0u8;
            libc::read(pipe[0], &mut byte as *mut u8 as *mut libc::c_void, 1);
            libc::_exit(0);
        }
    }
    unsafe {
        libc::close(pipe[0]);
    }
    drop(store);
    let reopened = QueueStore::open(&db);
    // Release/reap before asserting, including on the unfixed error path.
    unsafe {
        let byte = 1u8;
        libc::write(pipe[1], &byte as *const u8 as *const libc::c_void, 1);
        libc::close(pipe[1]);
        libc::waitpid(pid, std::ptr::null_mut(), 0);
    }
    assert!(
        reopened.is_ok(),
        "Queue owner dropped but inherited descriptor retained lock: {:?}",
        reopened.err()
    );
}
