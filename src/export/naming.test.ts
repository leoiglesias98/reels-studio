import { expect, it } from "vitest";
import { defaultNaming, namingPattern, previewFilename } from "./naming";
it("numera o nome original ou título com padding, prefixo e separadores", () => {
  const pattern = namingPattern(defaultNaming);
  expect(previewFilename(pattern, "ação.mp4", 1)).toBe("001 - ação.mp4");
  expect(previewFilename(pattern, "ação.mp4", 130)).toBe("130 - ação.mp4");
  const p = namingPattern({
    ...defaultNaming,
    digits: 4,
    base: "custom",
    title: "Campanha",
    prefix: "promo_",
    separator: "_",
  });
  expect(previewFilename(p, "ignore.mp4", 65)).toBe("promo_0065_Campanha.mp4");
  expect(namingPattern({ ...defaultNaming, numbered: false })).toBe("{nome}");
});
it("recusa paths e tokens em nomes literais", () => {
  for (const title of ["../escape", "x/y", "{nome}", "", "C:\\x"])
    expect(() =>
      namingPattern({ ...defaultNaming, base: "custom", title }),
    ).toThrow();
});
