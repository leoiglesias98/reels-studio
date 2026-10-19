import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Artwork, Composition } from "../editor/model";
import type { MediaEntry } from "../library/types";
export type ModelSummary = {
  id: number;
  name: string;
  revision: number;
  updated: number;
};
export type SessionBody = {
  version: 1;
  draft: Composition;
  applied: Record<string, Composition>;
  selected: string[];
  activeId: string | null;
};
export type Loaded = {
  body: unknown;
  assets: Artwork[];
  entries: MediaEntry[];
  warnings: string[];
};
export type Request =
  | { op: "list" }
  | {
      op: "save";
      id: number | null;
      revision: number | null;
      name: string;
      body: Composition;
    }
  | { op: "load"; id: number }
  | { op: "rename" | "duplicate"; id: number; revision: number; name: string }
  | { op: "delete"; id: number; revision: number }
  | { op: "save_session"; body: SessionBody }
  | { op: "restore_session"; previous: boolean };
export interface PresetClient {
  available: boolean;
  request<T>(request: Request): Promise<T>;
  guardClose?(save: () => Promise<void>): Promise<() => void>;
}
export const presetClient: PresetClient = {
  available: isTauri(),
  request: (request) => invoke("storage_command", { request }),
  guardClose: async (save) => {
    const window = getCurrentWindow();
    let closing = false;
    return window.onCloseRequested(async (event) => {
      event.preventDefault();
      if (closing) return;
      closing = true;
      try {
        await save();
        await invoke("export_command", { request: { op: "shutdown" } });
        await window.destroy();
      } catch {
        closing = false;
      }
    });
  },
};
