//! Writes the deterministic advance table to stdout; contains no media or user input.
use reels_media_core::typography::font;
fn main() {
    let mut table = serde_json::Map::new();
    for key in reels_media_core::typography::font_keys() {
        for weight in [400, 700] {
            let font = font(key, weight);
            let mut advances = serde_json::Map::new();
            for code in (32..=0x052f).chain(0x2000..=0x206f) {
                let ch = char::from_u32(code).unwrap();
                if !(0x0300..=0x036f).contains(&code)
                    && !ch.is_control()
                    && font.lookup_glyph_index(ch) != 0
                {
                    advances.insert(
                        code.to_string(),
                        serde_json::json!(font.metrics(ch, 1024.).advance_width),
                    );
                }
            }
            table.insert(format!("{key}-{weight}"), advances.into());
        }
    }
    println!("{}", serde_json::Value::Object(table));
}
