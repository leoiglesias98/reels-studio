import { Icon } from "../components/Icon";
import { useEffect, useRef, useState } from "react";
import type { ModelSummary } from "./client";
import type { PresetState } from "./usePresets";
type Action = {
  kind: "new" | "update" | "rename" | "duplicate" | "delete";
  model: ModelSummary | null;
};
function ConfirmDialog({
  action,
  state,
  close,
}: {
  action: Action;
  state: PresetState;
  close(): void;
}) {
  const [name, setName] = useState(
    action.kind === "duplicate"
      ? `${action.model!.name} — cópia`
      : (action.model?.name ?? ""),
  );
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog?.showModal && !dialog.open) dialog.showModal();
    else dialog?.setAttribute("open", "");
    return () => dialog?.close?.();
  }, []);
  const title =
    action.kind === "new"
      ? "Salvar como novo modelo"
      : action.kind === "update"
        ? "Atualizar modelo existente"
        : action.kind === "delete"
          ? "Excluir modelo"
          : action.kind === "rename"
            ? "Renomear modelo"
            : "Duplicar modelo";
  return (
    <dialog
      ref={ref}
      className="model-dialog"
      aria-labelledby="model-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!state.busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const operation =
            action.kind === "new" || action.kind === "update"
              ? state.save(name, action.kind === "update" ? action.model : null)
              : state.manage(action.kind, action.model!, name);
          void operation.then(close).catch(() => {});
        }}
      >
        <span className="eyebrow">SEU ESTILO / ARMAZENAMENTO LOCAL</span>
        <h2 id="model-dialog-title">{title}</h2>
        {action.kind === "delete" ? (
          <p>
            Excluir “{action.model!.name}”? A exclusão do modelo salvo é
            permanente. Vídeos, originais e composições já carregadas serão
            preservados.
          </p>
        ) : (
          <label>
            Nome do modelo
            <input
              value={name}
              maxLength={160}
              required
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </label>
        )}
        {action.kind === "update" && (
          <p>
            Substituir a configuração salva de “{action.model!.name}” pela
            composição atualmente exibida? Use Salvar como novo para preservar
            ambas.
          </p>
        )}
        <p className="muted">
          Imagens autorizadas são copiadas para o banco privado do aplicativo.
          Vídeos não são copiados.
        </p>
        {state.error && <p role="alert">{state.error}</p>}
        <div className="model-actions">
          <button
            type="button"
            className="secondary"
            disabled={state.busy}
            onClick={close}
          >
            Cancelar
          </button>
          <button
            className={action.kind === "delete" ? "danger" : "primary"}
            disabled={state.busy}
          >
            {state.busy
              ? "Aguarde…"
              : action.kind === "delete"
                ? "Confirmar exclusão"
                : action.kind === "update"
                  ? "Confirmar atualização"
                  : "Salvar modelo"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
export function Models({
  state,
  compact = false,
  onPreview,
}: {
  state: PresetState;
  compact?: boolean;
  onPreview?(): void;
}) {
  const root = useRef<HTMLElement>(null);
  const { open, setOpen } = state;
  useEffect(() => {
    if (!compact || !open) return;
    const close = (e: PointerEvent | KeyboardEvent | FocusEvent) => {
      if (e instanceof KeyboardEvent) {
        if (
          e.key !== "Escape" ||
          (e.target instanceof Element && e.target.closest("dialog"))
        )
          return;
        setOpen(false);
        root.current
          ?.querySelector<HTMLButtonElement>("[aria-expanded]")
          ?.focus();
      } else if (e.target instanceof Node && !root.current?.contains(e.target))
        setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      document.removeEventListener("focusin", close);
    };
  }, [compact, open, setOpen]);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [page, setPage] = useState(0);
  const results = state.models.filter((m) =>
    m.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const maxPage = Math.max(0, Math.ceil(results.length / 12) - 1);
  const current = Math.min(page, maxPage);
  return (
    <section
      ref={root}
      className={`models-section ${compact ? "models-compact" : ""}`}
      aria-label="Modelos reutilizáveis"
    >
      <div className="models-toolbar">
        <div>
          <span className="eyebrow">ESTILOS CRIADOS POR VOCÊ</span>
          <h2>Meus modelos</h2>
          <p>
            Carregue no editor, confira a prévia e aplique ao lote quando
            estiver pronto.
          </p>
        </div>
        <div className="model-actions">
          <button
            className="primary"
            disabled={
              !state.client.available || state.busy || state.initializing
            }
            onClick={() => setAction({ kind: "new", model: null })}
          >
            Salvar modelo
          </button>
          {compact && (
            <button
              className="secondary"
              onClick={() => state.setOpen(!state.open)}
              aria-expanded={state.open}
            >
              {state.open ? "Fechar modelos" : "Abrir modelos"} ·{" "}
              {state.models.length}
            </button>
          )}
        </div>
      </div>
      {!state.client.available && (
        <p className="muted">
          Modelos e sessão persistente estão disponíveis no aplicativo desktop.
          O navegador não grava dados.
        </p>
      )}
      {!compact && state.activeModel && (
        <div className="model-current">
          Em uso: <strong>{state.activeModel.name}</strong>
          <button
            className="link"
            disabled={state.busy}
            onClick={() =>
              setAction({ kind: "update", model: state.activeModel })
            }
          >
            Atualizar modelo existente
          </button>
          <button
            className="link"
            disabled={state.busy}
            onClick={() => setAction({ kind: "new", model: null })}
          >
            Salvar como novo modelo
          </button>
        </div>
      )}
      {(state.open || !compact) && (
        <div className="models-content">
          {compact && state.activeModel && (
            <div className="model-current">
              Em uso: <strong>{state.activeModel.name}</strong>
              <button
                className="link"
                disabled={state.busy}
                onClick={() =>
                  setAction({ kind: "update", model: state.activeModel })
                }
              >
                Atualizar modelo existente
              </button>
              <button
                className="link"
                disabled={state.busy}
                onClick={() => setAction({ kind: "new", model: null })}
              >
                Salvar como novo modelo
              </button>
            </div>
          )}
          <div className="model-search">
            <label>
              Buscar modelos
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            <button
              className="secondary"
              disabled={state.busy || !state.client.available}
              onClick={() => {
                void state.refresh().catch(() => {});
              }}
            >
              Atualizar lista
            </button>
          </div>
          {state.initializing ? (
            <p role="status">Abrindo biblioteca local…</p>
          ) : !results.length ? (
            <div className="models-empty">
              <div className="empty-icon" aria-hidden="true">
                <Icon name="Modelos" />
              </div>
              <h3>
                {state.models.length
                  ? "Nenhum resultado"
                  : "Sua biblioteca começa com o seu estilo"}
              </h3>
              <p>
                Crie uma composição no editor e escolha Salvar modelo. Nenhum
                modelo genérico é instalado.
              </p>
            </div>
          ) : (
            <div className="models-grid">
              {results.slice(current * 12, current * 12 + 12).map((model) => (
                <article className="model-card" key={model.id}>
                  <div className="model-cover" aria-hidden="true">
                    <div className="model-symbol">
                      <Icon name="Modelos" />
                    </div>
                    <span>
                      COMPOSIÇÃO SALVA
                      <br />
                      <small>Abra no editor para ver a prévia</small>
                    </span>
                  </div>
                  <h3>{model.name}</h3>
                  <small>Composição salva · revisão {model.revision}</small>
                  <button
                    className="primary"
                    disabled={state.busy}
                    onClick={() => {
                      void state
                        .load(model)
                        .then(() => onPreview?.())
                        .catch(() => {});
                    }}
                  >
                    Pré-visualizar no editor
                  </button>
                  <div className="model-card-actions">
                    <button
                      className="link"
                      disabled={state.busy}
                      onClick={() => setAction({ kind: "rename", model })}
                    >
                      Renomear
                    </button>
                    <button
                      className="link"
                      disabled={state.busy}
                      onClick={() => setAction({ kind: "duplicate", model })}
                    >
                      Duplicar
                    </button>
                    <button
                      className="link danger-text"
                      disabled={state.busy}
                      onClick={() => setAction({ kind: "delete", model })}
                    >
                      Excluir
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {maxPage > 0 && (
            <div className="model-actions">
              <button disabled={!current} onClick={() => setPage(current - 1)}>
                Anterior
              </button>
              <span>
                {current + 1}/{maxPage + 1}
              </span>
              <button
                disabled={current === maxPage}
                onClick={() => setPage(current + 1)}
              >
                Próxima
              </button>
            </div>
          )}
        </div>
      )}
      {action && (
        <ConfirmDialog
          key={`${action.kind}-${action.model?.id ?? 0}`}
          action={action}
          state={state}
          close={() => setAction(null)}
        />
      )}
    </section>
  );
}
export function SessionStatus({ state }: { state: PresetState }) {
  return (
    <section
      className={`session-status ${state.sessionChoice || state.error ? "session-attention" : ""}`}
      aria-label="Persistência local"
    >
      <div>
        <span className="dot" aria-hidden="true" />
        <strong role="status">
          {state.initializing
            ? "Abrindo dados locais…"
            : state.sessionChoice
              ? "Uma sessão anterior está disponível"
              : state.saveStatus}
        </strong>
        {(state.sessionChoice || state.message || state.error) && (
          <p>
            {state.message ||
              "Seus modelos e configurações permanecem neste computador."}
          </p>
        )}
      </div>
      {state.sessionChoice ? (
        <div className="model-actions">
          <button
            className="primary"
            disabled={state.busy}
            onClick={() => {
              void state.restore().catch(() => {});
            }}
          >
            Restaurar última sessão
          </button>
          <button
            className="secondary"
            disabled={state.busy}
            onClick={state.startNew}
          >
            Continuar sem restaurar
          </button>
        </div>
      ) : (
        state.enabled && (
          <button
            className="secondary"
            disabled={state.busy}
            onClick={() => {
              void state.saveSession().catch(() => {});
            }}
          >
            Salvar sessão agora
          </button>
        )
      )}
      {state.error && (
        <div className="session-error" role="alert">
          <p>{state.error}</p>
          {state.sessionChoice && (
            <button
              disabled={state.busy}
              onClick={() => {
                void state.restore(true).catch(() => {});
              }}
            >
              Tentar cópia anterior da sessão
            </button>
          )}
        </div>
      )}
    </section>
  );
}
