import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defaultComposition, FONT_FILES } from "../../src/editor/model";
import { buildScene } from "../../src/editor/scene";
import type { Scene } from "../../src/editor/scene";
import { syntheticFiles } from "./editor-fixtures";
let files: ReturnType<typeof syntheticFiles>;
test.beforeAll(() => {
  files = syntheticFiles();
});
test.afterAll(() => files.cleanup());
/** Test-only reference interpreter. Production does NOT execute an export or a filter graph. */
function ffmpegReference(scene: Scene, source: string, name: string) {
  const filters: string[] = [];
  let last = "bg";
  let bg = "[0:v]format=rgba";
  for (const band of scene.bands)
    bg += `,drawbox=x=${band.x}:y=${band.y}:w=${band.width}:h=${band.height}:color=${band.color}:t=fill`;
  filters.push(`${bg}[bg]`);
  const { rect, visible, frame, border } = scene.video;
  if (visible.width > 0 && visible.height > 0) {
    filters.push(
      `[1:v]format=rgba,scale=${rect.width}:${rect.height}:flags=bilinear,crop=${visible.width}:${visible.height}:${visible.x - rect.x}:${visible.y - rect.y}[clip]`,
    );
    filters.push(
      `[bg][clip]overlay=${visible.x}:${visible.y}:format=rgb:shortest=1[v]`,
    );
    last = "v";
  }
  if (border.width) {
    const t = border.width;
    filters.push(
      `[${last}]drawbox=x=${frame.x}:y=${frame.y}:w=${frame.width}:h=${t}:color=${border.color}:t=fill,drawbox=x=${frame.x}:y=${frame.y + frame.height - t}:w=${frame.width}:h=${t}:color=${border.color}:t=fill,drawbox=x=${frame.x}:y=${frame.y}:w=${t}:h=${frame.height}:color=${border.color}:t=fill,drawbox=x=${frame.x + frame.width - t}:y=${frame.y}:w=${t}:h=${frame.height}:color=${border.color}:t=fill[b]`,
    );
    last = "b";
  }
  for (const [index, text] of scene.texts.entries())
    for (const [lineIndex, line] of text.lines.entries()) {
      if (!line) continue;
      const path = join(files.dir, `${name}-text-${index}-${lineIndex}.txt`);
      writeFileSync(path, line);
      const x =
        text.align === "center"
          ? `${text.x}+(${text.width}-tw)/2`
          : text.align === "right"
            ? `${text.x}+${text.width}-tw`
            : String(text.x);
      const next = `t${index}_${lineIndex}`;
      const font = resolve("public/fonts", FONT_FILES[text.font]);
      filters.push(
        `[${last}]drawtext=fontfile='${font}':textfile='${path}':fontsize=${text.size}:fontcolor=${text.color}:x=${x}:y=${text.y + text.size + lineIndex * text.lineHeight}-ascent[${next}]`,
      );
      last = next;
    }
  for (const [i, image] of scene.images.entries()) {
    filters.push(
      `[2:v]format=rgba,scale=${image.width}:${image.height},colorchannelmixer=aa=${image.opacity}[logo${i}]`,
    );
    filters.push(
      `[${last}][logo${i}]overlay=${image.x}:${image.y}:format=rgb:shortest=1[im${i}]`,
    );
    last = `im${i}`;
  }
  const output = join(files.dir, `${name}-reference.png`);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=${scene.background}:s=${scene.canvas.width}x${scene.canvas.height},format=rgba`,
    "-i",
    source,
    "-i",
    files.logo,
    "-filter_complex",
    filters.join(";"),
    "-map",
    `[${last}]`,
    "-frames:v",
    "1",
    "-threads",
    "1",
    output,
  ]);
  return output;
}
for (const variant of [
  "contain-landscape",
  "cover-portrait",
  "zoom-pan",
] as const)
  test(`equivalência sintética Canvas/FFmpeg: ${variant}`, async ({ page }) => {
    const config = defaultComposition();
    config.canvas = { width: 360, height: 640 };
    config.video.frame = { x: 0.1, y: 0.25, width: 0.8, height: 0.5 };
    config.video.border.width = 6;
    config.bands.top.enabled = true;
    config.bands.bottom.enabled = true;
    config.texts = [
      {
        ...config.texts[0],
        text: "REELS",
        size: 32,
        font: variant === "cover-portrait" ? "serif" : "sans",
        x: 0.1,
        y: 0.04,
        width: 0.8,
        height: 0.13,
        layout: "legacy",
        weight: 400,
        padding: 0,
        leading: 1.2,
      },
    ];
    config.images = [
      {
        id: "logo",
        assetId: "art-1",
        x: 0.65,
        y: 0.84,
        width: 0.2,
        opacity: 0.7,
      },
    ];
    if (variant !== "contain-landscape") config.video.fit = "cover";
    if (variant === "zoom-pan") {
      config.video.zoom = 1.35;
      config.video.offsetX = 0.1;
      config.video.offsetY = -0.1;
      config.video.alignX = 0;
    }
    const ratio = variant === "cover-portrait" ? 9 / 16 : 16 / 9;
    const source =
      variant === "cover-portrait" ? files.portrait.png : files.landscape.png;
    const scene = buildScene(config, ratio, {
      "art-1": {
        id: "art-1",
        name: "logo.png",
        width: 40,
        height: 20,
        size: 100,
        mime: "image/png",
      },
    });
    const reference = ffmpegReference(scene, source, variant);
    await page.route("**/__editor-fixture/*", (route) => {
      const file = route.request().url().endsWith("reference")
        ? reference
        : route.request().url().endsWith("logo")
          ? files.logo
          : source;
      return route.fulfill({
        contentType: "image/png",
        body: readFileSync(file),
      });
    });
    await page.goto("/");
    const metrics = await page.evaluate(
      async ({ scene, moduleUrl }) => {
        await Promise.all(
          ["RS Sans", "RS Serif"].map((font) =>
            document.fonts.load(`32px "${font}"`),
          ),
        );
        const load = async (path: string) => {
          const image = new Image();
          image.src = path;
          await image.decode();
          return image;
        };
        const [source, logo, reference] = await Promise.all([
          load("/__editor-fixture/source"),
          load("/__editor-fixture/logo"),
          load("/__editor-fixture/reference"),
        ]);
        const module = await import(moduleUrl);
        const canvas = document.createElement("canvas");
        canvas.width = scene.canvas.width;
        canvas.height = scene.canvas.height;
        const ctx = canvas.getContext("2d")!;
        module.paintScene(ctx, scene, source, { "art-1": logo });
        const target = document.createElement("canvas");
        target.width = canvas.width;
        target.height = canvas.height;
        const other = target.getContext("2d")!;
        other.drawImage(reference, 0, 0);
        const a = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const b = other.getImageData(0, 0, canvas.width, canvas.height).data;
        let close = 0,
          total = 0;
        const text = scene.texts[0];
        const bounds = (pixels: Uint8ClampedArray) => {
          let minX = Infinity,
            minY = Infinity,
            maxX = -1,
            maxY = -1;
          for (let y = text.y; y < text.y + text.height; y++)
            for (let x = text.x; x < text.x + text.width; x++) {
              const i = (y * canvas.width + x) * 4;
              if (
                pixels[i] > 230 &&
                pixels[i + 1] > 230 &&
                pixels[i + 2] > 230
              ) {
                minX = Math.min(minX, x);
                minY = Math.min(minY, y);
                maxX = Math.max(maxX, x);
                maxY = Math.max(maxY, y);
              }
            }
          return [minX, minY, maxX, maxY];
        };
        for (let y = 0; y < canvas.height; y += 3)
          for (let x = 0; x < canvas.width; x += 3) {
            if (
              x >= text.x &&
              x < text.x + text.width &&
              y >= text.y &&
              y < text.y + text.height
            )
              continue;
            const i = (y * canvas.width + x) * 4;
            total++;
            if (
              Math.max(
                Math.abs(a[i] - b[i]),
                Math.abs(a[i + 1] - b[i + 1]),
                Math.abs(a[i + 2] - b[i + 2]),
              ) <= 8
            )
              close++;
          }
        return {
          matching: close / total,
          browserText: bounds(a),
          ffmpegText: bounds(b),
        };
      },
      { scene, moduleUrl: "/src/editor/paint.ts" },
    );
    console.log(`Equivalência ${variant}: ${JSON.stringify(metrics)}`);
    expect(metrics.matching).toBeGreaterThan(0.97);
    expect(metrics.browserText.every(Number.isFinite)).toBe(true);
    expect(metrics.ffmpegText.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < 4; i++)
      expect(
        Math.abs(metrics.browserText[i] - metrics.ffmpegText[i]),
      ).toBeLessThanOrEqual(4);
  });
