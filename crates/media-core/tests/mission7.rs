use reels_media_core::{
    composition,
    queue::{Policy, QueueStore},
    render::output::Destination,
    storage::Store,
    typography, Library,
};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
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
            "reels-m7-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir(&p).unwrap();
        Self(p.canonicalize().unwrap())
    }
}
impl Drop for Temp {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
fn config() -> Value {
    serde_json::from_str(include_str!("../../../tests/fixtures/composition-v4.json")).unwrap()
}
#[test]
fn v4_accepts_off_canvas_and_all_fonts_but_rejects_unsafe_values() {
    let c = config();
    composition::composition(&c).unwrap();
    assert_eq!(typography::font_keys().len(), 25);
    for key in typography::font_keys() {
        let mut v = c.clone();
        v["texts"][0]["font"] = json!(key);
        composition::composition(&v).unwrap();
    }
    for (field, value) in [("x", -4.01), ("y", 4.01), ("width", 4.01), ("height", 0.)] {
        let mut v = c.clone();
        v["video"]["frame"][field] = json!(value);
        assert!(composition::composition(&v).is_err());
    }
    let mut bad = c.clone();
    bad["version"] = json!(3);
    assert!(composition::composition(&bad).is_err());
    bad = c.clone();
    bad["texts"][0]["font"] = json!("../../font.ttf");
    assert!(composition::composition(&bad).is_err());
    bad = c.clone();
    bad["video"]["mode"] = json!("contain");
    assert!(composition::composition(&bad).is_err());
}
#[test]
fn v4_presets_and_session_reopen_without_sql_migration_or_losing_v1() {
    let dir = Temp::new();
    let path = dir.0.join("studio.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let mut old: Value =
        serde_json::from_str(include_str!("../../../tests/fixtures/composition-v1.json")).unwrap();
    old["images"] = json!([]);
    let a = store
        .save(None, None, "Legado", old.clone(), HashMap::new(), &[])
        .unwrap();
    let c = config();
    let b = store
        .save(None, None, "Studio 2.0", c.clone(), HashMap::new(), &[])
        .unwrap();
    let session = json!({"version":1,"draft":c,"applied":{"1":c},"selected":["1"],"activeId":"1"});
    store
        .save(
            Some(0),
            None,
            "Sessão",
            session.clone(),
            HashMap::new(),
            &[],
        )
        .unwrap();
    drop(store);
    let store = Store::open(&path).unwrap();
    assert_eq!(store.load(a.id).unwrap().body, old);
    assert_eq!(store.load(b.id).unwrap().body, c);
    assert_eq!(store.load(0).unwrap().body, session);
}
#[test]
fn numbered_chunks_filters_and_counts_cover_the_whole_persistent_queue() {
    let dir = Temp::new();
    let source = dir.0.join("ação.mp4");
    assert!(
        Command::new(reels_media_core::render::find_ffmpeg().unwrap())
            .args([
                "-v",
                "error",
                "-f",
                "lavfi",
                "-i",
                "color=s=64x64:d=0.1",
                "-c:v",
                "libx264",
                "-threads",
                "1"
            ])
            .arg(&source)
            .status()
            .unwrap()
            .success()
    );
    let mut lib = Library::default();
    let entry = lib.register(&source).unwrap().unwrap();
    let file = lib.get(&entry.id).unwrap();
    let destination = Destination::authorize(&dir.0).unwrap();
    let path = dir.0.join("queue.sqlite3");
    let mut store = QueueStore::open(&path).unwrap();
    let jobs = vec![(file.clone(), config()); 64];
    store
        .enqueue_numbered(
            &jobs,
            &HashMap::new(),
            &destination,
            "{ordem} - {nome}",
            Policy::Rename,
            &[source.clone()],
            Some(1),
        )
        .unwrap();
    store
        .enqueue_numbered(
            &[(file.clone(), config())],
            &HashMap::new(),
            &destination,
            "{ordem} - {nome}",
            Policy::Rename,
            &[source.clone()],
            Some(65),
        )
        .unwrap();
    assert_eq!(store.job_view(1).unwrap().output_name, "001 - ação.mp4");
    assert_eq!(store.job_view(65).unwrap().output_name, "065 - ação.mp4");
    for (id, state) in [
        (1, "completed"),
        (2, "failed"),
        (3, "cancelled"),
        (4, "interrupted"),
        (5, "skipped"),
        (6, "running"),
        (7, "publishing"),
        (8, "awaiting_confirmation"),
    ] {
        store.update(id, state, 0., "Estado sintético").unwrap();
    }
    let view = store.overview(0).unwrap();
    assert_eq!(
        view.counts,
        HashMap::from([
            ("processing".into(), 2),
            ("waiting".into(), 58),
            ("completed".into(), 1),
            ("errors".into(), 2),
            ("cancelled".into(), 2)
        ])
    );
    let page = store.overview_filtered(50, Some("waiting")).unwrap();
    assert_eq!(page.filtered_total, 58);
    assert_eq!(page.jobs.len(), 8);
    assert_eq!(page.total, 65);
    let errors = store.overview_filtered(0, Some("errors")).unwrap();
    assert_eq!(
        errors.jobs.iter().map(|j| j.id).collect::<Vec<_>>(),
        vec![2, 4]
    );
    assert!(store
        .overview_filtered(0, Some("'; DROP TABLE jobs;"))
        .is_err());
    assert!(store
        .enqueue_numbered(
            &jobs,
            &HashMap::new(),
            &destination,
            "{ordem4}_base",
            Policy::Rename,
            &[],
            Some(1_000_000_000)
        )
        .is_err());
    assert_eq!(store.overview(0).unwrap().total, 65);
    drop(store);
    let reopened = QueueStore::open(&path).unwrap();
    assert_eq!(reopened.job_view(65).unwrap().output_name, "065 - ação.mp4");
    assert!(source.exists());
}
