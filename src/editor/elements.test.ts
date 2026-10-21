import { describe, expect, it } from "vitest";
import {
  defaultComposition,
  reconcileLayers,
  serializeComposition,
  validateComposition,
} from "./model";
import {
  boundedBox,
  elements,
  flagLayer,
  framing,
  removeElement,
  reorderLayer,
  restoreFraming,
  transformElement,
} from "./elements";
import { videoGeometry } from "./scene";
describe("M6: enquadramento e elementos universais", () => {
  it("campos numéricos mantêm caixas alcançáveis dentro do canvas", () => {
    const moved = boundedBox({ x: 1, y: 1, width: 0.8, height: 0.5 });
    expect(moved.x).toBeCloseTo(0.2);
    expect(moved.x + moved.width).toBeLessThanOrEqual(1);
    expect(moved.y + moved.height).toBeLessThanOrEqual(1);
    const small = boundedBox({ x: -1, y: -1, width: 0, height: 0 });
    expect(small).toEqual({ x: 0, y: 0, width: 0.01, height: 0.01 });
  });
  it.each([16 / 9, 9 / 16, 1, 2.35, 1 / 4, 4])(
    "Ajustar preserva a imagem inteira; Preencher preserva proporção (%s)",
    (ratio) => {
      let c = defaultComposition();
      c.video.zoom = 2;
      c.video.offsetY = 0.3;
      c = framing(c, "contain");
      const g = videoGeometry(c, ratio);
      expect(g.visible.width).toBe(g.rect.width);
      expect(g.visible.height).toBe(g.rect.height);
      expect(Math.abs(g.rect.width / g.rect.height - ratio)).toBeLessThan(0.02);
      const fill = videoGeometry(framing(c, "cover"), ratio);
      expect(fill.visible.width).toBe(fill.frame.width);
      expect(fill.visible.height).toBe(fill.frame.height);
      expect(Math.abs(fill.rect.width / fill.rect.height - ratio)).toBeLessThan(
        0.02,
      );
    },
  );
  it("move e redimensiona a área do vídeo uniformemente, restaura somente enquadramento", () => {
    const c = defaultComposition(),
      e = elements(c, {}).find((e) => e.kind === "video")!;
    const moved = transformElement(c, e, -0.02, 0.08, false, false);
    expect(moved.video.frame.y).toBeCloseTo(0.29);
    expect(moved.video.mode).toBe("custom");
    const resized = transformElement(c, e, -0.1, -0.1, true);
    expect(resized.video.frame.width / resized.video.frame.height).toBeCloseTo(
      e.box.width / e.box.height,
      8,
    );
    expect(resized.video.frame.width).toBeLessThan(e.box.width);
    moved.background = "#abcdef";
    moved.texts[0].text = "Preservar";
    const reset = restoreFraming(moved);
    expect(reset.video).toEqual(c.video);
    expect(reset.texts).toEqual(moved.texts);
    expect(reset.background).toBe("#abcdef");
  });
  it("bloqueia gestos e exclusão, preserva originais ao ocultar e mantém ordenação válida", () => {
    const c = defaultComposition(),
      video = elements(c, {}).find((e) => e.kind === "video")!;
    const locked = flagLayer(c, video.id, "locked");
    expect(transformElement(locked, video, 0.2, 0.2, false)).toBe(locked);
    expect(removeElement(locked, video.id)).toBe(locked);
    const hidden = removeElement(c, "@video");
    expect(hidden.layers?.hidden).toContain("@video");
    expect(hidden.video).toEqual(c.video);
    expect(videoGeometry(hidden, 1).visible.width).toBe(0);
    const ordered = reorderLayer(c, "@video", 1);
    expect(ordered.layers?.order.at(-1)).toBe("@video");
    expect(
      validateComposition(JSON.parse(serializeComposition(ordered))),
    ).toEqual(ordered);
  });
  it("faixas são selecionáveis, posicionáveis e limitadas ao canvas; textos continuam editáveis", () => {
    const c = defaultComposition();
    c.bands.top.enabled = true;
    const band = elements(c, {}).find((e) => e.id === "@top")!;
    const moved = transformElement(c, band, 0, 0.3, false, false);
    expect(moved.bands.top.y).toBe(0.3);
    const resized = transformElement(c, band, -0.2, 0.5, true);
    expect(resized.bands.top.width).toBe(0.8);
    expect(resized.bands.top.height).toBe(0.4);
    const removed = removeElement(c, "title");
    expect(removed.texts).toHaveLength(0);
    expect(removed.layers?.order).not.toContain("title");
  });
  it("migra v2 sem reformatar, recusa versões/ordens inválidas e identifica crop legado como Livre", () => {
    const c = defaultComposition();
    const old = structuredClone(c) as unknown as Record<string, unknown>;
    old.version = 2;
    delete old.layers;
    const video = old.video as Record<string, unknown>;
    delete video.mode;
    video.zoom = 2;
    const migrated = validateComposition(old);
    expect(migrated.version).toBe(4);
    expect(migrated.video.zoom).toBe(2);
    expect(migrated.video.mode).toBe("custom");
    expect(old.version).toBe(2);
    for (const layers of [
      { order: ["@video"], locked: [], hidden: [] },
      { ...c.layers!, hidden: ["file://bad"] },
      { ...c.layers!, order: [...c.layers!.order, "title"] },
    ])
      expect(() => validateComposition({ ...c, layers })).toThrow();
    const next = reconcileLayers({ ...c, texts: [] });
    expect(() => validateComposition(next)).not.toThrow();
  });
});
