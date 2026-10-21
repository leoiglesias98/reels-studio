import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { ExportDialog } from "./ExportDialog";
import { Queue } from "./Queue";
import { useExport } from "./useExport";
import { useEditor } from "../editor/useEditor";
import type { ExportClient, Job, Selection, Status } from "./client";
import type { LibraryClient } from "../library/types";
vi.mock("../editor/Preview", () => ({
  Preview: () => <div>Prévia sintética</div>,
}));
const empty = (): Status => ({
  overview: {
    jobs: [],
    total: 0,
    finished: 0,
    waiting: 0,
    interrupted: 0,
    active: null,
  },
  error: null,
});
function client(): ExportClient {
  return {
    available: true,
    status: vi.fn(async () => empty()),
    diagnostic: vi.fn(async () => ({
      available: true,
      message: "FFmpeg sintético pronto",
    })),
    pickDestination: vi.fn(async () => ({ label: "Destino sintético" })),
    enqueue: vi.fn(async (jobs) => ({ added: jobs.length })),
    action: vi.fn(async () => {}),
  };
}
function DialogHarness({ api, ids }: { api: ExportClient; ids: string[] }) {
  const editor = useEditor([], {
    available: false,
    importImage: async () => null,
    url: () => "",
  });
  return (
    <ExportDialog
      ids={ids}
      editor={editor}
      client={api}
      close={() => {}}
      queued={() => {}}
    />
  );
}
function QueueHarness({ api }: { api: ExportClient }) {
  return <Queue state={useExport(api)} />;
}
describe("exportação local", () => {
  it("envia mais de 50 vídeos progressivamente e mantém snapshot validado", async () => {
    const api = client();
    render(
      <DialogHarness
        api={api}
        ids={Array.from({ length: 130 }, (_, i) => String(i))}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Escolher pasta de destino" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Iniciar exportação" }),
    );
    await waitFor(() => expect(api.enqueue).toHaveBeenCalledTimes(3));
    expect(vi.mocked(api.enqueue).mock.calls.map((c) => c[0].length)).toEqual([
      64, 64, 2,
    ]);
    expect(vi.mocked(api.enqueue).mock.calls.map((c) => c[3])).toEqual([
      1, 65, 129,
    ]);
    expect(vi.mocked(api.enqueue).mock.calls[0][0][0].body.canvas).toEqual({
      width: 1080,
      height: 1920,
    });
  });
  it("recusa composição aplicada ausente e entrada inválida sem enviar", async () => {
    const api = client();
    render(<DialogHarness api={api} ids={["1"]} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Escolher pasta de destino" }),
    );
    await userEvent.selectOptions(
      screen.getByLabelText("Composição"),
      "applied",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Iniciar exportação" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "sem composição aplicada",
    );
    expect(api.enqueue).not.toHaveBeenCalled();
    await userEvent.selectOptions(screen.getByLabelText("Composição"), "draft");
    await userEvent.click(screen.getByLabelText("Usar padrão avançado"));
    await userEvent.clear(screen.getByLabelText("Padrão de nomes"));
    await userEvent.type(screen.getByLabelText("Padrão de nomes"), "../escape");
    await userEvent.click(
      screen.getByRole("button", { name: "Iniciar exportação" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Nome inválido");
    expect(api.enqueue).not.toHaveBeenCalled();
  });
  it("informa envio parcial e impede reenviar silenciosamente", async () => {
    const api = client();
    vi.mocked(api.enqueue)
      .mockResolvedValueOnce({ added: 64 })
      .mockRejectedValueOnce(new Error("Sem espaço"));
    render(
      <DialogHarness
        api={api}
        ids={Array.from({ length: 65 }, (_, i) => String(i))}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Escolher pasta de destino" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Iniciar exportação" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "64 tarefa(s) já foram adicionadas",
    );
    expect(
      screen.getByRole("button", { name: "Iniciar exportação" }),
    ).toBeDisabled();
  });
  it("mostra progresso real, cancela, recupera e confirma substituição por revisão", async () => {
    const api = client();
    const base: Job = {
      id: 1,
      name: "fonte.mp4",
      output_name: "saida.mp4",
      state: "running",
      progress: 0.37,
      message: "Renderizando",
      revision: 2,
    };
    const status = empty();
    status.overview = {
      jobs: [
        base,
        { ...base, id: 2, state: "awaiting_confirmation", revision: 7 },
        { ...base, id: 3, state: "interrupted" },
      ],
      total: 3,
      finished: 0,
      waiting: 1,
      interrupted: 1,
      active: base,
    };
    vi.mocked(api.status).mockResolvedValue(status);
    render(<QueueHarness api={api} />);
    expect(await screen.findByText("37%")).toBeVisible();
    expect(
      screen.getByRole("progressbar", { name: "Progresso de fonte.mp4" }),
    ).toHaveAttribute("value", "0.37");
    await userEvent.click(
      screen.getByRole("button", { name: "Cancelar tarefa #1" }),
    );
    expect(api.action).toHaveBeenCalledWith({ op: "cancel", id: 1 });
    await userEvent.click(
      screen.getByRole("button", { name: "Reiniciar interrompidas do início" }),
    );
    expect(api.action).toHaveBeenCalledWith({ op: "retry_interrupted" });
    await userEvent.click(
      screen.getByRole("button", { name: "Revisar substituição #2" }),
    );
    expect(api.action).not.toHaveBeenCalledWith(
      expect.objectContaining({ op: "confirm_replace" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar substituição" }),
    );
    expect(api.action).toHaveBeenCalledWith({
      op: "confirm_replace",
      id: 2,
      revision: 7,
    });
  });
  it("exporta individualmente da biblioteca e compartilha a seleção do editor", async () => {
    const api = client();
    const media: LibraryClient = {
      available: true,
      diagnostic: async () => ({ available: true, message: "Sintético" }),
      beginImport: async () => true,
      importNext: async () => ({
        entries: [
          { id: "1", name: "Teste.mp4", folder: "Sintético", size: 100 },
        ],
        errors: [],
        duplicates: 0,
        skipped: 0,
        done: true,
      }),
      analyze: async () => ({
        duration: 1,
        width: 160,
        height: 90,
        aspect_ratio: 16 / 9,
        orientation: "Horizontal",
        fps: 24,
        codec: "h264",
        size: 100,
        has_audio: false,
        rotation: 0,
      }),
      remove: async () => {},
      preview: () => "",
    };
    render(<App client={media} exportsClient={api} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Importar vídeos" }),
    );
    await screen.findByText("1 analisados");
    expect(
      screen.getByLabelText("Selecionar Teste.mp4 para exportar"),
    ).toBeChecked();
    await userEvent.click(
      screen.getByRole("button", { name: "Exportar Teste.mp4" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Escolher pasta de destino" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Iniciar exportação" }),
    );
    await waitFor(() =>
      expect(api.enqueue).toHaveBeenCalledWith(
        [expect.objectContaining({ id: "1" })] as Selection[],
        "{ordem} - {nome}",
        "rename",
        1,
      ),
    );
    expect(
      await screen.findByRole("heading", { name: "Fila", level: 1 }),
    ).toBeVisible();
  });
});

describe("cancelamento do lote M5", () => {
  it("exige confirmação, permite manter a atual e envia um comando para todas as páginas", async () => {
    const api = client();
    const status = empty();
    status.overview.waiting = 80;
    status.overview.total = 81;
    status.overview.active = {
      id: 1,
      name: "Sintético",
      output_name: "out.mp4",
      state: "running",
      progress: 0.4,
      message: "",
      revision: 1,
    };
    api.status = vi.fn(async () => status);
    render(<QueueHarness api={api} />);
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Cancelar tudo",
      }),
    );
    expect(api.action).not.toHaveBeenCalled();
    const include = screen.getByRole("checkbox", {
      name: /Incluir a exportação/,
    });
    expect(include).not.toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(api.action).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("button", { name: "Cancelar tudo" }),
    );
    await userEvent.click(
      screen.getByRole("checkbox", { name: /Incluir a exportação/ }),
    );
    await userEvent.click(
      screen.getByRole("button", {
        name: "Confirmar cancelamento do lote",
      }),
    );
    await waitFor(() =>
      expect(api.action).toHaveBeenCalledWith({
        op: "cancel_all",
        confirm: true,
        include_running: true,
      }),
    );
    expect(api.action).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Encerramento solicitado/)).toBeVisible();
  });
});
