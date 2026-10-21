//! Strict versioned data validation at the persistence boundary; never executable filters/paths.
use serde_json::Value;
use std::collections::HashSet;
type Check = Result<(), String>;
fn fail() -> String {
    "Configuração inválida ou incompatível. Os dados anteriores foram preservados.".into()
}
fn keys(v: &Value, allowed: &[&str]) -> Check {
    let o = v.as_object().ok_or_else(fail)?;
    if o.len() != allowed.len() || o.keys().any(|k| !allowed.contains(&k.as_str())) {
        return Err(fail());
    }
    Ok(())
}
fn number(v: &Value, min: f64, max: f64) -> Check {
    match v.as_f64() {
        Some(n) if n.is_finite() && n >= min && n <= max => Ok(()),
        _ => Err(fail()),
    }
}
fn color(v: &Value) -> Check {
    let s = v.as_str().ok_or_else(fail)?;
    if s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|b| b.is_ascii_hexdigit()) {
        Ok(())
    } else {
        Err(fail())
    }
}
fn choice(v: &Value, options: &[&str]) -> Check {
    if options.contains(&v.as_str().ok_or_else(fail)?) {
        Ok(())
    } else {
        Err(fail())
    }
}
fn layer(v: &Value) -> Check {
    let s = v.as_str().ok_or_else(fail)?;
    if !s.is_empty()
        && s.len() <= 64
        && s.as_bytes()[0].is_ascii_lowercase()
        && s.bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    {
        Ok(())
    } else {
        Err(fail())
    }
}
fn position(v: &Value) -> Check {
    number(&v["x"], 0., 1.)?;
    number(&v["y"], 0., 1.)?;
    number(&v["width"], 0.01, 1.)?;
    number(&v["height"], 0.01, 1.)
}
pub fn composition(v: &Value) -> Check {
    if v["version"] != 1 && v["version"] != 2 && v["version"] != 3 && v["version"] != 4 {
        return Err("Versão de composição não suportada. Atualize o aplicativo; nenhum dado foi substituído.".into());
    }
    let mut fields = vec![
        "version",
        "canvas",
        "background",
        "video",
        "bands",
        "texts",
        "images",
    ];
    if v["version"] == 3 || v["version"] == 4 {
        fields.push("layers");
    }
    keys(v, &fields)?;
    let canvas = &v["canvas"];
    keys(canvas, &["width", "height"])?;
    for field in ["width", "height"] {
        number(&canvas[field], 256., 4096.)?;
        let n = canvas[field].as_f64().unwrap();
        if n.fract() != 0. || n % 2. != 0. {
            return Err(fail());
        }
    }
    color(&v["background"])?;
    let video = &v["video"];
    let mut video_fields = vec![
        "frame", "fit", "zoom", "alignX", "alignY", "offsetX", "offsetY", "border",
    ];
    if v["version"] == 3 || v["version"] == 4 {
        video_fields.push("mode");
        choice(&video["mode"], &["contain", "cover", "custom"])?;
    }
    keys(video, &video_fields)?;
    keys(&video["frame"], &["x", "y", "width", "height"])?;
    if v["version"] == 4 {
        number(&video["frame"]["x"], -4., 4.)?;
        number(&video["frame"]["y"], -4., 4.)?;
        number(&video["frame"]["width"], 0.01, 4.)?;
        number(&video["frame"]["height"], 0.01, 4.)?;
    } else {
        position(&video["frame"])?;
    }
    choice(&video["fit"], &["contain", "cover"])?;
    number(&video["zoom"], 0.25, 4.)?;
    for field in ["alignX", "alignY"] {
        number(&video[field], 0., 1.)?;
    }
    for field in ["offsetX", "offsetY"] {
        number(&video[field], -0.5, 0.5)?;
    }
    keys(&video["border"], &["width", "color"])?;
    number(&video["border"]["width"], 0., 40.)?;
    color(&video["border"]["color"])?;
    keys(&v["bands"], &["top", "bottom"])?;
    for name in ["top", "bottom"] {
        let b = &v["bands"][name];
        if v["version"] == 3 || v["version"] == 4 {
            keys(b, &["enabled", "height", "color", "x", "y", "width"])?;
            number(&b["x"], 0., 1.)?;
            number(&b["y"], 0., 1.)?;
            number(&b["width"], 0.01, 1.)?;
        } else {
            keys(b, &["enabled", "height", "color"])?;
        }
        if !b["enabled"].is_boolean() {
            return Err(fail());
        }
        number(&b["height"], 0., 0.4)?;
        color(&b["color"])?;
    }
    let texts = v["texts"].as_array().ok_or_else(fail)?;
    let images = v["images"].as_array().ok_or_else(fail)?;
    if texts.len() > 8 || images.len() > 8 {
        return Err(fail());
    }
    let mut ids = HashSet::new();
    for t in texts {
        let mut fields = vec![
            "x", "y", "width", "height", "id", "text", "font", "size", "color", "align",
        ];
        if v["version"] != 1 {
            fields.extend(["layout", "weight", "padding", "leading"]);
        }
        keys(t, &fields)?;
        if v["version"] != 1 {
            choice(&t["layout"], &["legacy", "wrap"])?;
            if t["weight"] != 400 && t["weight"] != 700 {
                return Err(fail());
            }
            number(&t["padding"], 0., 80.)?;
            number(&t["leading"], 1., 2.)?;
        }
        position(t)?;
        layer(&t["id"])?;
        if !ids.insert(t["id"].as_str().unwrap()) {
            return Err(fail());
        }
        let text = t["text"].as_str().ok_or_else(fail)?;
        if text.encode_utf16().count() > 1200
            || text.split('\n').count() > 8
            || text
                .chars()
                .any(|c| (c < ' ' && c != '\n') || c == '\u{7f}')
        {
            return Err(fail());
        }
        if v["version"] == 4 {
            if !crate::typography::font_keys().contains(&t["font"].as_str().ok_or_else(fail)?) {
                return Err(fail());
            }
        } else {
            choice(
                &t["font"],
                if v["version"] == 1 {
                    &["sans", "serif"]
                } else {
                    &["sans", "serif", "mono"]
                },
            )?;
        }
        number(&t["size"], 16., 200.)?;
        color(&t["color"])?;
        choice(&t["align"], &["left", "center", "right"])?;
    }
    for i in images {
        keys(i, &["id", "assetId", "x", "y", "width", "opacity"])?;
        layer(&i["id"])?;
        if !ids.insert(i["id"].as_str().unwrap()) {
            return Err(fail());
        }
        let a = i["assetId"]
            .as_str()
            .ok_or_else(fail)?
            .strip_prefix("art-")
            .ok_or_else(fail)?;
        if a.is_empty() || a.len() > 20 || !a.bytes().all(|b| b.is_ascii_digit()) {
            return Err(fail());
        }
        number(&i["x"], 0., 1.)?;
        number(&i["y"], 0., 1.)?;
        number(&i["width"], 0.02, 1.)?;
        number(&i["opacity"], 0., 1.)?;
    }
    if v["version"] == 3 || v["version"] == 4 {
        let state = &v["layers"];
        keys(state, &["order", "locked", "hidden"])?;
        let mut expected = vec![
            "@top".to_string(),
            "@bottom".to_string(),
            "@video".to_string(),
        ];
        expected.extend(texts.iter().chain(images).map(|layer| s_id(layer)));
        for name in ["order", "locked", "hidden"] {
            let list = state[name].as_array().ok_or_else(fail)?;
            let mut seen = HashSet::new();
            for key in list {
                let key = key.as_str().ok_or_else(fail)?;
                if !expected.iter().any(|e| e == key) || !seen.insert(key) {
                    return Err(fail());
                }
            }
            if name == "order" && list.len() != expected.len() {
                return Err(fail());
            }
        }
        if video["mode"] != "custom" {
            let f = &video["frame"];
            if f["x"].as_f64().unwrap() < 0.
                || f["y"].as_f64().unwrap() < 0.
                || video["mode"] != video["fit"]
                || video["zoom"].as_f64() != Some(1.)
                || video["offsetX"].as_f64() != Some(0.)
                || video["offsetY"].as_f64() != Some(0.)
                || f["x"].as_f64().unwrap() + f["width"].as_f64().unwrap() > 1.000000001
                || f["y"].as_f64().unwrap() + f["height"].as_f64().unwrap() > 1.000000001
            {
                return Err(fail());
            }
        }
    }
    Ok(())
}
fn s_id(v: &Value) -> String {
    v["id"].as_str().unwrap().to_string()
}
pub fn layer_order(v: &Value) -> Vec<String> {
    if let Some(order) = v["layers"]["order"].as_array() {
        return order
            .iter()
            .map(|k| k.as_str().unwrap().to_string())
            .collect();
    }
    let mut order = vec!["@top".into(), "@bottom".into(), "@video".into()];
    order.extend(
        v["texts"]
            .as_array()
            .unwrap()
            .iter()
            .chain(v["images"].as_array().unwrap())
            .map(s_id),
    );
    order
}
pub fn hidden(v: &Value, key: &str) -> bool {
    v["layers"]["hidden"]
        .as_array()
        .is_some_and(|keys| keys.iter().any(|k| k == key))
}
pub fn document(v: &Value, session: bool) -> Result<HashSet<String>, String> {
    let mut refs = HashSet::new();
    let mut check = |c: &Value| -> Check {
        composition(c)?;
        for i in c["images"].as_array().unwrap() {
            refs.insert(i["assetId"].as_str().unwrap().to_string());
        }
        Ok(())
    };
    if session {
        keys(v, &["version", "draft", "applied", "selected", "activeId"])?;
        if v["version"] != 1 {
            return Err("Versão de sessão incompatível; dados preservados.".into());
        }
        check(&v["draft"])?;
        let applied = v["applied"].as_object().ok_or_else(fail)?;
        for (id, c) in applied {
            video_id(id)?;
            check(c)?;
        }
        for id in v["selected"].as_array().ok_or_else(fail)? {
            video_id(id.as_str().ok_or_else(fail)?)?;
        }
        if !v["activeId"].is_null() {
            video_id(v["activeId"].as_str().ok_or_else(fail)?)?;
        }
    } else {
        check(v)?;
    }
    Ok(refs)
}
fn video_id(s: &str) -> Check {
    if !s.is_empty() && s.len() <= 20 && s.bytes().all(|b| b.is_ascii_digit()) {
        Ok(())
    } else {
        Err(fail())
    }
}
pub fn remap_images(
    v: &mut Value,
    mapping: &std::collections::HashMap<String, String>,
    session: bool,
) {
    fn remap(c: &mut Value, mapping: &std::collections::HashMap<String, String>) {
        for image in c["images"].as_array_mut().unwrap() {
            image["assetId"] = Value::String(mapping[image["assetId"].as_str().unwrap()].clone());
        }
    }
    if session {
        remap(&mut v["draft"], mapping);
        for c in v["applied"].as_object_mut().unwrap().values_mut() {
            remap(c, mapping);
        }
    } else {
        remap(v, mapping);
    }
}
