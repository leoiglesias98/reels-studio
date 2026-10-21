import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Composition } from "../editor/model";
export type QueueGroup =
  | "processing"
  | "waiting"
  | "completed"
  | "errors"
  | "cancelled";
export type JobState =
  | "queued"
  | "running"
  | "publishing"
  | "awaiting_confirmation"
  | "completed"
  | "failed"
  | "cancelled"
  | "interrupted"
  | "skipped";
export type Job = {
  id: number;
  name: string;
  output_name: string;
  state: JobState;
  progress: number;
  message: string;
  revision: number;
};
export type Overview = {
  jobs: Job[];
  total: number;
  finished: number;
  waiting: number;
  interrupted: number;
  active: Job | null;
  counts?: Record<QueueGroup, number>;
  filtered_total?: number;
};
export type Status = { overview: Overview; error: string | null };
export type Diagnostic = { available: boolean; message: string };
export type Selection = { id: string; body: Composition };
export type Policy = "rename" | "skip" | "ask";
export type Action =
  | { op: "cancel" | "retry" | "open_folder"; id: number }
  | { op: "confirm_replace"; id: number; revision: number }
  | { op: "cancel_all"; confirm: true; include_running: boolean }
  | { op: "retry_interrupted" }
  | { op: "clear_finished"; confirm: true };
export type ExportClient = {
  available: boolean;
  status(offset: number, group?: QueueGroup): Promise<Status>;
  diagnostic(): Promise<Diagnostic>;
  pickDestination(): Promise<{ label: string } | null>;
  enqueue(
    jobs: Selection[],
    pattern: string,
    policy: Policy,
    startIndex?: number,
  ): Promise<{ added: number }>;
  action(request: Action): Promise<void>;
};
const call = <T>(request: object): Promise<T> =>
  invoke("export_command", { request });
export const exportClient: ExportClient = {
  available: isTauri(),
  status: (offset, group) =>
    call({ op: "status", offset, ...(group ? { group } : {}) }),
  diagnostic: () => call({ op: "diagnostic" }),
  pickDestination: () => call({ op: "pick_destination" }),
  enqueue: (jobs, pattern, policy, startIndex) =>
    call({
      op: "enqueue",
      jobs,
      pattern,
      policy,
      ...(startIndex === undefined ? {} : { start_index: startIndex }),
    }),
  action: call,
};
export function validatePattern(value: string) {
  if (
    !value.trim() ||
    value.length > 140 ||
    /[<>:"/\\|?*]/.test(value) ||
    [...value].some((c) => c.charCodeAt(0) < 32) ||
    /[ .]$/.test(value) ||
    /\{[^}]*\}/g.test(
      value
        .replaceAll("{nome}", "video")
        .replaceAll("{indice}", "1")
        .replaceAll("{ordem}", "001")
        .replaceAll("{ordem4}", "0001"),
    ) ||
    /[{}]/.test(
      value
        .replaceAll("{nome}", "video")
        .replaceAll("{indice}", "1")
        .replaceAll("{ordem}", "001")
        .replaceAll("{ordem4}", "0001"),
    )
  )
    throw new Error(
      "Nome inválido. Use {nome}, {indice} e caracteres permitidos pelo Windows, sem caminhos.",
    );
  return value;
}
