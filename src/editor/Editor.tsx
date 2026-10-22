import { Thumbnail } from "../library/Thumbnail";
import { Icon } from "../components/Icon";
import { WorkspaceTools } from "../workspace/WorkspaceTools";
import { PanelResize } from "../workspace/PanelResize";
import type { WorkspaceState } from "../workspace/useWorkspace";
import type { ReactNode, CSSProperties } from "react";
import { useState, useRef } from "react";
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
  workspace,
  modelActions,
}: {
  modelActions?: ReactNode;
  workspace: WorkspaceState;
  items: Item[];
  client: LibraryClient;
  state: EditorState;
  onLibrary(): void;
  exports?: ExportState;
  onQueue?(group: QueueGroup): void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const prefs = workspace.preferences;
  const showBatch = prefs.batch && !prefs.focus,
    showProperties = prefs.properties && !prefs.focus;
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
          <span className="eyebrow">EDIÇÃO EM LOTE</span>
          <p>
            {state.selectedIds.length} selecionados · {appliedCount} com
            composição aplicada
          </p>
        </div>
        {modelActions}
        <WorkspaceTools state={workspace} />
        <div className="editor-actions">
          <button
            className="secondary"
            disabled={!state.history.past.length}
            aria-label="Desfazer"
            title="Desfazer · Ctrl + Z"
            onClick={state.undo}
          >
            <Icon name="undo" />
          </button>
          <button
            className="secondary"
            disabled={!state.history.future.length}
            aria-label="Refazer"
            title="Refazer · Ctrl + Shift + Z"
            onClick={state.redo}
          >
            <Icon name="redo" />
          </button>
          <button
            className="secondary"
            aria-label="Restaurar ajustes"
            title="Restaurar ajustes em edição; snapshots aplicados são preservados"
            onClick={state.restore}
          >
            <Icon name="reset" />
          </button>
          <button
            className="primary"
            disabled={!state.selectedIds.length}
            onClick={state.applySelected}
          >
            <Icon name="apply" /> Aplicar a {state.selectedIds.length}{" "}
            selecionados
          </button>
        </div>
      </div>
      <div className="editor-feedback" role="status" aria-live="polite">
        {state.message}
      </div>
      <div
        className="editor-workspace"
        ref={root}
        data-batch={showBatch}
        data-properties={showProperties}
        data-focus={prefs.focus}
        style={
          {
            "--batch-width": `${prefs.batchWidth}px`,
            "--properties-width": `${prefs.propertiesWidth}px`,
          } as CSSProperties
        }
      >
        <div
          id="studio-properties"
          className="workspace-properties"
          hidden={!showProperties}
        >
          <Controls state={state} />
        </div>
        {showBatch && (
          <PanelResize
            side="batch"
            width={prefs.batchWidth}
            root={root}
            commit={(batchWidth) => workspace.update({ batchWidth })}
          />
        )}
        {showProperties && (
          <PanelResize
            side="properties"
            width={prefs.propertiesWidth}
            root={root}
            commit={(propertiesWidth) => workspace.update({ propertiesWidth })}
          />
        )}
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
                focused={prefs.focus}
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
              <fieldset
                className="canvas-context"
                disabled={state.mode !== "draft"}
                aria-label="Ações do elemento selecionado"
              >
                <Layers state={state} part="actions" />
              </fieldset>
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
        </div>
        <section
          id="studio-batch"
          className="editor-batch"
          aria-label="Vídeos do lote"
          hidden={!showBatch}
        >
          <h2>
            Vídeos do lote <span>{items.length}</span>
          </h2>
          <button className="link" onClick={onLibrary}>
            Abrir Biblioteca →
          </button>
          <p className="batch-scope">Troque a prévia. Mantenha o estilo.</p>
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
              placeholder="Nome do vídeo…"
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
                  <Thumbnail
                    id={item.id}
                    name={item.name}
                    client={client}
                    ready={!!ready}
                    small
                  />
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
          <section className="studio-layers" aria-label="Camadas da composição">
            <div className="studio-layers-heading">
              <h2>Camadas</h2>
              <span>Composição inteira</span>
            </div>
            <Layers state={state} part="list" />
          </section>
        </section>
      </div>
      {exports && onQueue && <QueueSummary state={exports} open={onQueue} />}
    </div>
  );
}
