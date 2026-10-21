import { Icon } from "../components/Icon";
import { useState } from "react";
import { Dialog } from "../components/Dialog";
import type { Job } from "./client";
import type { ExportState } from "./useExport";
export const stateLabels = {
  queued: "Aguardando",
  running: "Processando",
  publishing: "Publicando",
  awaiting_confirmation: "Confirmação necessária",
  completed: "Concluído",
  failed: "Falhou",
  cancelled: "Cancelado",
  interrupted: "Interrompido",
  skipped: "Pulado",
};
export function Queue({ state }: { state: ExportState }) {
  const [confirm, setConfirm] = useState<Job | "clear" | "cancel_all" | null>(
    null,
  );
  const [includeRunning, setIncludeRunning] = useState(false);
  const [cancelMessage, setCancelMessage] = useState("");
  const overview = state.status?.overview;
  const filteredTotal = overview?.filtered_total ?? overview?.total ?? 0;
  return (
    <section className="export-queue" aria-label="Fila de exportação">
      <div className="queue-heading">
        <div>
          <span className="eyebrow">DO EDITOR AO MP4</span>
          <h2>Seu lote em movimento</h2>
          <p>
            Uma tarefa por vez. Fechar interrompe o processamento; a fila pode
            ser reiniciada do começo.
          </p>
        </div>
        <button
          className="secondary"
          disabled={!state.client.available || state.busy}
          onClick={() => void state.checkTools()}
        >
          Verificar FFmpeg / FFprobe
        </button>
      </div>
      {!state.client.available && (
        <p className="notice">
          Exportação disponível no aplicativo desktop Windows. A prévia web não
          acessa arquivos nem executa FFmpeg.
        </p>
      )}
      {state.diagnostic && (
        <p role="status" className="probe-diagnostic">
          {state.diagnostic.message}
        </p>
      )}
      {(state.error || state.status?.error) && (
        <p role="alert">{state.error || state.status?.error}</p>
      )}
      {overview && (
        <>
          <div className="queue-overview">
            <strong>{overview.total} tarefas salvas</strong>
            <span>
              {overview.finished} finalizadas (inclui erros e cancelamentos)
            </span>
            <span>{overview.interrupted} interrompidas</span>
          </div>
          <div
            className="queue-filters"
            role="group"
            aria-label="Filtrar fila por status"
          >
            {(
              [
                [undefined, "Todas"],
                ["processing", "Em andamento"],
                ["waiting", "Aguardando"],
                ["completed", "Concluídos"],
                ["errors", "Erros"],
                ["cancelled", "Cancelados / pulados"],
              ] as const
            ).map(([group, label]) => (
              <button
                key={group ?? "all"}
                className={`queue-filter filter-${group ?? "all"}`}
                aria-pressed={state.group === group}
                onClick={() => state.setGroup(group)}
              >
                <span>{label}</span>
                <strong>
                  {group ? (overview.counts?.[group] ?? "—") : overview.total}
                </strong>
              </button>
            ))}
          </div>
          <label className="queue-total">
            Progresso do lote: {overview.finished} de {overview.total}{" "}
            finalizadas
            <progress
              aria-label="Progresso agregado da fila"
              max={overview.total || 1}
              value={overview.finished + (overview.active?.progress ?? 0)}
            />
          </label>
          {cancelMessage && <p role="status">{cancelMessage}</p>}
          <div className="model-actions">
            <button
              className="danger"
              disabled={
                state.busy ||
                !(
                  overview.waiting ||
                  overview.interrupted ||
                  overview.active?.state === "running"
                )
              }
              onClick={() => {
                setIncludeRunning(false);
                setConfirm("cancel_all");
              }}
            >
              Cancelar tudo
            </button>
            {overview.interrupted > 0 && (
              <button
                className="primary"
                disabled={state.busy}
                onClick={() => void state.act({ op: "retry_interrupted" })}
              >
                Reiniciar interrompidas do início
              </button>
            )}
            <button
              className="secondary"
              disabled={state.busy || !overview.finished}
              onClick={() => setConfirm("clear")}
            >
              Limpar histórico finalizado
            </button>
          </div>
          {!overview.total && (
            <div className="panel library-empty">
              <div className="empty-icon" aria-hidden="true">
                <Icon name="Fila" />
              </div>
              <h3>A fila está pronta para seu lote</h3>
              <p>
                Selecione vídeos analisados na Biblioteca ou no Estúdio e
                escolha Exportar selecionados.
              </p>
            </div>
          )}
          {overview.total > 0 && !overview.jobs.length && (
            <p className="panel" role="status">
              Nenhuma tarefa neste grupo. Os outros grupos continuam
              disponíveis.
            </p>
          )}
          <div className="queue-list">
            {overview.jobs.map((job) => (
              <article className={`queue-job queue-${job.state}`} key={job.id}>
                <div className="queue-job-title">
                  <div>
                    <h3>
                      <span className="job-file-icon" aria-hidden="true">
                        <Icon name="video" />
                      </span>
                      {job.output_name}
                    </h3>
                    <p>
                      #{job.id} · {job.name}
                    </p>
                  </div>
                  <span className="status">{stateLabels[job.state]}</span>
                </div>
                {(job.state === "running" || job.state === "publishing") && (
                  <label>
                    {Math.floor(job.progress * 100)}%
                    <progress
                      aria-label={`Progresso de ${job.name}`}
                      max={1}
                      value={job.progress}
                    />
                  </label>
                )}
                <p className="job-message">{job.message}</p>
                <div className="model-actions">
                  {[
                    "queued",
                    "running",
                    "awaiting_confirmation",
                    "interrupted",
                  ].includes(job.state) && (
                    <button
                      className="secondary"
                      disabled={state.busy}
                      onClick={() =>
                        void state.act({ op: "cancel", id: job.id })
                      }
                    >
                      Cancelar tarefa #{job.id}
                    </button>
                  )}
                  {["failed", "cancelled", "interrupted"].includes(
                    job.state,
                  ) && (
                    <button
                      className="secondary"
                      disabled={state.busy}
                      onClick={() =>
                        void state.act({ op: "retry", id: job.id })
                      }
                    >
                      Reiniciar #{job.id} do início
                    </button>
                  )}
                  {job.state === "awaiting_confirmation" && (
                    <button
                      className="danger"
                      disabled={state.busy}
                      onClick={() => setConfirm(job)}
                    >
                      Revisar substituição #{job.id}
                    </button>
                  )}
                  {job.state === "completed" && (
                    <button
                      className="secondary"
                      disabled={state.busy}
                      onClick={() =>
                        void state.act({ op: "open_folder", id: job.id })
                      }
                    >
                      Abrir pasta do resultado #{job.id}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {filteredTotal > 25 && (
            <div className="pagination">
              <button
                disabled={state.offset === 0}
                onClick={() => state.setOffset(Math.max(0, state.offset - 25))}
              >
                Anterior
              </button>
              <span>
                Página {Math.floor(state.offset / 25) + 1} de{" "}
                {Math.ceil(filteredTotal / 25)}
              </span>
              <button
                disabled={state.offset + 25 >= filteredTotal}
                onClick={() => state.setOffset(state.offset + 25)}
              >
                Próxima
              </button>
            </div>
          )}
        </>
      )}
      {!overview && state.client.available && !state.error && (
        <p role="status">Abrindo fila local…</p>
      )}
      {confirm && (
        <Dialog
          title={
            confirm === "cancel_all"
              ? "Cancelar todas as tarefas pendentes?"
              : confirm === "clear"
                ? "Limpar histórico finalizado?"
                : "Substituir arquivo existente?"
          }
          busy={state.busy}
          close={() => setConfirm(null)}
        >
          <p>
            {confirm === "cancel_all"
              ? "Cancela todas as tarefas aguardando, interrompidas ou pedindo confirmação, inclusive nas outras páginas. Originais e exportações concluídas são preservados. Tarefas que já estão publicando terminarão com segurança."
              : confirm === "clear"
                ? "Remove apenas registros finalizados e temporários pertencentes ao aplicativo. Arquivos MP4 exportados, originais, modelos e sessão permanecem no computador."
                : `O arquivo “${confirm.output_name}” será substituído somente depois de validar o novo MP4. Esta confirmação vale apenas para esta versão do arquivo; se ele mudar, será solicitada novamente.`}
          </p>
          {confirm === "cancel_all" && (
            <label className="toggle-control">
              <input
                type="checkbox"
                checked={includeRunning}
                onChange={(e) => setIncludeRunning(e.target.checked)}
              />{" "}
              Incluir a exportação em processamento (aguardar encerramento
              seguro)
            </label>
          )}
          {state.error && <p role="alert">{state.error}</p>}
          <div className="model-actions">
            <button
              className="secondary"
              disabled={state.busy}
              onClick={() => setConfirm(null)}
            >
              Voltar
            </button>
            <button
              className="danger"
              disabled={state.busy}
              onClick={() =>
                void state
                  .act(
                    confirm === "cancel_all"
                      ? {
                          op: "cancel_all",
                          confirm: true,
                          include_running: includeRunning,
                        }
                      : confirm === "clear"
                        ? { op: "clear_finished", confirm: true }
                        : {
                            op: "confirm_replace",
                            id: confirm.id,
                            revision: confirm.revision,
                          },
                  )
                  .then((ok) => {
                    if (ok) {
                      if (confirm === "cancel_all")
                        setCancelMessage(
                          includeRunning
                            ? "Pendentes canceladas. Encerramento solicitado para a tarefa em processamento; aguarde seu estado final. Publicações iniciadas serão preservadas."
                            : "Pendentes canceladas. A exportação em processamento continuará até seu resultado final.",
                        );
                      setConfirm(null);
                    }
                  })
              }
            >
              Confirmar{" "}
              {confirm === "cancel_all"
                ? "cancelamento do lote"
                : confirm === "clear"
                  ? "limpeza"
                  : "substituição"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
