import { useState } from "react";
import type { Item, LibraryClient } from "../library/types";
import { QueueSummary } from "../export/QueueSummary";
import type { ExportState } from "../export/useExport";
import type { QueueGroup } from "../export/client";
import { Layers } from "./Layers";
import { Controls } from "./Controls";
import { Preview } from "./Preview";
import type { EditorState } from "./useEditor";
export function Editor({
  items,
  client,
  state,
  onLibrary,
  exports,
  onQueue,
}: {
  items: Item[];
  client: LibraryClient;
  state: EditorState;
  onLibrary(): void;
  exports?: ExportState;
  onQueue?(group: QueueGroup): void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const filtered = items.filter((item) =>
    item.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  const maxPage = Math.max(0, Math.ceil(filtered.length / 20) - 1);
  const currentPage = Math.min(page, maxPage);
  const visible = filtered.slice(currentPage * 20, currentPage * 20 + 20);
  const eligible = items.filter(
    (item) => item.status === "ready" && item.metadata,
  );
  const appliedCount = eligible.filter(
    (item) => !!state.history.current.applied[item.id],
  ).length;
  return (
    <div
      className="editor"
      onKeyDown={(event) => {
        if (
          !(event.ctrlKey || event.metaKey) ||
          (event.target instanceof HTMLElement &&
            event.target.matches("input,textarea,select"))
        )
          return;
        if (event.key.toLowerCase() === "z") {
          event.preventDefault();
          if (event.shiftKey) state.redo();
          else state.undo();
        } else if (event.key.toLowerCase() === "y") {
          event.preventDefault();
          state.redo();
        }
      }}
    >
      <div className="editor-actionbar">
        <div>
          <span className="badge">CANVAS VERTICAL · 1080 × 1920</span>
          <p>
            {state.selectedIds.length} selecionados · {appliedCount} com
            composição aplicada
          </p>
        </div>
        <div className="editor-actions">
          <button
            className="secondary"
            disabled={!state.history.past.length}
            onClick={state.undo}
          >
            Desfazer
          </button>
          <button
            className="secondary"
            disabled={!state.history.future.length}
            onClick={state.redo}
          >
            Refazer
          </button>
          <button className="secondary" onClick={state.restore}>
            Restaurar ajustes
          </button>
          <button
            className="primary"
            disabled={!state.selectedIds.length}
            onClick={state.applySelected}
          >
            Aplicar a {state.selectedIds.length} selecionados
          </button>
        </div>
      </div>
      <div className="editor-feedback" role="status" aria-live="polite">
        {state.message ||
          "Ajuste a composição, confira os vídeos e aplique à seleção. Os arquivos originais não são alterados."}
      </div>
      <div className="editor-workspace">
        <Controls state={state} />
        <div className="editor-stage">
          <div className="preview-mode" aria-label="Modo de prévia">
            <button
              aria-pressed={state.mode === "draft"}
              onClick={() => state.setMode("draft")}
            >
              Em edição
            </button>
            <button
              aria-pressed={state.mode === "applied"}
              onClick={() => state.setMode("applied")}
            >
              Aplicado
            </button>
          </div>
          {state.active ? (
            <>
              <h2 className="active-clip" title={state.active.name}>
                {state.active.name}
              </h2>
              <p className="composition-state">
                {state.mode === "draft"
                  ? state.selected.has(state.active.id)
                    ? "Ajustes em edição · aplique para confirmar no lote"
                    : "Somente prévia · este vídeo está fora da seleção"
                  : state.history.current.applied[state.active.id]
                    ? "Composição aplicada a este vídeo"
                    : "Este vídeo ainda não tem composição aplicada · exibição padrão"}
              </p>
              <Preview
                item={state.active}
                config={state.configuration}
                assets={state.assets}
                client={client}
                artwork={state.artwork}
                onRelink={state.replaceImage}
                selected={state.selectedLayer}
                select={state.selectLayer}
                onChange={state.mode === "draft" ? state.change : undefined}
              />
            </>
          ) : (
            <div className="panel editor-empty">
              <h2>Selecione vídeos analisados</h2>
              <p>
                Importe e analise vídeos na Biblioteca para abrir uma prévia
                real. Arquivos pendentes ou com erro não recebem composição.
              </p>
              <button className="secondary" onClick={onLibrary}>
                Abrir Biblioteca
              </button>
            </div>
          )}
          <section className="studio-layers" aria-label="Camadas da composição">
            <div className="studio-layers-heading">
              <span className="eyebrow">COMPOSIÇÃO INTEIRA</span>
              <h2>Camadas</h2>
              <p>
                Ordem de desenho · todas as camadas acompanham a duração do
                vídeo.
              </p>
            </div>
            <Layers state={state} />
          </section>
          <p className="export-note">
            Confira a composição, salve seu estilo em Meus modelos e use
            Exportar selecionados. A fila recebe uma cópia dos ajustes;
            originais permanecem intactos.
          </p>
        </div>
        <section className="editor-batch" aria-label="Vídeos do lote">
          <h2>
            Vídeos do lote <span>{items.length}</span>
          </h2>
          <button className="link" onClick={onLibrary}>
            Abrir Biblioteca →
          </button>
          <p className="batch-scope">
            O estilo em edição é comum ao lote. Trocar o vídeo muda a prévia;
            Aplicar confirma nos selecionados.
          </p>
          <div className="batch-selection">
            <button className="link" onClick={state.selectAll}>
              Selecionar analisados
            </button>
            <button className="link" onClick={state.clearSelection}>
              Limpar seleção
            </button>
          </div>
          <label className="batch-search">
            Buscar no lote
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <div className="batch-clips">
            {visible.map((item) => {
              const ready = item.status === "ready" && !!item.metadata;
              return (
                <article
                  className={`batch-clip ${state.active?.id === item.id ? "active" : ""}`}
                  key={item.id}
                >
                  <label>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${item.name}`}
                      disabled={!ready}
                      checked={state.selected.has(item.id)}
                      onChange={() => state.toggle(item.id)}
                    />
                    <span className="sr-only">Incluir no lote</span>
                  </label>
                  <button
                    className="clip-select"
                    disabled={!ready}
                    onClick={() => state.setActiveId(item.id)}
                    aria-label={`Visualizar ${item.name}`}
                    aria-current={
                      state.active?.id === item.id ? "true" : undefined
                    }
                  >
                    <strong>{item.name}</strong>
                    <span>
                      {ready
                        ? `${item.metadata!.width} × ${item.metadata!.height}`
                        : item.status === "error"
                          ? "Erro na análise"
                          : "Análise pendente"}
                    </span>
                    <small>
                      {state.history.current.applied[item.id]
                        ? "Composição aplicada"
                        : "Sem composição aplicada"}
                    </small>
                  </button>
                </article>
              );
            })}
          </div>
          {maxPage > 0 && (
            <div className="batch-pagination">
              <button
                className="secondary"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
                aria-label="Página anterior do lote"
              >
                ←
              </button>
              <span>
                {currentPage + 1}/{maxPage + 1}
              </span>
              <button
                className="secondary"
                disabled={currentPage === maxPage}
                onClick={() => setPage(currentPage + 1)}
                aria-label="Próxima página do lote"
              >
                →
              </button>
            </div>
          )}
        </section>
      </div>
      {exports && onQueue && <QueueSummary state={exports} open={onQueue} />}
    </div>
  );
}
