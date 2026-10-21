import { describe, expect, it } from "vitest";
import legacy from "../../tests/fixtures/composition-v1.json";
import {
  defaultComposition,
  serializeComposition,
  validateComposition,
} from "./model";
import { textLayout, glyphAdvance } from "./typography";
import { buildScene } from "./scene";
import { layerBox, replaceLayer, transformLayer } from "./manipulation";
import { edit, initialHistory, redo, undo } from "./history";
describe("layout offline e compatibilidade M5", () => {
  it("migra v1 em memória sem reformatar nem modificar o original", () => {
    const before = JSON.stringify(legacy),
      c = validateComposition(legacy);
    expect(c.version).toBe(4);
    expect(c.texts[0]).toMatchObject({
      layout: "legacy",
      weight: 400,
      padding: 0,
      leading: 1.2,
    });
    expect(JSON.stringify(legacy)).toBe(before);
    expect(validateComposition(JSON.parse(serializeComposition(c)))).toEqual(c);
  });
  it.each(["sans", "serif", "mono"] as const)(
    "quebra títulos acentuados e palavras longas com %s, sem truncar",
    (font) => {
      for (const weight of [400, 700] as const) {
        const text =
          "AÇÃO E EDIÇÃO\nTítulo longo para vídeos com informações úteis abcdefghijklmnopqrstuvwxyz";
        const t = {
          ...defaultComposition().texts[0],
          text,
          font,
          weight,
          size: 24,
          width: 240,
          height: 400,
          padding: 8,
        };
        const result = textLayout(t);
        expect(result.lines.length).toBeGreaterThan(3);
        expect(result.lines.join("").replaceAll(" ", "")).toBe(
          text.replaceAll("\n", "").replaceAll(" ", ""),
        );
        expect(result.widths.every((w) => w <= 224)).toBe(true);
        expect(result.overflow).toBe(false);
        expect(result.unsupported).toBe(false);
      }
    },
  );
  it("sinaliza caixa pequena, caracteres ausentes e pesos inválidos", () => {
    const t = {
      ...defaultComposition().texts[0],
      text: "Título muito longo para a caixa",
      size: 100,
      width: 120,
      height: 20,
    };
    expect(textLayout(t).overflow).toBe(true);
    expect(textLayout({ ...t, text: "ac\u0327a\u0303o 🚀" }).unsupported).toBe(
      true,
    );
    expect(glyphAdvance("sans", 700, "A", 30)).toBeGreaterThan(0);
    expect(() =>
      validateComposition({
        ...defaultComposition(),
        texts: [{ ...t, width: 0.1, height: 0.1, weight: 500 }],
      }),
    ).toThrow();
  });
  it("dá o mesmo plano antes/depois de serializar novas propriedades", () => {
    const c = defaultComposition();
    c.texts[0].text = "AÇÃO E EDIÇÃO NO REELS STUDIO";
    c.texts[0].font = "mono";
    expect(buildScene(c, 16 / 9, {})).toEqual(
      buildScene(
        validateComposition(JSON.parse(serializeComposition(c))),
        16 / 9,
        {},
      ),
    );
  });
});
describe("manipulação independente do zoom da janela", () => {
  it("limita arraste ao canvas e alinha no centro sem alterar o conteúdo", () => {
    const c = defaultComposition(),
      t = c.texts[0],
      b = layerBox(t, c, {});
    expect(transformLayer(t, b, -5, 5, false)).toMatchObject({
      x: 0,
      y: 1 - b.height,
      text: t.text,
    });
    const centered = transformLayer(
      t,
      b,
      (1 - b.width) / 2 - b.x + 0.002,
      0,
      false,
    );
    expect(centered.x).toBeCloseTo((1 - b.width) / 2);
  });
  it("redimensiona caixa e mantém a proporção das imagens", () => {
    const c = defaultComposition(),
      image = {
        id: "logo",
        assetId: "art-1",
        x: 0.2,
        y: 0.2,
        width: 0.2,
        opacity: 1,
      };
    const assets = {
      "art-1": {
        id: "art-1",
        name: "sintética",
        width: 200,
        height: 100,
        size: 10,
        mime: "image/png" as const,
      },
    };
    const b = layerBox(image, c, assets),
      next = transformLayer(image, b, 2, 0, true);
    const resized = layerBox(next, c, assets);
    expect(resized.x + resized.width).toBeLessThanOrEqual(1);
    expect(resized.y + resized.height).toBeLessThanOrEqual(1);
    expect(resized.width / resized.height).toBeCloseTo(b.width / b.height);
  });
  it("um gesto vira um único passo de histórico, inclusive redimensionamento", () => {
    let h = initialHistory();
    const c = h.current.draft,
      layer = c.texts[0],
      box = layerBox(layer, c, {});
    h = edit(h, replaceLayer(c, transformLayer(layer, box, 0.02, 0.04, true)));
    expect(h.past).toHaveLength(1);
    expect(undo(h).current.draft).toEqual(c);
    expect(redo(undo(h)).current.draft).toEqual(h.current.draft);
  });
});

it("detecta caixa fora do canvas mesmo que o texto caiba na caixa virtual", () => {
  const c = defaultComposition();
  c.texts[0] = { ...c.texts[0], text: "AÇÃO", x: 0.9, width: 0.8 };
  expect(buildScene(c, 16 / 9, {}).texts[0]).toMatchObject({
    outside: true,
    overflow: false,
  });
});

it("enquadra textos e imagens nas três áreas seguras preservando proporção", async () => {
  const { fitSafeArea } = await import("./manipulation");
  const { safeRect, SAFE_PROFILES } = await import("./scene");
  const c = defaultComposition(),
    assets = {
      "art-1": {
        id: "art-1",
        name: "sintética",
        width: 100,
        height: 200,
        size: 10,
        mime: "image/png" as const,
      },
    };
  for (const profile of Object.keys(
    SAFE_PROFILES,
  ) as (keyof typeof SAFE_PROFILES)[]) {
    const px = safeRect(profile, c.canvas),
      safe = {
        x: px.x / 1080,
        y: px.y / 1920,
        width: px.width / 1080,
        height: px.height / 1920,
      };
    for (const layer of [
      { ...c.texts[0], x: 0.95, y: 0.95, width: 0.9, height: 0.8 },
      {
        id: "logo",
        assetId: "art-1",
        x: 0.95,
        y: 0.95,
        width: 0.9,
        opacity: 1,
      },
    ]) {
      const fitted = fitSafeArea(layer, c, assets, safe),
        b = layerBox(fitted, c, assets);
      expect(b.x).toBeGreaterThanOrEqual(safe.x);
      expect(b.y).toBeGreaterThanOrEqual(safe.y);
      expect(b.x + b.width).toBeLessThanOrEqual(safe.x + safe.width + 1e-10);
      expect(b.y + b.height).toBeLessThanOrEqual(safe.y + safe.height + 1e-10);
      if (!("height" in fitted))
        expect(b.width / b.height).toBeCloseTo(1920 / 1080 / 2);
    }
  }
});
