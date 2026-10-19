//! Offline text contract. Advance tables are generated from these exact immutable TTFs.
use fontdue::{Font, FontSettings};
use serde_json::Value;
use std::{collections::HashMap, sync::OnceLock};
pub fn font(key: &str, weight: u64) -> &'static Font {
    static FONTS: OnceLock<HashMap<(&str, u64), Font>> = OnceLock::new();
    let fonts = FONTS.get_or_init(|| {
        let sources: [(&str, u64, &[u8]); 6] = [
            (
                "sans",
                400,
                include_bytes!("../../../public/fonts/LiberationSans-Regular.ttf"),
            ),
            (
                "sans",
                700,
                include_bytes!("../../../public/fonts/LiberationSans-Bold.ttf"),
            ),
            (
                "serif",
                400,
                include_bytes!("../../../public/fonts/LiberationSerif-Regular.ttf"),
            ),
            (
                "serif",
                700,
                include_bytes!("../../../public/fonts/LiberationSerif-Bold.ttf"),
            ),
            (
                "mono",
                400,
                include_bytes!("../../../public/fonts/LiberationMono-Regular.ttf"),
            ),
            (
                "mono",
                700,
                include_bytes!("../../../public/fonts/LiberationMono-Bold.ttf"),
            ),
        ];
        sources
            .into_iter()
            .map(|(key, weight, bytes)| {
                (
                    (key, weight),
                    Font::from_bytes(bytes, FontSettings::default()).expect("embedded font"),
                )
            })
            .collect()
    });
    // Callers validate the closed font/weight enums before resolving.
    fonts
        .iter()
        .find(|((family, w), _)| *family == key && *w == weight)
        .expect("validated font key")
        .1
}
pub fn advance(key: &str, weight: u64, ch: char, size: f64) -> Option<f64> {
    static TABLE: OnceLock<Value> = OnceLock::new();
    let table = TABLE.get_or_init(|| {
        serde_json::from_str(include_str!("../../../src/editor/font-metrics.json"))
            .expect("embedded metrics")
    });
    table[format!("{key}-{weight}")][(ch as u32).to_string()]
        .as_f64()
        .map(|v| v * size / 1024.)
}
#[derive(Debug)]
pub struct Layout {
    pub lines: Vec<String>,
    pub widths: Vec<f64>,
    pub overflow: bool,
}
pub fn layout(
    text: &str,
    key: &str,
    weight: u64,
    size: f64,
    width: f64,
    height: f64,
    padding: f64,
    leading: f64,
) -> Result<Layout, String> {
    let inner = (width - 2. * padding).max(0.);
    let mut lines = Vec::new();
    // Deterministic greedy wrapping: prefer last space, split long words by code point.
    for paragraph in text.split('\n') {
        let mut line = String::new();
        for ch in paragraph.chars() {
            let _ = advance(key, weight, ch, size).ok_or("Caractere não disponível na fonte local; use acentos pré-compostos, sem emoji ou scripts complexos.")?;
            line.push(ch);
            if measure(&line, key, weight, size)? > inner && line.chars().count() > 1 {
                if let Some(index) = line[..line.len() - ch.len_utf8()]
                    .rfind(' ')
                    .filter(|i| *i > 0)
                {
                    lines.push(line[..index].trim_end_matches(' ').to_string());
                    line = line[index + 1..].to_string();
                } else {
                    line.pop();
                    lines.push(line);
                    line = ch.to_string();
                }
            }
        }
        lines.push(line);
    }
    let widths = lines
        .iter()
        .map(|s| measure(s, key, weight, size))
        .collect::<Result<Vec<_>, _>>()?;
    let needed = if text.is_empty() {
        0.
    } else {
        (lines.len() - 1) as f64 * size * leading + size * 1.25
    };
    let overflow = needed > (height - 2. * padding).max(0.) || widths.iter().any(|w| *w > inner);
    Ok(Layout {
        lines,
        widths,
        overflow,
    })
}
fn measure(text: &str, key: &str, weight: u64, size: f64) -> Result<f64, String> {
    text.chars().try_fold(0., |sum, ch| {
        advance(key, weight, ch, size)
            .map(|v| sum + v)
            .ok_or("Caractere indisponível.".into())
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tables_match_embedded_fonts_and_wrapping_preserves_content() {
        for key in ["sans", "serif", "mono"] {
            for weight in [400, 700] {
                let font = font(key, weight);
                for ch in "AÇÃO E EDIÇÃO Título útil".chars() {
                    assert_eq!(
                        advance(key, weight, ch, 1024.).unwrap(),
                        font.metrics(ch, 1024.).advance_width as f64
                    );
                }
                let text = "AÇÃO E EDIÇÃO\nTítulo longo para vídeos com informações úteis abcdefghijklmnopqrstuvwxyz";
                let result = layout(text, key, weight, 24., 240., 400., 8., 1.2).unwrap();
                assert!(!result.overflow);
                assert!(result.lines.len() > 3);
                assert!(result.widths.iter().all(|w| *w <= 224.));
                assert_eq!(
                    result.lines.join("").replace(' ', ""),
                    text.replace([' ', '\n'], "")
                );
            }
        }
    }
    #[test]
    fn overflow_and_unsupported_are_explicit_not_silent_truncation() {
        assert!(
            layout("AÇÃO MUITO LONGA", "sans", 700, 100., 120., 20., 8., 1.2)
                .unwrap()
                .overflow
        );
        assert!(layout("a\u{0303} 🚀", "serif", 400, 24., 240., 400., 8., 1.2).is_err());
    }
}
