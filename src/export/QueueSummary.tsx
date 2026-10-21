import type { ExportState } from "./useExport";
import type { QueueGroup } from "./client";
export const queueGroups = [
  ["processing", "Em andamento"],
  ["waiting", "Aguardando"],
  ["completed", "Concluídos"],
  ["errors", "Erros"],
  ["cancelled", "Cancelados / pulados"],
] as const;
export function QueueSummary({
  state,
  open,
}: {
  state: ExportState;
  open(group: QueueGroup): void;
}) {
  return (
    <section className="queue-strip" aria-label="Resumo da fila">
      <div>
        <h2>Fila de exportação</h2>
        <span>Processamento local · uma tarefa por vez</span>
      </div>
      <div className="queue-filters">
        {queueGroups.map(([group, label]) => (
          <button
            key={group}
            className={`queue-filter filter-${group}`}
            onClick={() => open(group)}
          >
            <span>{label}</span>
            <strong>{state.status?.overview.counts?.[group] ?? "—"}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}
