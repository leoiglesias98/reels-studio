import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { App } from "../App";
import type { LibraryClient } from "../library/types";
import type { Composition } from "../editor/model";
import { reconcileLayers, defaultComposition } from "../editor/model";
import type {
  Loaded,
  ModelSummary,
  PresetClient,
  Request,
  SessionBody,
} from "./client";
import { validateName, validateSession } from "./usePresets";
import fixture from "../../tests/fixtures/composition-v1.json";
vi.mock("../editor/Preview", () => ({
  Preview: ({ config }: { config: Composition }) => (
    <div data-testid="preset-preview">
      {config.texts[0]?.text} / {config.background}
    </div>
  ),
}));
function memory() {
  const models = new Map<
    number,
    { summary: ModelSummary; body: Composition }
  >();
  let next = 1;
  let session: SessionBody | null = null;
  let fail = false;
  let close: (() => Promise<void>) | undefined;
  const calls: Request[] = [];
  const library: LibraryClient = {
    available: true,
    diagnostic: async () => ({ available: true, message: "FFprobe" }),
    beginImport: async () => true,
    importNext: async () => ({
      entries: [{ id: "1", name: "synthetic.mp4", folder: "test", size: 100 }],
      duplicates: 0,
      skipped: 0,
      errors: [],
      done: true,
    }),
    analyze: async () => ({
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
    }),
    remove: async () => {},
    preview: (id) => id,
  };
  const client: PresetClient = {
    available: true,
    guardClose: async (save) => {
      close = save;
      return () => {
        close = undefined;
      };
    },
    request: async <T,>(r: Request) => {
      calls.push(structuredClone(r));
      if (fail)
        throw new Error(
          "Falha de gravação simulada; dados anteriores preservados.",
        );
      let result: unknown = null;
      if (r.op === "list")
        result = {
          models: [...models.values()].map((m) => m.summary),
          hasSession: !!session,
        };
      if (r.op === "save") {
        const id = r.id ?? next++;
        const old = models.get(id);
        if (r.id && old?.summary.revision !== r.revision)
          throw new Error("Conflito de revisão; recarregue.");
        const summary = {
          id,
          name: r.name,
          revision: (old?.summary.revision ?? 0) + 1,
          updated: 0,
        };
        models.set(id, { summary, body: structuredClone(r.body) });
        result = summary;
      }
      if (r.op === "load") {
        const model = models.get(r.id);
        if (!model) throw new Error("Modelo incompatível ou ausente.");
        result = {
          body: structuredClone(model.body),
          assets: [],
          entries: [],
          warnings: [],
        } satisfies Loaded;
      }
      if (r.op === "rename" || r.op === "duplicate" || r.op === "delete") {
        const old = models.get(r.id)!;
        if (old.summary.revision !== r.revision)
          throw new Error("Conflito de revisão; recarregue.");
        if (r.op === "delete") models.delete(r.id);
        if (r.op === "rename")
          old.summary = {
            ...old.summary,
            name: r.name,
            revision: old.summary.revision + 1,
          };
        if (r.op === "duplicate") {
          const id = next++;
          models.set(id, {
            summary: { ...old.summary, id, name: r.name, revision: 1 },
            body: structuredClone(old.body),
          });
        }
      }
      if (r.op === "save_session") session = structuredClone(r.body);
      if (r.op === "restore_session")
        result = {
          body: structuredClone(session),
          assets: [],
          entries: [
            { id: "1", name: "synthetic.mp4", folder: "test", size: 100 },
          ],
          warnings: [],
        } satisfies Loaded;
      return result as T;
    },
  };
  return {
    client,
    library,
    models,
    calls,
    getSession: () => session,
    setFail: (v: boolean) => {
      fail = v;
    },
    close: async () => {
      await close?.();
    },
  };
}
async function imported(db: ReturnType<typeof memory>) {
  render(<App client={db.library} presetsClient={db.client} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Importar vídeos" }),
  );
  await screen.findByText(
    "Análise concluída. Consulte os resultados e os erros por arquivo.",
  );
  await userEvent.click(screen.getByRole("button", { name: "Estúdio" }));
  await screen.findByTestId("preset-preview");
}
async function openModels() {
  const trigger = screen.queryByRole("button", { name: /Abrir modelos/ });
  if (trigger) await userEvent.click(trigger);
}
async function title(value: string) {
  await userEvent.click(screen.getByRole("button", { name: "Textos" }));
  const field = screen.getByRole("textbox", { name: "Título superior" });
  await userEvent.clear(field);
  await userEvent.type(field, value);
}
async function saveNew(name: string) {
  await userEvent.click(screen.getByRole("button", { name: "Salvar modelo" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.type(
    within(dialog).getByRole("textbox", { name: "Nome do modelo" }),
    name,
  );
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Salvar modelo" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}
describe("modelos e sessão", () => {
  it("valida nomes, sessão e fixture compartilhada sem paths ou versão inventada", () => {
    expect(validateName("  Minha marca  ")).toBe("Minha marca");
    for (const n of [" ", "a\nb", "x".repeat(81)])
      expect(() => validateName(n)).toThrow();
    const session = {
      version: 1,
      draft: fixture,
      applied: { "1": fixture },
      selected: ["1", "1"],
      activeId: "1",
    };
    expect(validateSession(session).selected).toEqual(["1"]);
    expect(() => validateSession({ ...session, version: 0 })).toThrow(/Versão/);
    expect(() => validateSession({ ...session, selected: ["../x"] })).toThrow();
    expect(() =>
      validateSession({ ...session, draft: { ...fixture, version: 9 } }),
    ).toThrow();
  });
  it("cria, busca, duplica, renomeia e só exclui com confirmação", async () => {
    const db = memory();
    await imported(db);
    await title("Estilo da marca");
    await saveNew("Marca própria");
    expect(db.models.get(1)!.body.texts[0].text).toBe("Estilo da marca");
    await openModels();
    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar modelos" }),
      "inexistente",
    );
    expect(screen.getByText("Nenhum resultado")).toBeVisible();
    await userEvent.clear(
      screen.getByRole("searchbox", { name: "Buscar modelos" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Duplicar" }));
    let dialog = screen.getByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Salvar modelo" }),
    );
    await waitFor(() => expect(db.models.size).toBe(2));
    const card = screen
      .getByRole("heading", { name: "Marca própria — cópia" })
      .closest("article")!;
    await userEvent.click(
      within(card).getByRole("button", { name: "Renomear" }),
    );
    dialog = screen.getByRole("dialog");
    await userEvent.clear(within(dialog).getByRole("textbox"));
    await userEvent.type(within(dialog).getByRole("textbox"), "Renomeado");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Salvar modelo" }),
    );
    await screen.findByRole("heading", { name: "Renomeado" });
    const renamed = screen
      .getByRole("heading", { name: "Renomeado" })
      .closest("article")!;
    await userEvent.click(
      within(renamed).getByRole("button", { name: "Excluir" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(db.models.size).toBe(2);
    await userEvent.click(
      within(renamed).getByRole("button", { name: "Excluir" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar exclusão" }),
    );
    await waitFor(() => expect(db.models.size).toBe(1));
  });
  it("pré-visualiza sem aplicar e atualiza só com confirmação/revisão válida", async () => {
    const db = memory();
    await imported(db);
    await title("Original");
    await saveNew("Estilo");
    await title("Novo");
    await openModels();
    await userEvent.click(
      screen.getByRole("button", { name: "Atualizar modelo existente" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(db.models.get(1)!.body.texts[0].text).toBe("Original");
    await openModels();
    await userEvent.click(
      screen.getByRole("button", { name: "Pré-visualizar no editor" }),
    );
    expect(screen.getByTestId("preset-preview")).toHaveTextContent("Original");
    expect(
      screen.getByText("1 selecionados · 0 com composição aplicada"),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar a 1 selecionados" }),
    );
    expect(
      screen.getByText("1 selecionados · 1 com composição aplicada"),
    ).toBeVisible();
    await title("Revisado");
    await openModels();
    await userEvent.click(
      screen.getByRole("button", { name: "Atualizar modelo existente" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar atualização" }),
    );
    await waitFor(() => expect(db.models.get(1)!.summary.revision).toBe(2));
    db.models.get(1)!.summary = { ...db.models.get(1)!.summary, revision: 3 };
    await title("Conflito");
    await openModels();
    await userEvent.click(
      screen.getByRole("button", { name: "Atualizar modelo existente" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar atualização" }),
    );
    await screen.findAllByText("Conflito de revisão; recarregue.");
    expect(db.models.get(1)!.body.texts[0].text).toBe("Revisado");
  });
  it("grava ao fechar e restaura após reabertura, sem substituir antes da escolha", async () => {
    const db = memory();
    await imported(db);
    await title("Sobrevive ao fechamento");
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar a 1 selecionados" }),
    );
    await act(() => db.close());
    expect(db.getSession()!.draft.texts[0].text).toBe(
      "Sobrevive ao fechamento",
    );
    // Real browser IPC and SQLite are covered separately; here the same durable contract crosses mounts.
    const { cleanup } = await import("@testing-library/react");
    cleanup();
    render(<App client={db.library} presetsClient={db.client} />);
    await screen.findByRole("button", { name: "Restaurar última sessão" });
    expect(db.getSession()!.draft.texts[0].text).toBe(
      "Sobrevive ao fechamento",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Restaurar última sessão" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Biblioteca" }));
    await userEvent.click(
      screen.getByRole("button", { name: /Analisar todos/ }),
    );
    await screen.findByText(
      "Análise concluída. Consulte os resultados e os erros por arquivo.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Estúdio" }));
    expect(screen.getByTestId("preset-preview")).toHaveTextContent(
      "Sobrevive ao fechamento",
    );
  });
  it("mostra erro de gravação, mantém estado editável e permite tentar novamente", async () => {
    const db = memory();
    await imported(db);
    await title("Não perder");
    db.setFail(true);
    await userEvent.click(
      screen.getByRole("button", { name: "Salvar sessão agora" }),
    );
    await screen.findByText("Falha ao salvar sessão");
    expect(screen.getByTestId("preset-preview")).toHaveTextContent(
      "Não perder",
    );
    db.setFail(false);
    await userEvent.click(
      screen.getByRole("button", { name: "Salvar sessão agora" }),
    );
    await screen.findByText("Sessão salva neste computador");
    expect(db.getSession()!.draft.texts[0].text).toBe("Não perder");
  });
  it("preserva rascunho se o modelo carregado for incompatível ou tiver recurso ausente", async () => {
    const db = memory();
    await imported(db);
    await title("Atual");
    await saveNew("Quebrado");
    db.models.get(1)!.body = reconcileLayers({
      ...defaultComposition(),
      images: [
        { id: "logo", assetId: "art-99", x: 0, y: 0, width: 0.2, opacity: 1 },
      ],
    });
    await openModels();
    await userEvent.click(
      screen.getByRole("button", { name: "Pré-visualizar no editor" }),
    );
    await screen.findByText("Imagem do modelo ausente.");
    expect(screen.getByTestId("preset-preview")).toHaveTextContent("Atual");
  });
  it("grava automaticamente o estado alterado após o debounce", async () => {
    const db = memory();
    await imported(db);
    await title("Automático");
    await waitFor(
      () => expect(db.getSession()?.draft.texts[0].text).toBe("Automático"),
      { timeout: 2500 },
    );
    expect(db.calls.some((r) => r.op === "save_session")).toBe(true);
  });
});
