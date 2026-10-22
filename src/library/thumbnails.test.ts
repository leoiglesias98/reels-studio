import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LibraryClient } from "./types";
import { ThumbnailCache } from "./thumbnails";
const client = (thumbnail: LibraryClient["thumbnail"]) =>
  ({ thumbnail }) as LibraryClient;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
beforeEach(() => {
  let i = 0;
  vi.stubGlobal("URL", {
    createObjectURL: vi.fn(() => `blob:test-${++i}`),
    revokeObjectURL: vi.fn(),
  });
});
describe("miniaturas locais limitadas", () => {
  it("serializa trabalho, compartilha consumidores e reutiliza o cache", async () => {
    let release!: (bytes: number[]) => void;
    const read = vi.fn(
      () =>
        new Promise<number[]>((resolve) => {
          release = resolve;
        }),
    );
    const cache = new ThumbnailCache(client(read));
    const offA = cache.subscribe("a", () => {}),
      offAgain = cache.subscribe("a", () => {}),
      offB = cache.subscribe("b", () => {});
    expect(read.mock.calls).toHaveLength(1);
    offA();
    offAgain();
    const resume = cache.subscribe("a", () => {});
    release([255, 216, 1]);
    await tick();
    expect(cache.snapshot("a").url).toBe("blob:test-1");
    expect(read.mock.calls).toHaveLength(2);
    release([255, 216, 2]);
    await tick();
    offB();
    resume();
    cache.subscribe("a", () => {})();
    expect(read.mock.calls).toHaveLength(2);
  });
  it("descarta fila fora de tela e revoga respostas de itens removidos", async () => {
    let release!: (bytes: number[]) => void;
    const read = vi.fn(
      () =>
        new Promise<number[]>((resolve) => {
          release = resolve;
        }),
    );
    const cache = new ThumbnailCache(client(read));
    cache.subscribe("active", () => {});
    const cancel = cache.subscribe("not-visible", () => {});
    cancel();
    cache.forget("active");
    release([1, 2, 3]);
    await tick();
    expect(read.mock.calls).toHaveLength(1);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(cache.snapshot("active").error).toMatch(/removido/);
  });
  it("limita entradas inativas, libera URLs e não recodifica itens usados", async () => {
    const read = vi.fn(async () => [1, 2, 3]);
    const cache = new ThumbnailCache(client(read), 2);
    for (const id of ["a", "b", "c"]) {
      const off = cache.subscribe(id, () => {});
      await tick();
      off();
    }
    expect(cache.snapshot("a").url).toBeUndefined();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test-1");
    cache.subscribe("b", () => {})();
    expect(read).toHaveBeenCalledTimes(3);
    cache.forget("b");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test-2");
  });
  it("falhas e bytes inválidos não viram prévia falsa; retry explícito é real", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(new Error("FFmpeg ausente"))
      .mockResolvedValueOnce([256])
      .mockResolvedValueOnce([1, 2, 3]);
    const cache = new ThumbnailCache(client(read));
    cache.subscribe("a", () => {});
    await tick();
    expect(cache.snapshot("a").error).toBe("FFmpeg ausente");
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    cache.retry("a");
    await tick();
    expect(cache.snapshot("a").error).toMatch(/inválida/);
    cache.retry("a");
    await tick();
    expect(cache.snapshot("a").url).toBeDefined();
  });
});
