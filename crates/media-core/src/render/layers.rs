use super::{n, round, s, Geometry};
use crate::typography;
use crate::{artwork, composition};
use image::{
    imageops::{overlay, FilterType},
    GenericImageView, Rgba, RgbaImage,
};
use serde_json::Value;
use std::{collections::HashMap, path::Path};
fn color(v: &Value) -> Rgba<u8> {
    let c = s(v);
    Rgba([
        u8::from_str_radix(&c[1..3], 16).unwrap(),
        u8::from_str_radix(&c[3..5], 16).unwrap(),
        u8::from_str_radix(&c[5..7], 16).unwrap(),
        255,
    ])
}
fn fill(image: &mut RgbaImage, x: i64, y: i64, w: i64, h: i64, c: Rgba<u8>) {
    for py in y.max(0)..(y + h).min(image.height() as i64) {
        for px in x.max(0)..(x + w).min(image.width() as i64) {
            image.put_pixel(px as u32, py as u32, c)
        }
    }
}
fn blend(dst: &mut Rgba<u8>, c: Rgba<u8>) {
    let a = c[3] as f64 / 255.;
    let old = dst[3] as f64 / 255.;
    let alpha = a + old * (1. - a);
    if alpha > 0. {
        for i in 0..3 {
            dst[i] = ((c[i] as f64 * a + dst[i] as f64 * old * (1. - a)) / alpha)
                .round()
                .clamp(0., 255.) as u8;
        }
        dst[3] = (alpha * 255.).round() as u8;
    }
}
pub fn prepare(
    body: &Value,
    geo: &Geometry,
    images: &HashMap<String, Vec<u8>>,
    stage: &Path,
) -> Result<(), String> {
    composition::composition(body)?;
    let w = n(&body["canvas"]["width"]) as u32;
    let h = n(&body["canvas"]["height"]) as u32;
    let mut bg = RgbaImage::from_pixel(w, h, color(&body["background"]));
    let mut fg = RgbaImage::new(w, h);
    let mut above = false;
    for key in composition::layer_order(body) {
        if key == "@video" {
            above = true;
            if !composition::hidden(body, &key) {
                draw_border(&mut fg, body, geo);
            }
            continue;
        }
        if composition::hidden(body, &key) {
            continue;
        }
        let target = if above { &mut fg } else { &mut bg };
        if key == "@top" || key == "@bottom" {
            let name = if key == "@top" { "top" } else { "bottom" };
            let band = &body["bands"][name];
            if band["enabled"] == true {
                let height = round(h as f64 * n(&band["height"]));
                let x = round(w as f64 * band["x"].as_f64().unwrap_or(0.));
                let y = round(
                    h as f64
                        * band["y"].as_f64().unwrap_or(if name == "top" {
                            0.
                        } else {
                            1. - n(&band["height"])
                        }),
                );
                let width = round(w as f64 * band["width"].as_f64().unwrap_or(1.));
                fill(target, x, y, width, height, color(&band["color"]));
            }
        } else if let Some(text) = body["texts"]
            .as_array()
            .unwrap()
            .iter()
            .find(|t| t["id"] == key)
        {
            draw_text(target, text, w, h)?;
        } else if let Some(image) = body["images"]
            .as_array()
            .unwrap()
            .iter()
            .find(|t| t["id"] == key)
        {
            draw_image(target, image, images, w, h)?;
        }
    }
    bg.save(stage.join("background.png"))
        .map_err(|_| "Não foi possível preparar fundo; verifique destino/espaço.")?;
    fg.save(stage.join("foreground.png"))
        .map_err(|_| "Não foi possível preparar camadas; verifique destino/espaço.".into())
}
fn draw_border(fg: &mut RgbaImage, body: &Value, geo: &Geometry) {
    let f = &geo.frame;
    let b = &body["video"]["border"];
    let t = round(
        n(&b["width"])
            .min(f.width as f64 / 2.)
            .min(f.height as f64 / 2.),
    );
    if t > 0 {
        let c = color(&b["color"]);
        for (x, y, width, height) in [
            (f.x, f.y, f.width, t),
            (f.x, f.y + f.height - t, f.width, t),
            (f.x, f.y, t, f.height),
            (f.x + f.width - t, f.y, t, f.height),
        ] {
            fill(fg, x, y, width, height, c)
        }
    }
}
fn draw_text(fg: &mut RgbaImage, text: &Value, w: u32, h: u32) -> Result<(), String> {
    for text in std::iter::once(text) {
        let content = s(&text["text"]);
        if content.is_empty() {
            continue;
        }
        // No fallback/shaping promise: unsupported scripts fail explicitly instead of a misleading export.
        if content.chars().any(|c| {
            let u = c as u32;
            (u > 0x052f && !(0x2000..=0x206f).contains(&u))
                || (0x0300..=0x036f).contains(&u)
                || (c.is_control() && c != '\n')
        }) {
            return Err("Texto exige caracteres/fallback não suportados na exportação. Use texto latino pré-composto (acentos normais) e as fontes locais; confira a prévia.".into());
        }
        let weight = text["weight"].as_u64().unwrap_or(400);
        let font = typography::font(s(&text["font"]), weight);
        let size = n(&text["size"]) as f32;
        let c = color(&text["color"]);
        let x = round(n(&text["x"]) * w as f64);
        let y = round(n(&text["y"]) * h as f64);
        let width = round(n(&text["width"]) * w as f64).max(1);
        let height = round(n(&text["height"]) * h as f64).max(1);
        let wrapped = text["layout"] == "wrap";
        let padding = if wrapped { n(&text["padding"]) } else { 0. };
        let leading = text["leading"].as_f64().unwrap_or(1.2);
        if wrapped && (x + width > w as i64 || y + height > h as i64) {
            return Err(
                "Caixa de texto fora do canvas. Reposicione ou reduza a caixa antes de exportar."
                    .into(),
            );
        }
        let lines = if wrapped {
            let layout = typography::layout(
                content,
                s(&text["font"]),
                weight,
                size as f64,
                width as f64,
                height as f64,
                padding,
                leading,
            )?;
            if layout.overflow {
                return Err("Texto excede a caixa: aumente a altura/largura ou reduza o tamanho antes de exportar.".into());
            }
            layout.lines
        } else {
            content.split('\n').map(str::to_string).collect()
        };
        for (index, line) in lines.iter().enumerate() {
            if line
                .chars()
                .any(|c| !c.is_whitespace() && font.lookup_glyph_index(c) == 0)
            {
                return Err(
                    "A fonte não contém algum caractere; ajuste o texto antes de exportar.".into(),
                );
            }
            let mut advance = 0f32;
            let mut previous = None;
            for ch in line.chars() {
                if !wrapped {
                    if let Some(p) = previous {
                        advance += font.horizontal_kern(p, ch, size).unwrap_or(0.)
                    }
                }
                advance += if wrapped {
                    typography::advance(s(&text["font"]), weight, ch, size as f64).unwrap() as f32
                } else {
                    font.metrics(ch, size).advance_width
                };
                previous = Some(ch);
            }
            let align = match s(&text["align"]) {
                "center" => 0.5,
                "right" => 1.,
                _ => 0.,
            };
            let mut cursor =
                x as f32 + padding as f32 + (width as f32 - 2. * padding as f32 - advance) * align;
            let baseline = y as f64 + padding + size as f64 + index as f64 * size as f64 * leading;
            previous = None;
            for ch in line.chars() {
                if !wrapped {
                    if let Some(p) = previous {
                        cursor += font.horizontal_kern(p, ch, size).unwrap_or(0.)
                    }
                }
                let (m, bitmap) = font.rasterize(ch, size);
                let left = round(cursor as f64) + m.xmin as i64;
                let top = round(baseline - m.height as f64 - m.ymin as f64);
                for by in 0..m.height {
                    for bx in 0..m.width {
                        let px = left + bx as i64;
                        let py = top + by as i64;
                        if px >= x
                            && py >= y
                            && px < x + width
                            && py < y + height
                            && px >= 0
                            && py >= 0
                            && px < w as i64
                            && py < h as i64
                        {
                            let mut ink = c;
                            ink[3] = bitmap[by * m.width + bx];
                            blend(fg.get_pixel_mut(px as u32, py as u32), ink);
                        }
                    }
                }
                cursor += if wrapped {
                    typography::advance(s(&text["font"]), weight, ch, size as f64).unwrap() as f32
                } else {
                    m.advance_width
                };
                previous = Some(ch);
            }
        }
    }
    Ok(())
}
fn draw_image(
    fg: &mut RgbaImage,
    layer: &Value,
    images: &HashMap<String, Vec<u8>>,
    w: u32,
    h: u32,
) -> Result<(), String> {
    for layer in std::iter::once(layer) {
        let bytes = images
            .get(s(&layer["assetId"]))
            .ok_or("Imagem do lote ausente; autorize o recurso novamente.")?;
        artwork::inspect(bytes)?;
        let image =
            image::load_from_memory(bytes).map_err(|_| "Imagem não pôde ser decodificada.")?;
        let (iw, ih) = image.dimensions();
        let width = round(w as f64 * n(&layer["width"])).max(1) as u32;
        let height = round(width as f64 * ih as f64 / iw as f64).max(1) as u32;
        if width as u64 * height as u64 > 16_777_216 {
            return Err("Imagem escalada muito grande; reduza sua largura.".into());
        }
        let mut scaled = image
            .resize_exact(width, height, FilterType::Triangle)
            .into_rgba8();
        for pixel in scaled.pixels_mut() {
            pixel[3] = (pixel[3] as f64 * n(&layer["opacity"])).round() as u8;
        }
        overlay(
            fg,
            &scaled,
            round(n(&layer["x"]) * w as f64),
            round(n(&layer["y"]) * h as f64),
        );
    }
    Ok(())
}
