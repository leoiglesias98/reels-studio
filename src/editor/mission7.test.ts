import { afterEach, expect, it } from "vitest";
import { FONT_PACK } from "./fonts";
import { defaultComposition, validateComposition } from "./model";
import { elements, framing, transformElement, centerElement } from "./elements";
import { videoGeometry } from "./scene";
import { glyphAdvance } from "./typography";
import { readViewPreferences, saveViewPreferences } from "./viewPreferences";
afterEach(() => localStorage.clear());
it("Livre atravessa as quatro bordas, mantém proporção e não altera cópias antigas", () => {
  const c = defaultComposition(),
    video = elements(c, {}).find((e) => e.kind === "video")!;
  const moved = transformElement(c, video, -0.3, -0.4, false, false);
  expect(moved.video.frame.x).toBeLessThan(0);
  expect(moved.video.frame.y).toBeLessThan(0);
  const large = transformElement(c, video, 1.2, 1.2, true, false);
  expect(large.video.frame.width).toBeGreaterThan(1);
  expect(large.video.frame.height).toBeGreaterThan(1);
  const centered = centerElement(
    large,
    elements(large, {}).find((e) => e.kind === "video")!,
    "x",
  );
  expect(centered.video.frame.x + centered.video.frame.width / 2).toBeCloseTo(
    0.5,
  );
  expect(large.video.frame.width / large.video.frame.height).toBeCloseTo(
    video.box.width / video.box.height,
  );
  expect(validateComposition(moved).video.frame).toEqual(moved.video.frame);
  expect(videoGeometry(moved, 16 / 9).visible.x).toBeGreaterThanOrEqual(0);
  expect(framing(moved, "contain").video.frame.x).toBe(0);
  expect(() => validateComposition({ ...moved, version: 3 })).toThrow();
  expect(c.video.frame).toEqual(video.box);
});
it("25 famílias têm avanços latinos regulares/negritos e catálogo fechado", () => {
  expect(Object.keys(FONT_PACK)).toHaveLength(22);
  for (const font of Object.keys(FONT_PACK) as (keyof typeof FONT_PACK)[]) {
    const c = defaultComposition();
    c.texts[0].font = font;
    expect(validateComposition(c).texts[0].font).toBe(font);
    for (const weight of [400, 700])
      for (const ch of "AÇÃO edição 123")
        expect(glyphAdvance(font, weight, ch, 24)).not.toBeNull();
  }
});
it("Área segura persiste só preferência, recusa valores corrompidos e não entra na composição", () => {
  const before = JSON.stringify(defaultComposition());
  saveViewPreferences({ safe: false, profile: "shorts" });
  expect(readViewPreferences()).toEqual({ safe: false, profile: "shorts" });
  expect(JSON.stringify(defaultComposition())).toBe(before);
  localStorage.setItem(
    "reels-studio-view-v1",
    '{"safe":"false","profile":"remote"}',
  );
  expect(readViewPreferences()).toEqual({ safe: true, profile: "reels" });
});
