import { describe, expect, it } from "vitest";
import cases from "../../tests/fixtures/render-scenes.json";
import { validateComposition } from "../editor/model";
import { videoGeometry } from "../editor/scene";
import { validatePattern } from "./client";
describe("contrato geométrico compartilhado com Rust", () => {
  for (const fixture of cases)
    it(fixture.name, () => {
      const { frame, rect, visible } = videoGeometry(
        validateComposition(fixture.config),
        fixture.aspect,
      );
      expect({ frame, rect, visible }).toEqual(fixture.expected);
    });
  it("recusa caminhos, tokens e caracteres de nome inválidos", () => {
    for (const p of ["../x", "C:\\x", "a/b", "{comando}", "", "a*", "x\n"])
      expect(() => validatePattern(p)).toThrow();
    expect(validatePattern("{nome}_ação_{indice}")).toBe(
      "{nome}_ação_{indice}",
    );
  });
});
