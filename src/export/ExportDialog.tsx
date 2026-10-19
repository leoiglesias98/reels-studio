import { useRef, useState } from "react";
import { Dialog } from "../components/Dialog";
import { validateComposition } from "../editor/model";
import type { EditorState } from "../editor/useEditor";
import { errorMessage } from "../library/types";
import type { ExportClient, Policy, Selection } from "./client";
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
  const [pattern, setPattern] = useState("{nome}_reels_{indice}");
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
        <label>
          Padrão de nomes
          <input
            value={pattern}
            maxLength={140}
            disabled={busy || added > 0}
            onChange={(e) => setPattern(e.target.value)}
            required
          />
        </label>
        <p className="muted">
          Use {"{nome}"} e {"{indice}"}. A extensão .mp4 é acrescentada
          automaticamente.
        </p>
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
            disabled={busy || !destination || added > 0}
          >
            {busy ? "Adicionando…" : "Iniciar exportação"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
