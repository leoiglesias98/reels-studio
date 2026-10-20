import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Preview } from "./Preview";
import { defaultComposition } from "./model";
import { paintScene } from "./paint";
import type { LibraryClient } from "../library/types";
vi.mock("./paint", () => ({ paintScene: vi.fn() }));
const originalFonts = Object.getOwnPropertyDescriptor(document, "fonts");
afterEach(() => {
  if (originalFonts) Object.defineProperty(document, "fonts", originalFonts);
  else Reflect.deleteProperty(document, "fonts");
  vi.restoreAllMocks();
});
it("pinta o primeiro quadro após loadeddata sem exigir reprodução, gesto ou canplay", async () => {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: vi.fn().mockResolvedValue([{}]) },
  });
  const context = { clearRect: vi.fn() } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const item = {
    id: "1",
    name: "Sintético.webm",
    folder: "sintético",
    size: 100,
    status: "ready" as const,
    metadata: {
      duration: 2,
      width: 160,
      height: 90,
      aspect_ratio: 16 / 9,
      orientation: "Horizontal",
      fps: 25,
      codec: "vp8",
      size: 100,
      has_audio: false,
      rotation: 0,
    },
  };
  const client: LibraryClient = {
    available: true,
    diagnostic: vi.fn(async () => ({ available: true, message: "Sintético" })),
    beginImport: vi.fn(async () => false),
    importNext: vi.fn(async () => ({
      entries: [],
      errors: [],
      duplicates: 0,
      skipped: 0,
      done: true,
    })),
    analyze: vi.fn(async () => item.metadata),
    remove: vi.fn(async () => {}),
    preview: () => "http://media.localhost/1",
  };
  render(
    <Preview
      item={item}
      config={defaultComposition()}
      assets={{}}
      client={client}
      artwork={{
        available: true,
        importImage: async () => null,
        url: () => "",
      }}
    />,
  );
  await screen.findByText("Carregando vídeo local…");
  const video = document.querySelector("video")!;
  Object.defineProperty(video, "readyState", { configurable: true, value: 2 });
  vi.mocked(paintScene).mockClear();
  fireEvent.loadedData(video);
  await waitFor(() =>
    expect(paintScene).toHaveBeenLastCalledWith(
      context,
      expect.anything(),
      video,
      {},
    ),
  );
  expect(screen.getByRole("button", { name: "Reproduzir" })).toBeEnabled();
  expect(client.analyze).not.toHaveBeenCalled();
  expect(client.beginImport).not.toHaveBeenCalled();
});
