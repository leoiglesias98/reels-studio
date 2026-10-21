import { useRef, useState } from "react";
import { Dialog } from "../components/Dialog";
import { validateComposition } from "../editor/model";
import type { EditorState } from "../editor/useEditor";
import { errorMessage } from "../library/types";
import type { ExportClient, Policy, Selection } from "./client";
import { defaultNaming, namingPattern, previewFilename } from "./naming";
import type { Naming } from "./naming";
import { validatePattern } from "./client";
export function ExportDialog({
  ids,
  editor,
  client,
  close,
  queued,
}: {
  ids: string[];
  editor: EditorState;
  client: ExportClient;
  close(): void;
  queued(): void;
}) {
  const [source, setSource] = useState<"draft" | "applied">(editor.mode);
  const [naming, setNaming] = useState(defaultNaming);
  const [advanced, setAdvanced] = useState(false);
  const [customPattern, setCustomPattern] = useState("{nome}_reels_{indice}");
  let pattern = customPattern,
    namingError = "";
  try {
    if (!advanced) pattern = namingPattern(naming);
    else validatePattern(pattern);
  } catch (e) {
    namingError = errorMessage(e);
  }
  const updateNaming = (part: Partial<Naming>) => {
    setError("");
    setNaming((old) => ({ ...old, ...part }));
  };
  const [policy, setPolicy] = useState<Policy>("rename");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const [added, setAdded] = useState(0);
  async function pick() {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await client.pickDestination();
      if (result) setDestination(result.label);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  async function submit() {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError("");
    let count = 0;
    try {
      if (!destination) throw new Error("Escolha a pasta de destino.");
      if (namingError) throw new Error(namingError);
      validatePattern(pattern);
      const jobs: Selection[] = ids.map((id) => {
        const body =
          source === "draft"
            ? editor.draft
            : editor.history.current.applied[id];
        if (!body)
          throw new Error(
            "Há vídeos sem composição aplicada. Aplique no editor ou use a composição em edição.",
          );
        return { id, body: validateComposition(body) };
      });
      for (let i = 0; i < jobs.length; i += 64) {
        const result = await client.enqueue(
          jobs.slice(i, i + 64),
          pattern,
          policy,
          i + 1,
        );
        count += result.added;
        setAdded(count);
      }
      queued();
    } catch (e) {
      setError(
        `${errorMessage(e)}${count ? ` ${count} tarefa(s) já foram adicionadas e continuam na fila; feche e consulte a fila antes de reenviar.` : ""}`,
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog title={`Exportar ${ids.length} vídeo(s)`} busy={busy} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p>
          MP4 · H.264 / AAC · 30 FPS · um vídeo por vez. Originais preservados.
        </p>
        <label>
          Composição
          <select
            value={source}
            disabled={busy || added > 0}
            onChange={(e) => setSource(e.target.value as "draft" | "applied")}
          >
            <option value="draft">
              Composição em edição (inclui modelo carregado)
            </option>
            <option value="applied">Composição já aplicada a cada vídeo</option>
          </select>
        </label>
        <p className="muted">
          Para usar um modelo salvo, carregue-o em Meus modelos, confira a
          prévia e exporte. A configuração e as imagens são copiadas para a
          fila; mudanças posteriores no editor não alteram tarefas existentes.
        </p>
        <p>
          {source === "draft"
            ? `${editor.draft.canvas.width} × ${editor.draft.canvas.height} na composição em edição.`
            : "Cada vídeo usa seu canvas e composição já aplicada."}{" "}
          A saída normaliza o FPS para 30; não corta a duração ou a narração.
        </p>
        <label>
          Pasta de destino
          <input
            value={destination}
            readOnly
            placeholder="Escolha uma pasta local"
          />
        </label>
        <button
          type="button"
          className="secondary"
          disabled={busy || added > 0}
          onClick={() => void pick()}
        >
          Escolher pasta de destino
        </button>
        <fieldset className="naming-controls" disabled={busy || added > 0}>
          <legend>Organizar arquivos</legend>
          <label className="toggle-control">
            <input
              type="checkbox"
              checked={naming.numbered}
              onChange={(e) => updateNaming({ numbered: e.target.checked })}
              disabled={advanced}
            />
            Numeração ordenada
          </label>
          {!advanced && (
            <>
              <div className="naming-row">
                <label>
                  Formato da numeração
                  <select
                    value={naming.digits}
                    disabled={!naming.numbered}
                    onChange={(e) =>
                      updateNaming({ digits: Number(e.target.value) as 3 | 4 })
                    }
                  >
                    <option value={3}>001, 002, 003…</option>
                    <option value={4}>0001, 0002, 0003…</option>
                  </select>
                </label>
                <label>
                  Separador
                  <select
                    disabled={!naming.numbered}
                    value={naming.separator}
                    onChange={(e) =>
                      updateNaming({
                        separator: e.target.value as Naming["separator"],
                      })
                    }
                  >
                    <option value=" - ">001 - nome.mp4</option>
                    <option value="_">001_nome.mp4</option>
                  </select>
                </label>
              </div>
              <label>
                Nome dos arquivos
                <select
                  value={naming.base}
                  onChange={(e) =>
                    updateNaming({ base: e.target.value as Naming["base"] })
                  }
                >
                  <option value="original">Nome original</option>
                  <option value="custom">Título base personalizado</option>
                </select>
              </label>
              {naming.base === "custom" && (
                <label>
                  Título base
                  <input
                    value={naming.title}
                    maxLength={80}
                    onChange={(e) => updateNaming({ title: e.target.value })}
                  />
                </label>
              )}
              <label>
                Prefixo opcional
                <input
                  value={naming.prefix}
                  maxLength={30}
                  onChange={(e) => updateNaming({ prefix: e.target.value })}
                  placeholder="Ex.: campanha_"
                />
              </label>
            </>
          )}
          <label className="toggle-control">
            <input
              type="checkbox"
              checked={advanced}
              onChange={(e) => {
                setError("");
                setAdvanced(e.target.checked);
              }}
            />
            Usar padrão avançado
          </label>
          {advanced && (
            <label>
              Padrão de nomes
              <input
                value={customPattern}
                maxLength={140}
                onChange={(e) => {
                  setError("");
                  setCustomPattern(e.target.value);
                }}
                required
              />
            </label>
          )}
          <small>
            Ordem da seleção no lote; a numeração começa em 1 a cada envio
            completo. {"{ordem}"} usa 3 dígitos, {"{ordem4}"} usa 4;{" "}
            {"{indice}"} preserva o índice histórico da fila.
          </small>
          <div
            className="filename-preview"
            aria-label="Prévia dos nomes de saída"
          >
            <strong>Assim ficará na pasta</strong>
            {namingError ? (
              <p role="alert">{namingError}</p>
            ) : (
              <ol>
                {ids.slice(0, 3).map((id, i) => (
                  <li key={id}>
                    <code>
                      {previewFilename(
                        pattern,
                        editor.items.find((item) => item.id === id)?.name ??
                          "vídeo.mp4",
                        i + 1,
                      ).replaceAll("{indice}", "[índice da fila]")}
                    </code>
                  </li>
                ))}
              </ol>
            )}
            <small>
              Colisões seguem a política abaixo. Nomes reservados ou longos são
              recusados antes de gravar o envio.
            </small>
          </div>
        </fieldset>
        <label>
          Se o arquivo já existir
          <select
            value={policy}
            disabled={busy || added > 0}
            onChange={(e) => setPolicy(e.target.value as Policy)}
          >
            <option value="rename">Renomear automaticamente</option>
            <option value="skip">Pular arquivo</option>
            <option value="ask">Solicitar confirmação por arquivo</option>
          </select>
        </label>
        <p className="muted">
          CRF 20 · preset fast · CPU. Textos complexos sem suporte são recusados
          com diagnóstico. Discos precisam aceitar publicação por links físicos
          (NTFS no Windows).
        </p>
        {busy && (
          <p role="status">
            Preparando fila: {added} de {ids.length} adicionados…
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="model-actions">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={close}
          >
            Fechar
          </button>
          <button
            className="primary"
            disabled={busy || !destination || added > 0 || !!namingError}
          >
            {busy ? "Adicionando…" : "Iniciar exportação"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
