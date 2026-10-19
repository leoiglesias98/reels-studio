import { useCallback, useEffect, useRef, useState } from "react";
import type { EditorState } from "../editor/useEditor";
import type { LibraryState } from "../library/useLibrary";
import { errorMessage } from "../library/types";
import { validateArtwork, validateComposition } from "../editor/model";
import type { Loaded, ModelSummary, PresetClient, SessionBody } from "./client";
export function validateSession(value: unknown): SessionBody {
  if (!value || typeof value !== "object") throw new Error("Sessão inválida.");
  const v = value as SessionBody;
  if (v.version !== 1)
    throw new Error("Versão de sessão não suportada; dados preservados.");
  if (
    !v.applied ||
    typeof v.applied !== "object" ||
    Array.isArray(v.applied) ||
    !Array.isArray(v.selected) ||
    v.selected.some((id) => typeof id !== "string" || !/^\d+$/.test(id)) ||
    (v.activeId !== null &&
      (typeof v.activeId !== "string" || !/^\d+$/.test(v.activeId)))
  )
    throw new Error("Sessão inválida.");
  const applied: SessionBody["applied"] = {};
  for (const [id, c] of Object.entries(v.applied)) {
    if (!/^\d+$/.test(id)) throw new Error("ID de sessão inválido.");
    applied[id] = validateComposition(c);
  }
  return {
    version: 1,
    draft: validateComposition(v.draft),
    applied,
    selected: [...new Set(v.selected)],
    activeId: v.activeId,
  };
}
export function validateName(name: string): string {
  const clean = name.trim();
  if (
    !clean ||
    [...clean].length > 80 ||
    [...clean].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
  )
    throw new Error("Nomeie o modelo com 1 a 80 caracteres, sem controles.");
  return clean;
}
export function usePresets(
  editor: EditorState,
  library: LibraryState,
  client: PresetClient,
) {
  const [models, setModels] = useState<ModelSummary[]>([]);
  const [initializing, setInitializing] = useState(client.available);
  const [sessionChoice, setSessionChoice] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saveStatus, setSaveStatus] = useState("Sessão ainda não gravada");
  const [open, setOpen] = useState(false);
  const [activeModel, setActiveModel] = useState<ModelSummary | null>(null);
  const operation = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const lastSaved = useRef("");
  const generation = useRef(0);
  const latest = useRef({ editor, library });
  latest.current = { editor, library };
  const body: SessionBody = {
    version: 1,
    ...editor.history.current,
    selected: [...editor.selected],
    activeId: editor.activeId,
  };
  // Catalog order is stable; metadata/progress changes need no new persistent composition.
  const signature = JSON.stringify({
    body,
    ids: library.items.map((i) => i.id),
  });
  const initialSignature = useRef(signature);
  const current = useRef({ body, signature });
  current.current = { body, signature };
  useEffect(() => {
    if (!client.available) return;
    let cancelled = false;
    client
      .request<{ models: ModelSummary[]; hasSession: boolean }>({ op: "list" })
      .then((result) => {
        if (cancelled) return;
        setModels(result.models);
        setSessionChoice(result.hasSession);
        setEnabled(!result.hasSession);
        lastSaved.current = initialSignature.current;
        setSaveStatus(
          result.hasSession
            ? "Sessão anterior disponível"
            : "Nenhuma sessão anterior",
        );
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client]);
  async function refresh() {
    const result = await client.request<{
      models: ModelSummary[];
      hasSession: boolean;
    }>({ op: "list" });
    setModels(result.models);
    return result.models;
  }
  const enqueueSave = useCallback(
    (snapshot: { body: SessionBody; signature: string }, force = false) => {
      const token = ++generation.current;
      setSaveStatus("Gravando sessão…");
      const promise = queue.current
        .catch(() => {})
        .then(async () => {
          if (!force && token !== generation.current) return;
          await client.request({ op: "save_session", body: snapshot.body });
          lastSaved.current = snapshot.signature;
          if (current.current.signature === snapshot.signature)
            setSaveStatus("Sessão salva neste computador");
          else setSaveStatus("Alterações aguardando gravação…");
        });
      queue.current = promise.catch((e) => {
        setSaveStatus("Falha ao salvar sessão");
        setError(errorMessage(e));
      });
      return promise;
    },
    [client],
  );
  useEffect(() => {
    if (
      !enabled ||
      initializing ||
      busy ||
      !client.available ||
      signature === lastSaved.current
    )
      return;
    setSaveStatus("Alterações aguardando gravação…");
    const timer = setTimeout(() => {
      void enqueueSave(current.current).catch(() => {});
    }, 700);
    return () => clearTimeout(timer);
  }, [signature, enabled, initializing, busy, client, enqueueSave]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (enabled && current.current.signature !== lastSaved.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [enabled]);
  useEffect(() => {
    if (!client.available || !client.guardClose) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    client
      .guardClose(async () => {
        if (operation.current) {
          setError("Aguarde a operação local antes de fechar.");
          throw new Error("Operação em andamento");
        }
        if (enabled && current.current.signature !== lastSaved.current) {
          await enqueueSave(current.current, true);
        } else {
          await queue.current;
        }
      })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch((e) =>
        setError(
          `Proteção ao fechar indisponível. Use Salvar sessão agora antes de sair. ${errorMessage(e)}`,
        ),
      );
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [client, enabled, enqueueSave]);
  async function run<T>(action: () => Promise<T>): Promise<T> {
    if (operation.current)
      throw new Error("Aguarde a operação local em andamento.");
    operation.current = true;
    setBusy(true);
    setError("");
    try {
      return await action();
    } catch (e) {
      setError(errorMessage(e));
      throw e;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }
  async function load(model: ModelSummary) {
    await run(async () => {
      const result = await client.request<Loaded>({ op: "load", id: model.id });
      latest.current.editor.loadComposition(
        result.body,
        result.assets.map(validateArtwork),
      );
      setActiveModel(model);
      setOpen(false);
      setMessage(
        `Modelo “${model.name}” em prévia. Confira no editor e aplique à seleção.`,
      );
    });
  }
  async function save(name: string, existing: ModelSummary | null) {
    return run(async () => {
      const summary = await client.request<ModelSummary>({
        op: "save",
        id: existing?.id ?? null,
        revision: existing?.revision ?? null,
        name: validateName(name),
        body: validateComposition(latest.current.editor.configuration),
      });
      await refresh();
      setActiveModel(summary);
      setMessage(`Modelo “${summary.name}” salvo localmente.`);
    });
  }
  async function manage(
    op: "rename" | "duplicate" | "delete",
    model: ModelSummary,
    name: string,
  ) {
    return run(async () => {
      await client.request(
        op === "delete"
          ? { op, id: model.id, revision: model.revision }
          : {
              op,
              id: model.id,
              revision: model.revision,
              name: validateName(name),
            },
      );
      const all = await refresh();
      setActiveModel((old) =>
        old ? (all.find((m) => m.id === old.id) ?? null) : null,
      );
      setMessage(
        op === "delete"
          ? "Modelo excluído. Composições já carregadas e arquivos originais preservados."
          : "Biblioteca de modelos atualizada.",
      );
    });
  }
  async function restore(previous = false) {
    return run(async () => {
      ++generation.current;
      await queue.current;
      const result = await client.request<Loaded>({
        op: "restore_session",
        previous,
      });
      const document = validateSession(result.body);
      const assets = result.assets.map(validateArtwork);
      const known = new Set(assets.map((a) => a.id));
      for (const config of [document.draft, ...Object.values(document.applied)])
        if (config.images.some((i) => !known.has(i.assetId)))
          throw new Error("Recurso da sessão ausente; dados preservados.");
      latest.current.library.hydrate(result.entries);
      latest.current.editor.hydrate(
        { draft: document.draft, applied: document.applied },
        assets,
        document.selected,
        document.activeId,
        result.entries.map((i) => i.id),
      );
      setSessionChoice(false);
      setEnabled(true);
      setSaveStatus("Sessão restaurada; vídeos aguardam análise");
      setMessage(
        [
          "Sessão restaurada. Use Analisar todos na Biblioteca.",
          ...result.warnings,
        ].join(" "),
      );
    });
  }
  return {
    models,
    initializing,
    sessionChoice,
    enabled,
    busy,
    error,
    message,
    saveStatus,
    open,
    setOpen,
    activeModel,
    client,
    load,
    save,
    manage,
    restore,
    startNew: () => {
      lastSaved.current = current.current.signature;
      setSessionChoice(false);
      setEnabled(true);
      setMessage(
        "Nova sessão em memória. A anterior permanece até sua próxima gravação, quando vira a cópia anterior.",
      );
    },
    saveSession: () => run(() => enqueueSave(current.current, true)),
    refresh: () => run(refresh),
  };
}
export type PresetState = ReturnType<typeof usePresets>;
