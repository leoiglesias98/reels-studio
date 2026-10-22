import { thumbnails } from "./thumbnails";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage, mergeEntries } from "./types";
import type { Diagnostic, Item, LibraryClient } from "./types";
export function useLibrary(client: LibraryClient) {
  const [items, setItems] = useState<Item[]>([]);
  const itemsRef = useRef(items);
  const [diagnostic, setDiagnostic] = useState<Diagnostic | null>(null);
  const [busy, setBusy] = useState<"import" | "analyze" | null>(null);
  const locked = useRef(false);
  const [autoAnalyze, setAutoAnalyze] = useState(true);
  const [message, setMessage] = useState("");
  const [importStats, setImportStats] = useState({
    added: 0,
    duplicates: 0,
    skipped: 0,
    errors: 0,
  });
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const replace = useCallback((update: (old: Item[]) => Item[]) => {
    itemsRef.current = update(itemsRef.current);
    setItems(itemsRef.current);
  }, []);
  const refreshDiagnostic = useCallback(async () => {
    if (!client.available) return;
    try {
      setDiagnostic(await client.diagnostic());
    } catch (error) {
      setDiagnostic({ available: false, message: errorMessage(error) });
    }
  }, [client]);
  useEffect(() => {
    void refreshDiagnostic();
  }, [refreshDiagnostic]);
  async function runAnalysis(ids: string[]) {
    if (!ids.length) return;
    const check = await client.diagnostic();
    setDiagnostic(check);
    if (!check.available) {
      setMessage("Arquivos importados. Instale FFprobe e use Analisar todos.");
      return;
    }
    setBusy("analyze");
    setProgress({ done: 0, total: ids.length });
    for (const [index, id] of ids.entries()) {
      replace((old) =>
        old.map((item) =>
          item.id === id
            ? { ...item, status: "analyzing", error: undefined }
            : item,
        ),
      );
      try {
        const metadata = await client.analyze(id);
        replace((old) =>
          old.map((item) =>
            item.id === id
              ? { ...item, status: "ready", metadata, error: undefined }
              : item,
          ),
        );
      } catch (error) {
        replace((old) =>
          old.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "error",
                  metadata: undefined,
                  error: errorMessage(error),
                }
              : item,
          ),
        );
      }
      setProgress({ done: index + 1, total: ids.length });
    }
    setMessage(
      "Análise concluída. Consulte os resultados e os erros por arquivo.",
    );
  }
  async function importVideos(folder: boolean) {
    if (!client.available || locked.current) return;
    locked.current = true;
    setBusy("import");
    setMessage("Aguardando seleção local…");
    setImportErrors([]);
    setProgress({ done: 0, total: 0 });
    try {
      if (!(await client.beginImport(folder))) {
        setMessage("Seleção cancelada. Nenhum arquivo alterado.");
        return;
      }
      const newIds: string[] = [];
      let duplicates = 0;
      let skipped = 0;
      let errors = 0;
      for (;;) {
        const batch = await client.importNext();
        newIds.push(...batch.entries.map((entry) => entry.id));
        replace((old) => mergeEntries(old, batch.entries));
        duplicates += batch.duplicates;
        skipped += batch.skipped;
        errors += batch.errors.length;
        setImportStats({ added: newIds.length, duplicates, skipped, errors });
        setImportErrors((old) =>
          [...old, ...batch.errors.map((e) => `${e.name}: ${e.error}`)].slice(
            -100,
          ),
        );
        setMessage(
          `${newIds.length} importados · ${duplicates} repetidos · ${skipped} ignorados · ${errors} erros`,
        );
        if (batch.done) break;
        // Yield to paint each discovery page, including huge folders without videos.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      if (autoAnalyze) await runAnalysis(newIds);
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }
  async function analyzeAll() {
    if (!client.available || locked.current) return;
    locked.current = true;
    setBusy("analyze");
    setProgress({ done: 0, total: 0 });
    try {
      await runAnalysis(itemsRef.current.map((item) => item.id));
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }
  async function remove(id: string) {
    if (locked.current) return;
    try {
      await client.remove(id);
      thumbnails(client).forget(id);
      replace((old) => old.filter((item) => item.id !== id));
      setSelected((old) => (old === id ? null : old));
      setMessage("Removido da lista. O arquivo original foi preservado.");
    } catch (error) {
      setMessage(errorMessage(error));
    }
  }
  return {
    hydrate: (entries: import("./types").MediaEntry[]) => {
      replace((old) => mergeEntries(old, entries));
      setMessage(
        "Sessão restaurada. Use Analisar todos para revalidar os metadados locais.",
      );
    },
    items,
    diagnostic,
    busy,
    autoAnalyze,
    setAutoAnalyze,
    message,
    importErrors,
    importStats,
    progress,
    selected,
    setSelected,
    importVideos,
    analyzeAll,
    remove,
    refreshDiagnostic,
    client,
  };
}
export type LibraryState = ReturnType<typeof useLibrary>;
