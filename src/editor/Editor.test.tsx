import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App";
import type { LibraryClient, Metadata } from "../library/types";
import type { ArtworkClient, Composition } from "./model";
import { useEditor } from "./useEditor";
import { renderHook } from "@testing-library/react";
vi.mock("./Preview", () => ({
  Preview: ({
    config,
    item,
  }: {
    config: Composition;
    item: { name: string };
  }) => (
    <div data-testid="editor-test-preview">
      {item.name} · fundo {config.background} · título {config.texts[0]?.text} ·
      logos {config.images.length}
    </div>
  ),
}));
const metadata: Metadata = {
  duration: 2,
  width: 320,
  height: 180,
  aspect_ratio: 16 / 9,
  orientation: "Horizontal",
  fps: 25,
  codec: "mpeg4",
  size: 1000,
  has_audio: false,
  rotation: 0,
};
const artwork = (): ArtworkClient => ({
  available: true,
  importImage: vi.fn(async () => ({
    id: "art-1",
    name: "logo próprio.png",
    width: 200,
    height: 100,
    size: 100,
    mime: "image/png" as const,
  })),
  url: (id) => `http://artwork.localhost/${id}`,
});
function library(): LibraryClient {
  return {
    available: true,
    diagnostic: async () => ({ available: true, message: "ffprobe test" }),
    beginImport: async () => true,
    importNext: async () => ({
      entries: [
        { id: "1", name: "horizontal.mp4", folder: "Sintéticos", size: 1000 },
        { id: "2", name: "vertical.mp4", folder: "Sintéticos", size: 1000 },
        { id: "3", name: "ausente.mp4", folder: "Sintéticos", size: 1 },
      ],
      errors: [],
      duplicates: 0,
      skipped: 0,
      done: true,
    }),
    analyze: async (id) => {
      if (id === "3") throw new Error("Arquivo ausente");
      return id === "2"
        ? { ...metadata, width: 180, height: 320, aspect_ratio: 9 / 16 }
        : metadata;
    },
    remove: async () => {},
    preview: (id) => `http://media.localhost/${id}`,
  };
}
async function setup(art = artwork()) {
  const client = library();
  render(<App client={client} artworkClient={art} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Importar vídeos" }),
  );
  await waitFor(() => expect(screen.getByText("2 analisados")).toBeVisible());
  await userEvent.click(screen.getByRole("button", { name: "Estúdio" }));
  return { client, art };
}
describe("editor de lote", () => {
  it("navega por mídias diferentes, mantém ajustes e aplica somente à seleção", async () => {
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Textos" }));
    await userEvent.type(
      screen.getByLabelText("Título superior"),
      "MINHA SÉRIE",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Visualizar vertical.mp4" }),
    );
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "MINHA SÉRIE",
    );
    await userEvent.click(screen.getByLabelText("Selecionar vertical.mp4"));
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar a 1 selecionados" }),
    );
    expect(
      screen.getByText(
        "Este vídeo ainda não tem composição aplicada · exibição padrão",
      ),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Visualizar horizontal.mp4" }),
    );
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "MINHA SÉRIE",
    );
    expect(
      screen.getByRole("button", { name: "Visualizar ausente.mp4" }),
    ).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Biblioteca" }));
    await userEvent.click(screen.getByRole("button", { name: "Estúdio" }));
    await userEvent.click(screen.getByRole("button", { name: "Textos" }));
    expect(screen.getByLabelText("Título superior")).toHaveValue("MINHA SÉRIE");
  });
  it("adiciona imagem autorizada, desfaz/refaz e restaura sem alterar composições aplicadas", async () => {
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Imagens" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar imagem local" }),
    );
    await waitFor(() =>
      expect(screen.getByText("logo próprio.png")).toBeVisible(),
    );
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "logos 1",
    );
    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "logos 0",
    );
    await userEvent.click(screen.getByRole("button", { name: "Refazer" }));
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "logos 1",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar a 2 selecionados" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Restaurar ajustes" }),
    );
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "logos 0",
    );
    await userEvent.click(screen.getByRole("button", { name: "Aplicado" }));
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "logos 1",
    );
  });
  it("cancelamento e erro de imagem não criam camadas fictícias", async () => {
    const art = artwork();
    art.importImage = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error("Imagem removida"));
    await setup(art);
    await userEvent.click(screen.getByRole("button", { name: "Imagens" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar imagem local" }),
    );
    await waitFor(() =>
      expect(screen.getByText("Seleção de imagem cancelada.")).toBeVisible(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Adicionar imagem local" }),
    );
    await waitFor(() =>
      expect(screen.getByText("Imagem removida")).toBeVisible(),
    );
    expect(screen.getByTestId("editor-test-preview")).toHaveTextContent(
      "logos 0",
    );
  });
  it("preserva seleção durante nova análise e desautoriza removidos", async () => {
    const initial = [
      {
        id: "1",
        name: "a.mp4",
        folder: "",
        size: 1,
        status: "ready" as const,
        metadata,
      },
    ];
    const art = artwork();
    const { result, rerender } = renderHook(
      ({ items }) => useEditor(items, art),
      { initialProps: { items: initial as import("../library/types").Item[] } },
    );
    await waitFor(() => expect(result.current.selected.has("1")).toBe(true));
    act(() => result.current.applySelected());
    rerender({ items: [{ ...initial[0], status: "analyzing" }] });
    rerender({ items: initial });
    expect(result.current.selected.has("1")).toBe(true);
    rerender({ items: [] });
    await waitFor(() => expect(result.current.selectedIds).toHaveLength(0));
    expect(result.current.active).toBeUndefined();
  });
});
