import { glyphAdvance } from "./typography";
import { FONT_FAMILIES } from "./model";
import type { Scene } from "./scene";
/** Same pixel scene is used for moving video, still-frame tests and future render equivalence. */
export function paintScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  source: CanvasImageSource | null,
  images: Record<string, CanvasImageSource>,
) {
  const { width, height } = scene.canvas;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = scene.background;
  ctx.fillRect(0, 0, width, height);
  for (const key of scene.order) {
    if (scene.hidden.includes(key)) continue;
    if (key === "@video") {
      const { frame, rect, border } = scene.video;
      if (source) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(frame.x, frame.y, frame.width, frame.height);
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(source, rect.x, rect.y, rect.width, rect.height);
        ctx.restore();
      }
      if (border.width > 0) {
        const t = Math.min(border.width, frame.width / 2, frame.height / 2);
        ctx.fillStyle = border.color;
        ctx.fillRect(frame.x, frame.y, frame.width, t);
        ctx.fillRect(frame.x, frame.y + frame.height - t, frame.width, t);
        ctx.fillRect(frame.x, frame.y, t, frame.height);
        ctx.fillRect(frame.x + frame.width - t, frame.y, t, frame.height);
      }
    } else {
      for (const band of scene.bands.filter((b) => b.id === key)) {
        ctx.fillStyle = band.color;
        ctx.fillRect(band.x, band.y, band.width, band.height);
      }
      for (const text of scene.texts.filter((t) => t.id === key)) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(text.x, text.y, text.width, text.height);
        ctx.clip();
        ctx.fillStyle = text.color;
        ctx.font = `${text.weight ?? 400} ${text.size}px "${FONT_FAMILIES[text.font]}"`;
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = text.align;
        const x =
          text.x +
          (text.align === "center"
            ? text.width / 2
            : text.align === "right"
              ? text.width
              : 0);
        if (text.layout === "wrap") {
          ctx.fontKerning = "none";
          ctx.textAlign = "left";
          text.lines.forEach((line, index) => {
            const inner = text.width - 2 * text.padding;
            const alignment =
              text.align === "center" ? 0.5 : text.align === "right" ? 1 : 0;
            let cursor =
              text.x + text.padding + (inner - text.widths[index]) * alignment;
            const baseline =
              text.y + text.padding + text.size + index * text.lineHeight;
            for (const ch of line) {
              ctx.fillText(ch, cursor, baseline);
              cursor +=
                glyphAdvance(text.font, text.weight ?? 400, ch, text.size) ??
                text.size;
            }
          });
        } else
          text.lines.forEach((line, index) =>
            ctx.fillText(line, x, text.y + text.size + index * text.lineHeight),
          );
        ctx.restore();
      }
      for (const image of scene.images.filter((i) => i.id === key)) {
        const source = images[image.assetId];
        if (!source) continue;
        ctx.save();
        ctx.globalAlpha = image.opacity;
        ctx.drawImage(source, image.x, image.y, image.width, image.height);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
