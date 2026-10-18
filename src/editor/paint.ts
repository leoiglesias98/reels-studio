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
  for (const band of scene.bands) {
    ctx.fillStyle = band.color;
    ctx.fillRect(band.x, band.y, band.width, band.height);
  }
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
  for (const text of scene.texts) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(text.x, text.y, text.width, text.height);
    ctx.clip();
    ctx.fillStyle = text.color;
    ctx.font = `${text.size}px "${FONT_FAMILIES[text.font]}"`;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = text.align;
    const x =
      text.x +
      (text.align === "center"
        ? text.width / 2
        : text.align === "right"
          ? text.width
          : 0);
    text.lines.forEach((line, index) =>
      ctx.fillText(line, x, text.y + text.size + index * text.lineHeight),
    );
    ctx.restore();
  }
  for (const image of scene.images) {
    const source = images[image.assetId];
    if (!source) continue;
    ctx.save();
    ctx.globalAlpha = image.opacity;
    ctx.drawImage(source, image.x, image.y, image.width, image.height);
    ctx.restore();
  }
  ctx.restore();
}
