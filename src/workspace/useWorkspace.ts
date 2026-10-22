import { useState } from "react";
import {
  DEFAULT_WORKSPACE,
  WORKSPACE_KEY,
  readWorkspace,
  validateWorkspace,
} from "./preferences";
import type { WorkspacePreferences } from "./preferences";
export function useWorkspace() {
  const [preferences, setPreferences] = useState(readWorkspace);
  const [storageFailed, setStorageFailed] = useState(false);
  function update(change: Partial<WorkspacePreferences>) {
    const next = validateWorkspace({ ...preferences, ...change });
    try {
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify(next));
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
    setPreferences(next);
  }
  return {
    preferences,
    storageFailed,
    update,
    reset: () => update({ ...DEFAULT_WORKSPACE }),
  };
}
export type WorkspaceState = ReturnType<typeof useWorkspace>;
