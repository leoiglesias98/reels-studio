import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { mergeEntries } from "./types";
import type { LibraryClient, Metadata } from "./types";
const metadata: Metadata = {
  duration: 65,
  width: 1920,
  height: 1080,
  aspect_ratio: 16 / 9,
  orientation: "Horizontal",
  fps: 29.97,
  codec: "h264",
  size: 123456,
  has_audio: true,
  rotation: 0,
};
function makeClient() {
  return {
    available: true,
    diagnostic: vi.fn(async () => ({
      available: true,
      message: "ffprobe version test",
    })),
    beginImport: vi.fn(async (folder: boolean) => Boolean(folder || !folder)),
    importNext: vi.fn(async () => ({
      entries: [
        {
          id: "1",
          name: "primeiro.mp4",
          folder: "C:\\Sinteticos",
          size: 123456,
        },
        { id: "2", name: "quebrado.mp4", folder: "C:\\Sinteticos", size: 3 },
      ],
      errors: [],
      duplicates: 1,
      skipped: 2,
      done: true,
    })),
    analyze: vi.fn(async (id: string) => {
      if (id === "2") throw new Error("Cabeçalho corrompido");
      return metadata;
    }),
    remove: vi.fn(async (id: string) => {
      void id;
    }),
    preview: vi.fn((id: string) => `http://media.localhost/${id}`),
  } satisfies LibraryClient;
}
async function openLibrary(client: LibraryClient) {
  render(<App client={client} />);
  await userEvent.click(screen.getByRole("button", { name: "Biblioteca" }));
}
describe("biblioteca local", () => {
  it("importa, analisa automaticamente, mantém erro por arquivo e remove somente da lista", async () => {
    const client = makeClient();
    await openLibrary(client);
    await userEvent.click(
      screen.getByRole("button", { name: "Importar vídeos" }),
    );
    await waitFor(() => expect(screen.getByText("1 analisados")).toBeVisible());
    expect(screen.getByText("Cabeçalho corrompido")).toBeVisible();
    await userEvent.click(
      screen.getByText("Diagnóstico e detalhes da importação"),
    );
    expect(screen.getByText(/1 repetidos/)).toBeVisible();
    expect(screen.getByText("1920 × 1080")).toBeVisible();
    expect(screen.getByText("29.97")).not.toBeVisible();
    await userEvent.click(screen.getAllByText("Informações técnicas")[0]);
    expect(screen.getByText("29.97")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Remover primeiro.mp4 da lista" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("primeiro.mp4")).not.toBeInTheDocument(),
    );
    expect(client.remove).toHaveBeenCalledWith("1");
    expect(
      screen.getByText("Removido da lista. O arquivo original foi preservado."),
    ).toBeVisible();
  });
  it("descobre mais de 50 arquivos progressivamente e pagina sem descartar entradas", async () => {
    const client = makeClient();
    const entries = Array.from({ length: 65 }, (_, index) => ({
      id: String(index),
      name: `video-${index}.mp4`,
      folder: "Sintéticos",
      size: 100,
    }));
    client.importNext
      .mockResolvedValueOnce({
        entries: entries.slice(0, 32),
        errors: [],
        duplicates: 0,
        skipped: 0,
        done: false,
      })
      .mockResolvedValueOnce({
        entries: entries.slice(32),
        errors: [],
        duplicates: 0,
        skipped: 0,
        done: true,
      });
    await openLibrary(client);
    await userEvent.click(screen.getByLabelText("Analisar ao importar"));
    await userEvent.click(
      screen.getByRole("button", { name: "Importar pasta" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/Página 1 de 3 · 65 vídeos/)).toBeVisible(),
    );
    expect(client.beginImport).toHaveBeenCalledWith(true);
    expect(client.importNext).toHaveBeenCalledTimes(2);
    expect(client.analyze).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("video-64.mp4")).toBeVisible();
    expect(screen.getAllByRole("article")).toHaveLength(17);
  });
  it("mostra progresso real enquanto aguarda a análise e mantém estado ao navegar", async () => {
    const client = makeClient();
    let complete!: (value: Metadata) => void;
    client.analyze.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    await openLibrary(client);
    await userEvent.click(
      screen.getByRole("button", { name: "Importar vídeos" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0"),
    );
    expect(screen.getByText("Analisando 0 de 2…")).toBeVisible();
    complete(metadata);
    await waitFor(() =>
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Fila" }));
    await userEvent.click(screen.getByRole("button", { name: "Biblioteca" }));
    expect(screen.getByText("primeiro.mp4")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: /Pré-visualizar primeiro/ }),
    );
    const preview = screen.getByRole("region", {
      name: "Prévia de primeiro.mp4",
    });
    expect(preview).toHaveFocus();
    expect(
      within(preview).getByLabelText("Vídeo primeiro.mp4"),
    ).toHaveAttribute("preload", "metadata");
    await userEvent.click(
      within(preview).getByRole("button", { name: "Fechar prévia" }),
    );
    expect(
      screen.getByRole("button", { name: /Pré-visualizar primeiro/ }),
    ).toHaveFocus();
  });
  it("permite importar sem FFprobe e repetir análise após instalar a ferramenta", async () => {
    const client = makeClient();
    client.diagnostic.mockResolvedValue({
      available: false,
      message: "FFprobe não encontrado",
    });
    await openLibrary(client);
    await userEvent.click(
      screen.getByRole("button", { name: "Importar vídeos" }),
    );
    await waitFor(() =>
      expect(
        screen.getByText(/Arquivos importados. Instale FFprobe/),
      ).toBeVisible(),
    );
    expect(client.analyze).not.toHaveBeenCalled();
    client.diagnostic.mockResolvedValue({
      available: true,
      message: "ffprobe version test",
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Analisar todos (2)" }),
    );
    await waitFor(() => expect(screen.getByText("1 analisados")).toBeVisible());
  });
  it("cancelamento e falha de seleção não inventam arquivos", async () => {
    const client = makeClient();
    client.beginImport
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error("Falha no seletor"));
    await openLibrary(client);
    await userEvent.click(
      screen.getByRole("button", { name: "Importar vídeos" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/Seleção cancelada/)).toBeVisible(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Importar pasta" }),
    );
    await waitFor(() =>
      expect(screen.getByText("Falha no seletor")).toBeVisible(),
    );
    expect(client.importNext).not.toHaveBeenCalled();
  });
  it("mescla registros sem duplicar IDs e preserva os resultados existentes", () => {
    const old = [
      {
        id: "1",
        name: "a.mp4",
        folder: "",
        size: 1,
        status: "ready" as const,
        metadata,
      },
    ];
    expect(
      mergeEntries(old, [
        old[0],
        { id: "2", name: "b.mp4", folder: "", size: 2 },
      ]),
    ).toHaveLength(2);
    expect(mergeEntries(old, [old[0]])[0].metadata).toBe(metadata);
  });
});
