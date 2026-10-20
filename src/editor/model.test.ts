import { describe, expect, it } from "vitest";
import {
  defaultComposition,
  serializeComposition,
  validateArtwork,
  validateComposition,
} from "./model";
import { buildScene, safeRect, SAFE_PROFILES, videoGeometry } from "./scene";
import { apply, edit, initialHistory, redo, undo } from "./history";
describe("modelo de composição e geometria", () => {
  it("serializa versão 3 e rejeita configurações não finitas ou inseguras", () => {
    const c = defaultComposition();
    expect(validateComposition(JSON.parse(serializeComposition(c)))).toEqual(c);
    for (const input of [
      { ...c, version: 99 },
      { ...c, background: "url(https://invalid)" },
      { ...c, canvas: { width: 1081, height: 1920 } },
      { ...c, video: { ...c.video, zoom: Infinity } },
      { ...c, video: { ...c.video, offsetX: -1 } },
      { ...c, texts: [{ ...c.texts[0], text: "a\u0000b" }] },
      { ...c, texts: [{ ...c.texts[0], font: "remote-font" }] },
      {
        ...c,
        images: [
          {
            id: "logo",
            assetId: "../../file",
            x: 0,
            y: 0,
            width: 0.2,
            opacity: 1,
          },
        ],
      },
    ])
      expect(() => validateComposition(input)).toThrow();
  });
  it("rejeita IDs duplicados, excesso de camadas e dimensões de imagem inválidas", () => {
    const c = defaultComposition();
    expect(() =>
      validateComposition({ ...c, texts: [c.texts[0], c.texts[0]] }),
    ).toThrow();
    expect(() =>
      validateComposition({ ...c, images: Array(9).fill({}) }),
    ).toThrow();
    expect(() =>
      validateArtwork({
        id: "art-1",
        name: "logo.png",
        width: 0,
        height: 1,
        size: 30,
        mime: "image/png",
      }),
    ).toThrow();
  });
  it.each([16 / 9, 9 / 16, 1, 4 / 3, 2.35])(
    "preserva proporção e limita vídeo ao enquadramento: %s",
    (ratio) => {
      const c = defaultComposition();
      const contain = videoGeometry(c, ratio);
      expect(contain.rect.width / contain.rect.height).toBeCloseTo(ratio, 2);
      expect(contain.visible.width).toBeLessThanOrEqual(contain.frame.width);
      expect(contain.visible.height).toBeLessThanOrEqual(contain.frame.height);
      const cover = videoGeometry(
        { ...c, video: { ...c.video, fit: "cover" } },
        ratio,
      );
      expect(cover.rect.width).toBeGreaterThanOrEqual(cover.frame.width - 1);
      expect(cover.rect.height).toBeGreaterThanOrEqual(cover.frame.height - 1);
    },
  );
  it("zoom e alinhamento alteram geometria sem mudar o canvas", () => {
    const c = defaultComposition();
    const g = videoGeometry(c, 16 / 9);
    const moved = videoGeometry(
      { ...c, video: { ...c.video, zoom: 2, alignX: 0, offsetY: 0.1 } },
      16 / 9,
    );
    expect(moved.rect.width).toBeCloseTo(g.rect.width * 2, -1);
    expect(moved.rect.x).toBe(moved.frame.x);
    expect(moved.rect.y).not.toBe(g.rect.y);
    for (const ratio of [0, NaN, -1, Infinity])
      expect(() => videoGeometry(c, ratio)).toThrow();
  });
  it("posiciona textos e logos em pixels e preserva aspecto de imagem", () => {
    const c = defaultComposition();
    c.texts[0] = { ...c.texts[0], text: "Linha 1\nLinha 2", x: 0.1, y: 0.1 };
    c.images = [
      {
        id: "logo",
        assetId: "art-1",
        x: 0.5,
        y: 0.5,
        width: 0.2,
        opacity: 0.7,
      },
    ];
    const scene = buildScene(c, 16 / 9, {
      "art-1": {
        id: "art-1",
        name: "logo.png",
        width: 200,
        height: 100,
        size: 200,
        mime: "image/png",
      },
    });
    expect(scene.texts[0].lines).toEqual(["Linha 1", "Linha 2"]);
    expect(scene.texts[0].x).toBe(108);
    expect(scene.images[0]).toMatchObject({
      x: 540,
      y: 960,
      width: 216,
      height: 108,
    });
    expect(() => buildScene(c, 1, {})).toThrow(/autorizada/);
  });
  it("guias de plataformas ficam dentro do canvas e não integram o plano de composição", () => {
    const c = defaultComposition();
    for (const profile of Object.keys(
      SAFE_PROFILES,
    ) as (keyof typeof SAFE_PROFILES)[]) {
      const safe = safeRect(profile, c.canvas);
      expect(safe.x).toBeGreaterThan(0);
      expect(safe.x + safe.width).toBeLessThan(c.canvas.width);
      expect(safe.y + safe.height).toBeLessThan(c.canvas.height);
    }
    expect(buildScene(c, 1, {})).not.toHaveProperty("guides");
  });
});
describe("aplicação ao lote e histórico", () => {
  it("aplica somente à seleção, mantém snapshot e permite desfazer/refazer aplicação", () => {
    let h = initialHistory();
    h = edit(h, { ...h.current.draft, background: "#abcdef" });
    h = apply(h, ["1", "3"]);
    expect(Object.keys(h.current.applied)).toEqual(["1", "3"]);
    h = edit(h, { ...h.current.draft, background: "#000000" });
    expect(h.current.applied["1"].background).toBe("#abcdef");
    h = undo(h);
    expect(h.current.draft.background).toBe("#abcdef");
    h = undo(h);
    expect(h.current.applied).toEqual({});
    h = redo(h);
    expect(h.current.applied["3"].background).toBe("#abcdef");
  });
  it("restaura apenas os ajustes em edição e limita histórico, sem limitar vídeos", () => {
    let h = apply(
      initialHistory(),
      Array.from({ length: 151 }, (_, i) => String(i)),
    );
    for (let i = 0; i < 70; i++)
      h = edit(h, {
        ...h.current.draft,
        video: { ...h.current.draft.video, offsetX: i / 200 },
      });
    expect(h.past).toHaveLength(50);
    expect(Object.keys(h.current.applied)).toHaveLength(151);
    h = edit(h, defaultComposition());
    expect(h.current.draft).toEqual(defaultComposition());
    expect(Object.keys(h.current.applied)).toHaveLength(151);
  });
});
