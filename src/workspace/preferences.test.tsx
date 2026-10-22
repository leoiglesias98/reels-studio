import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_WORKSPACE,
  WORKSPACE_KEY,
  readWorkspace,
  validateWorkspace,
} from "./preferences";
import { useWorkspace } from "./useWorkspace";
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
describe("preferências do workspace", () => {
  it("usa padrão sem gravar nem modificar preferências da área segura", () => {
    localStorage.setItem(
      "reels-studio-view-v1",
      JSON.stringify({ safe: false, profile: "shorts" }),
    );
    const spy = vi.spyOn(Storage.prototype, "setItem");
    const { result } = renderHook(useWorkspace);
    expect(result.current.preferences).toEqual(DEFAULT_WORKSPACE);
    expect(spy).not.toHaveBeenCalled();
    act(() => result.current.update({ focus: true, batchWidth: 300 }));
    expect(JSON.parse(localStorage.getItem("reels-studio-view-v1")!)).toEqual({
      safe: false,
      profile: "shorts",
    });
  });
  it("reabre exatamente o layout escolhido e restaura o padrão", () => {
    const first = renderHook(useWorkspace);
    act(() =>
      first.result.current.update({
        batch: false,
        properties: true,
        focus: true,
        batchWidth: 320,
        propertiesWidth: 400,
        density: "compact",
      }),
    );
    const saved = first.result.current.preferences;
    first.unmount();
    const second = renderHook(useWorkspace);
    expect(second.result.current.preferences).toEqual(saved);
    act(() => second.result.current.reset());
    expect(readWorkspace()).toEqual(DEFAULT_WORKSPACE);
  });
  it.each([
    null,
    [],
    { ...DEFAULT_WORKSPACE, version: 2 },
    { ...DEFAULT_WORKSPACE, batchWidth: 199 },
    { ...DEFAULT_WORKSPACE, propertiesWidth: 421 },
    { ...DEFAULT_WORKSPACE, focus: "false" },
    { ...DEFAULT_WORKSPACE, density: "remote" },
    { ...DEFAULT_WORKSPACE, path: "private" },
  ])("recusa documento inválido sem propagar valores: %j", (value) => {
    expect(validateWorkspace(value)).toEqual(DEFAULT_WORKSPACE);
  });
  it("não apaga uma preferência de versão futura ao ler", () => {
    const raw = JSON.stringify({ ...DEFAULT_WORKSPACE, version: 2 });
    localStorage.setItem(WORKSPACE_KEY, raw);
    expect(readWorkspace()).toEqual(DEFAULT_WORKSPACE);
    expect(localStorage.getItem(WORKSPACE_KEY)).toBe(raw);
  });
  it("tolera JSON corrompido e entrada excessiva", () => {
    localStorage.setItem(WORKSPACE_KEY, "{bad");
    expect(readWorkspace()).toEqual(DEFAULT_WORKSPACE);
    localStorage.setItem(WORKSPACE_KEY, " ".repeat(5000));
    expect(readWorkspace()).toEqual(DEFAULT_WORKSPACE);
  });
  it("falha de leitura/escrita não impede edição e informa persistência indisponível", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("sem espaço");
    });
    const { result } = renderHook(useWorkspace);
    act(() => result.current.update({ focus: true }));
    expect(result.current.preferences.focus).toBe(true);
    expect(result.current.storageFailed).toBe(true);
    act(() => result.current.reset());
    expect(result.current.preferences).toEqual(DEFAULT_WORKSPACE);
  });
});
