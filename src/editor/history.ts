import {
  defaultComposition,
  reconcileLayers,
  serializeComposition,
  validateComposition,
} from "./model";
import type { Composition } from "./model";
export type EditorDocument = {
  draft: Composition;
  applied: Record<string, Composition>;
};
export type History = {
  past: EditorDocument[];
  current: EditorDocument;
  future: EditorDocument[];
};
export function initialHistory(): History {
  return {
    past: [],
    current: { draft: defaultComposition(), applied: {} },
    future: [],
  };
}
export function commit(history: History, document: EditorDocument): History {
  if (document === history.current) return history;
  return {
    past: [...history.past, history.current].slice(-50),
    current: document,
    future: [],
  };
}
export function edit(history: History, draft: Composition): History {
  const checked = validateComposition(reconcileLayers(draft));
  if (
    serializeComposition(checked) ===
    serializeComposition(history.current.draft)
  )
    return history;
  return commit(history, { ...history.current, draft: checked });
}
export function apply(history: History, ids: string[]): History {
  if (!ids.length) return history;
  const draft = validateComposition(history.current.draft);
  return commit(history, {
    ...history.current,
    applied: {
      ...history.current.applied,
      ...Object.fromEntries(ids.map((id) => [id, draft])),
    },
  });
}
export function undo(history: History): History {
  if (!history.past.length) return history;
  return {
    past: history.past.slice(0, -1),
    current: history.past[history.past.length - 1],
    future: [history.current, ...history.future],
  };
}
export function redo(history: History): History {
  if (!history.future.length) return history;
  return {
    past: [...history.past, history.current].slice(-50),
    current: history.future[0],
    future: history.future.slice(1),
  };
}
