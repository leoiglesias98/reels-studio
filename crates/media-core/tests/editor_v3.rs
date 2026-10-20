use reels_media_core::{composition, render, storage::Store};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    fs,
    sync::atomic::{AtomicU64, Ordering},
};
static NEXT: AtomicU64 = AtomicU64::new(0);
fn legacy() -> Value {
    let mut c: Value =
        serde_json::from_str(include_str!("../../../tests/fixtures/composition-v1.json")).unwrap();
    c["images"] = json!([]);
    c
}
fn current() -> Value {
    let mut c = legacy();
    c["version"] = json!(3);
    c["video"]["mode"] = json!("contain");
    for text in c["texts"].as_array_mut().unwrap() {
        text["layout"] = json!("legacy");
        text["weight"] = json!(400);
        text["padding"] = json!(0);
        text["leading"] = json!(1.2);
    }
    for (name, y) in [("top", 0.), ("bottom", 0.84)] {
        c["bands"][name]["x"] = json!(0);
        c["bands"][name]["y"] = json!(y);
        c["bands"][name]["width"] = json!(1);
    }
    let mut order = vec![json!("@top"), json!("@bottom"), json!("@video")];
    order.extend(
        c["texts"]
            .as_array()
            .unwrap()
            .iter()
            .map(|t| t["id"].clone()),
    );
    c["layers"] = json!({"order":order,"locked":[],"hidden":[]});
    c
}
#[test]
fn v3_validates_closed_layers_modes_and_band_positions() {
    let c = current();
    composition::composition(&c).unwrap();
    for mutate in 0..6 {
        let mut bad = c.clone();
        match mutate {
            0 => bad["layers"]["order"] = json!(["@video"]),
            1 => bad["layers"]["hidden"] = json!(["../../private"]),
            2 => bad["layers"]["locked"] = json!(["@video", "@video"]),
            3 => bad["video"]["zoom"] = json!(2),
            4 => bad["bands"]["top"]["x"] = json!(-1),
            _ => bad["video"]["mode"] = json!("shell"),
        };
        assert!(composition::composition(&bad).is_err());
    }
}
#[test]
fn contain_cover_custom_preserve_aspect_and_hide_video_explicitly() {
    for aspect in [16. / 9., 9. / 16., 1., 2.35, 0.25, 4.] {
        let c = current();
        let contain = render::geometry(&c, aspect).unwrap();
        assert_eq!(contain.visible.width, contain.rect.width);
        assert_eq!(contain.visible.height, contain.rect.height);
        assert!((contain.rect.width as f64 / contain.rect.height as f64 - aspect).abs() < 0.02);
        let mut cover = c.clone();
        cover["video"]["mode"] = json!("cover");
        cover["video"]["fit"] = json!("cover");
        let g = render::geometry(&cover, aspect).unwrap();
        assert_eq!(g.visible.width, g.frame.width);
        assert_eq!(g.visible.height, g.frame.height);
        let mut free = c.clone();
        free["video"]["mode"] = json!("custom");
        free["video"]["frame"] = json!({"x":0.12,"y":0.18,"width":0.65,"height":0.42});
        assert!(render::geometry(&free, aspect).is_ok());
        free["layers"]["hidden"] = json!(["@video"]);
        assert_eq!(render::geometry(&free, aspect).unwrap().visible.width, 0);
    }
}
#[test]
fn sqlite_reopens_v1_v2_v3_and_session_without_rewriting_or_losing_state() {
    let dir = std::env::temp_dir().join(format!(
        "reels-v3-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    fs::create_dir_all(&dir).unwrap();
    let path = dir.join("isolated.sqlite3");
    let old = legacy();
    let mut modern = current();
    modern["version"] = json!(2);
    modern.as_object_mut().unwrap().remove("layers");
    modern["video"].as_object_mut().unwrap().remove("mode");
    for edge in ["top", "bottom"] {
        for key in ["x", "y", "width"] {
            modern["bands"][edge].as_object_mut().unwrap().remove(key);
        }
    }
    let mut latest = current();
    latest["video"]["mode"] = json!("custom");
    latest["video"]["frame"]["x"] = json!(0.01);
    latest["layers"]["locked"] = json!(["@video"]);
    latest["layers"]["hidden"] = json!(["@top"]);
    latest["layers"]["order"].as_array_mut().unwrap().swap(2, 3);
    let session =
        json!({"version":1,"draft":latest,"applied":{"1":latest},"selected":["1"],"activeId":"1"});
    let mut store = Store::open(&path).unwrap();
    let ids: Vec<_> = [&old, &modern, &latest]
        .iter()
        .enumerate()
        .map(|(i, c)| {
            store
                .save(
                    None,
                    None,
                    &format!("Modelo {}", i),
                    (*c).clone(),
                    HashMap::new(),
                    &[],
                )
                .unwrap()
                .id
        })
        .collect();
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
    let reopened = Store::open(&path).unwrap();
    for (id, expected) in ids.iter().zip([old, modern, latest]) {
        assert_eq!(reopened.load(*id).unwrap().body, expected);
    }
    assert_eq!(reopened.load(0).unwrap().body, session);
    drop(reopened);
    fs::remove_dir_all(dir).unwrap();
}
