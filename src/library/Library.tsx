import { Thumbnail } from "./Thumbnail";
import type { ReactNode } from "react";
import { Icon } from "../components/Icon";
import { useEffect, useRef, useState } from "react";
import { formatDuration, formatSize } from "./types";
import type { LibraryState } from "./useLibrary";
const labels = {
  pending: "Pendente",
  analyzing: "Analisando",
  ready: "Analisado",
  error: "Erro",
};
export function Library({
  state,
  selection,
  toggle,
  exportVideo,
  canExport = false,
  actions,
}: {
  actions?: ReactNode;
  state: LibraryState;
  selection?: Set<string>;
  toggle?(id: string): void;
  exportVideo?(id: string): void;
  canExport?: boolean;
}) {
  const { items, busy, diagnostic, client, selected, setSelected } = state;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [previewError, setPreviewError] = useState(false);
  const previewRef = useRef<HTMLElement>(null);
  const previewOpener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (selected) {
      previewRef.current?.focus();
      previewRef.current?.scrollIntoView?.({
        block: "start",
        behavior: "smooth",
      });
    }
  }, [selected]);
  const filtered = items.filter(
    (item) =>
      item.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()) &&
      (filter === "all" || item.status === filter),
  );
  const maxPage = Math.max(0, Math.ceil(filtered.length / 24) - 1);
  const currentPage = Math.min(page, maxPage);
  const visible = filtered.slice(currentPage * 24, currentPage * 24 + 24);
  const selectedItem = items.find((item) => item.id === selected);
  const pending = items.length;
  return (
    <div className="library">
      {!client.available && (
        <div className="notice">
          Prévia web da interface. Abra o aplicativo desktop para selecionar e
          analisar seus vídeos locais.
        </div>
      )}
      <div className="library-toolbar">
        <button
          className="primary"
          disabled={!client.available || !!busy}
          onClick={() => void state.importVideos(false)}
        >
          <Icon name="import" /> Importar vídeos
        </button>
        <button
          className="secondary"
          disabled={!client.available || !!busy}
          onClick={() => void state.importVideos(true)}
        >
          <Icon name="folder" /> Importar pasta
        </button>
        <button
          className="secondary"
          disabled={!client.available || !!busy || !pending}
          onClick={() => void state.analyzeAll()}
        >
          Analisar todos{pending ? ` (${pending})` : ""}
        </button>
        <label className="auto">
          <input
            type="checkbox"
            checked={state.autoAnalyze}
            disabled={!!busy}
            onChange={(event) => state.setAutoAnalyze(event.target.checked)}
          />{" "}
          Analisar ao importar
        </label>
      </div>
      <div className="library-summary">
        <span>
          <strong>{items.length}</strong> vídeos na lista
        </span>
        <span>
          {items.filter((i) => i.status === "ready").length} analisados
        </span>
        <span>{items.filter((i) => i.status === "error").length} com erro</span>
        <span>Originais preservados</span>
      </div>
      <details
        className="library-diagnostics"
        open={diagnostic ? !diagnostic.available : undefined}
      >
        <summary>Diagnóstico e detalhes da importação</summary>
        <div
          className={`probe-diagnostic ${diagnostic?.available ? "available" : ""}`}
        >
          <span>
            {!client.available
              ? "FFprobe: disponível somente no desktop"
              : !diagnostic
                ? "Verificando FFprobe…"
                : diagnostic.available
                  ? `FFprobe pronto · ${diagnostic.message}`
                  : diagnostic.message}
          </span>
          {client.available && (
            <button
              className="link"
              disabled={!!busy}
              onClick={() => void state.refreshDiagnostic()}
            >
              Verificar novamente
            </button>
          )}
        </div>
        <p className="import-summary">
          Última seleção: {state.importStats.added} novos ·{" "}
          {state.importStats.duplicates} repetidos · {state.importStats.skipped}{" "}
          ignorados · {state.importStats.errors} falhas de importação
        </p>
      </details>
      <div className="operation-status" role="status" aria-live="polite">
        {busy === "analyze"
          ? `Analisando ${state.progress.done} de ${state.progress.total}…`
          : state.message}
      </div>
      {busy === "analyze" && (
        <progress
          aria-label="Progresso da análise"
          max={state.progress.total || 1}
          value={state.progress.done}
        />
      )}
      {state.importErrors.length > 0 && (
        <details className="notice">
          <summary>
            Falhas na importação (últimas {state.importErrors.length})
          </summary>
          <ul>
            {state.importErrors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="library-filters">
        <label>
          Buscar vídeo
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Nome do arquivo"
          />
        </label>
        <label>
          Status
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">Todos</option>
            {Object.entries(labels).map(([key, value]) => (
              <option key={key} value={key}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="library-bulk-actions">{actions}</div>
      {!items.length ? (
        <div className="panel library-empty">
          <div className="empty-icon" aria-hidden="true">
            <Icon name="Biblioteca" />
          </div>
          <h2>Sua biblioteca está vazia</h2>
          <p>
            Selecione arquivos ou uma pasta inteira. A descoberta é progressiva,
            sem limite artificial de vídeos.
          </p>
          <p>
            MP4, MOV, MKV, WebM e outros contêineres locais. Cada arquivo terá
            seu próprio resultado de análise.
          </p>
        </div>
      ) : !visible.length ? (
        <p>Nenhum vídeo corresponde aos filtros.</p>
      ) : (
        <div className="media-grid">
          {visible.map((item) => (
            <article
              className="media-card"
              key={item.id}
              data-selected={selection?.has(item.id) ?? false}
            >
              <div className="media-art">
                <Thumbnail
                  id={item.id}
                  name={item.name}
                  client={client}
                  ready={item.status === "ready"}
                />
                {item.metadata && (
                  <span className="thumbnail-duration">
                    {formatDuration(item.metadata.duration)}
                  </span>
                )}
                <span className={`status status-${item.status}`}>
                  {labels[item.status]}
                </span>
              </div>
              {toggle && (
                <label className="video-select">
                  <input
                    type="checkbox"
                    checked={selection?.has(item.id) ?? false}
                    disabled={item.status !== "ready"}
                    onChange={() => toggle(item.id)}
                    aria-label={`Selecionar ${item.name} para exportar`}
                  />{" "}
                  <span className="sr-only">Selecionar para exportar</span>
                </label>
              )}
              <h2 title={item.name}>{item.name}</h2>

              <span className="file-size">{formatSize(item.size)}</span>
              {item.metadata && (
                <div className="media-facts">
                  <span>{formatDuration(item.metadata.duration)}</span>
                  <span>
                    {item.metadata.width} × {item.metadata.height}
                  </span>
                  <span>{item.metadata.fps?.toFixed(0) ?? "—"} fps</span>
                </div>
              )}
              <details className="media-details">
                <summary>Informações técnicas</summary>
                <dl className="media-metadata">
                  <dt>Tamanho</dt>
                  <dd>{formatSize(item.size)}</dd>
                  <dt>Pasta</dt>
                  <dd>{item.folder}</dd>
                  {item.metadata && (
                    <>
                      <dt>Proporção</dt>
                      <dd>{item.metadata.aspect_ratio.toFixed(3)}:1</dd>
                      <dt>FPS</dt>
                      <dd>{item.metadata.fps?.toFixed(2) ?? "Indisponível"}</dd>
                      <dt>Codec</dt>
                      <dd>{item.metadata.codec}</dd>
                      <dt>Áudio</dt>
                      <dd>{item.metadata.has_audio ? "Sim" : "Não"}</dd>
                    </>
                  )}
                </dl>
              </details>
              {item.error && <p className="file-error">{item.error}</p>}
              <div className="card-actions">
                {exportVideo && (
                  <button
                    className="link"
                    aria-label={`Exportar ${item.name}`}
                    title="Exportar vídeo"
                    disabled={!canExport || item.status !== "ready"}
                    onClick={() => exportVideo(item.id)}
                  >
                    <Icon name="arrow" />
                  </button>
                )}
                <button
                  className="link"
                  aria-label={`Pré-visualizar ${item.name}`}
                  title="Pré-visualizar vídeo original"
                  disabled={item.status !== "ready"}
                  onClick={(event) => {
                    previewOpener.current = event.currentTarget;
                    setSelected(item.id);
                    setPreviewError(false);
                  }}
                >
                  <Icon name="eye" />
                </button>
                <button
                  className="link remove"
                  disabled={!!busy}
                  onClick={() => void state.remove(item.id)}
                  aria-label={`Remover ${item.name} da lista`}
                  title="Remover da lista; preservar original"
                >
                  <Icon name="remove" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {filtered.length > 0 && (
        <div className="pagination">
          <button
            className="secondary"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            Anterior
          </button>
          <span>
            Página {currentPage + 1} de {maxPage + 1} · {filtered.length} vídeos
          </span>
          <button
            className="secondary"
            disabled={currentPage === maxPage}
            onClick={() => setPage(currentPage + 1)}
          >
            Próxima
          </button>
        </div>
      )}
      {selectedItem && (
        <section
          className="panel preview-panel"
          ref={previewRef}
          tabIndex={-1}
          aria-label={`Prévia de ${selectedItem.name}`}
        >
          <div className="preview-title">
            <h2>{selectedItem.name}</h2>
            <button
              className="secondary"
              onClick={() => {
                setSelected(null);
                previewOpener.current?.focus();
              }}
            >
              Fechar prévia
            </button>
          </div>
          {previewError ? (
            <p role="alert">
              Prévia indisponível neste navegador ou codec. A análise técnica
              continua disponível.
            </p>
          ) : (
            <video
              key={selectedItem.id}
              controls
              preload="metadata"
              src={client.preview(selectedItem.id)}
              onError={() => setPreviewError(true)}
              aria-label={`Vídeo ${selectedItem.name}`}
            />
          )}
          <p>
            A compatibilidade da prévia depende do contêiner e dos codecs do
            WebView2. Um vídeo é carregado por vez, em trechos locais.
          </p>
        </section>
      )}
    </div>
  );
}
