import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  defaultComposition,
  reconcileLayers,
  serializeComposition,
} from "../../src/editor/model";
import { FONT_PACK } from "../../src/editor/fonts";
import { FONT_FAMILIES } from "../../src/editor/model";
import type { FontKey } from "../../src/editor/model";
import { buildScene } from "../../src/editor/scene";
import type { Composition } from "../../src/editor/model";
import { syntheticFiles } from "./editor-fixtures";
let files: ReturnType<typeof syntheticFiles>;
test.beforeAll(() => {
  files = syntheticFiles(true);
});
test.afterAll(() => files.cleanup());
/** Real production Rust renderer -> MP4 H.264 -> decoded PNG. No reference implementation. */
function renderProduction(config: Composition, source: string, name: string) {
  const directory = join(files.dir, `production-${name}`);
  mkdirSync(directory);
  const configFile = join(directory, "config.json");
  writeFileSync(configFile, serializeComposition(reconcileLayers(config)));
  const binary = resolve(
    "crates/media-core/target/debug/examples",
    process.platform === "win32" ? "render_fixture.exe" : "render_fixture",
  );
  execFileSync(binary, [source, configFile, directory, files.logo], {
    timeout: 60000,
  });
  const output = join(directory, "decoded.png");
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    join(directory, "result.mp4"),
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
  "text-clipped",
  "wrapped-sans",
  "wrapped-sans-bold",
  "wrapped-serif-bold",
  "wrapped-mono",
  "wrapped-serif",
  "wrapped-mono-bold",
  "m6-contain-portrait",
  "m6-text-order",
  "m6-contain-square",
  "m6-cover-square",
  "m6-contain-ultrawide",
  "m6-cover-ultrawide",
  "m6-custom",
  "m6-reordered",
  "m6-hidden-video",
  "m6-positioned-band",
  "m7-outside-canvas",
  "m7-entirely-outside",
  ...Object.keys(FONT_PACK).map((key) => `m7-font-${key}`),
] as const)
  test(`MP4 real / prévia Canvas: ${variant}`, async ({ page }) => {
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
    if (variant === "text-clipped") {
      Object.assign(config.texts[0], {
        text: "LIMITE\nREELS STUDIO\nULTIMA",
        layout: "legacy",
        padding: 0,
        weight: 400,
        align: "right",
        width: 0.25,
        height: 0.09,
      });
    }
    if (variant.startsWith("wrapped"))
      Object.assign(config.texts[0], {
        text: "AÇÃO: edição de vídeos com títulos longos",
        size: 24,
        x: 0.08,
        y: 0.02,
        width: 0.8,
        height: 0.24,
        font: variant.includes("serif")
          ? "serif"
          : variant.includes("mono")
            ? "mono"
            : "sans",
        weight: variant.endsWith("bold") ? 700 : 400,
        layout: "wrap",
        padding: 8,
      });
    if (variant.startsWith("m7-font-"))
      Object.assign(config.texts[0], {
        font: variant.slice(8) as FontKey,
        layout: "wrap",
        weight: 700,
        text: "AÇÃO E EDIÇÃO",
        size: 24,
        height: 0.22,
      });
    if (variant === "m7-outside-canvas" || variant === "m7-entirely-outside")
      Object.assign(config.video, {
        mode: "custom",
        fit: "contain",
        frame: {
          x: variant === "m7-entirely-outside" ? -2 : -0.25,
          y: -0.15,
          width: 1.5,
          height: 1.3,
        },
      });
    const shape = variant.includes("square")
      ? files.square!
      : variant.includes("ultrawide")
        ? files.unusual!
        : variant.includes("portrait")
          ? files.portrait
          : files.landscape;
    const ratio = variant.includes("square")
      ? 1
      : variant.includes("ultrawide")
        ? 208 / 64
        : variant.includes("portrait")
          ? 9 / 16
          : 16 / 9;
    const source = shape.png;
    if (variant.includes("m6-contain")) config.video.fit = "contain";
    if (variant === "m6-text-order") {
      config.texts.push({
        ...config.texts[0],
        id: "under-text",
        text: "TEXTO SOB O VÍDEO",
        x: 0.2,
        y: 0.4,
        width: 0.6,
        height: 0.1,
        size: 28,
      });
      config.layers = {
        order: ["@top", "@bottom", "under-text", "@video", "title", "logo"],
        locked: [],
        hidden: [],
      };
    }
    if (variant === "m6-custom")
      Object.assign(config.video, {
        mode: "custom",
        fit: "contain",
        frame: { x: 0.18, y: 0.32, width: 0.56, height: 0.4 },
        zoom: 1.2,
        offsetX: 0.06,
        offsetY: -0.03,
      });
    if (variant === "m6-reordered") {
      Object.assign(config.images[0], { x: 0.3, y: 0.4, width: 0.3 });
      config.layers = {
        order: ["@bottom", "logo", "@video", "@top", "title"],
        locked: ["@video"],
        hidden: [],
      };
      Object.assign(config.bands.top, {
        x: 0.3,
        y: 0.4,
        width: 0.45,
        height: 0.15,
        color: "#28334d",
      });
    }
    if (variant === "m6-positioned-band")
      Object.assign(config.bands.top, {
        x: 0.2,
        y: 0.35,
        width: 0.4,
        height: 0.15,
        color: "#823aff",
      });
    if (variant === "m6-hidden-video")
      config.layers = { ...config.layers!, hidden: ["@video"] };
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
    const reference = renderProduction(config, shape.webm, variant);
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
      async ({ scene, moduleUrl, families }) => {
        await Promise.all(
          [
            "RS Sans",
            "RS Serif",
            "RS Mono",
            ...scene.texts.map((t) => families[t.font]),
          ].flatMap((font) =>
            [400, 700].map((weight) =>
              document.fonts.load(`${weight} 32px "${font}"`),
            ),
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
              ) <= 16
            )
              close++;
          }
        const under = scene.texts.find((t) => t.id === "under-text");
        const whiteInk = (pixels: Uint8ClampedArray) => {
          if (!under) return null;
          let count = 0;
          for (let y = under.y; y < under.y + under.height; y++)
            for (let x = under.x; x < under.x + under.width; x++) {
              const i = (y * canvas.width + x) * 4;
              if (pixels[i] > 230 && pixels[i + 1] > 230 && pixels[i + 2] > 230)
                count++;
            }
          return count;
        };
        const sample = (pixels: Uint8ClampedArray) =>
          Array.from(
            pixels.slice(
              (288 * canvas.width + 144) * 4,
              (288 * canvas.width + 144) * 4 + 3,
            ),
          );
        return {
          stackPixel: [sample(a), sample(b)],
          underTextWhite: [whiteInk(a), whiteInk(b)],
          matching: close / total,
          browserText: bounds(a),
          ffmpegText: bounds(b),
        };
      },
      { scene, moduleUrl: "/src/editor/paint.ts", families: FONT_FAMILIES },
    );
    console.log(`MP4 real ${variant}: ${JSON.stringify(metrics)}`);
    expect(metrics.matching).toBeGreaterThan(0.97);
    if (variant === "m6-text-order")
      expect(metrics.underTextWhite).toEqual([0, 0]);
    if (variant === "m6-reordered")
      for (const pixel of metrics.stackPixel)
        for (let i = 0; i < 3; i++)
          expect(Math.abs(pixel[i] - [40, 51, 77][i])).toBeLessThanOrEqual(16);
    expect(metrics.browserText.every(Number.isFinite)).toBe(true);
    expect(metrics.ffmpegText.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < 4; i++)
      expect(
        Math.abs(metrics.browserText[i] - metrics.ffmpegText[i]),
      ).toBeLessThanOrEqual(4);
  });
