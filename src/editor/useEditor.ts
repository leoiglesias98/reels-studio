import { useEffect, useRef, useState } from "react";
import type { Item } from "../library/types";
import { errorMessage } from "../library/types";
import { apply, edit, initialHistory, redo, undo } from "./history";
import {
  defaultComposition,
  reconcileLayers,
  validateArtwork,
  validateComposition,
} from "./model";
import type { Artwork, ArtworkClient, Composition } from "./model";
export function useEditor(items: Item[], artwork: ArtworkClient) {
  const [selectedLayer, setSelectedLayer] = useState<string | null>(null);
  const [settingsTab, setSettingsTab] = useState("video");
  function selectLayer(id: string | null) {
    setSelectedLayer(id);
    if (history.current.draft.texts.some((t) => t.id === id))
      setSettingsTab("text");
    else if (history.current.draft.images.some((t) => t.id === id))
      setSettingsTab("images");
    else setSettingsTab(id === "@video" ? "video" : "visual");
  }
  const [history, setHistory] = useState(initialHistory);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mode, setMode] = useState<"draft" | "applied">("draft");
  const [assets, setAssets] = useState<Record<string, Artwork>>({});
  const [message, setMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const importingRef = useRef(false);
  const seen = useRef(new Set<string>());
  const eligible = items.filter(
    (item) => item.status === "ready" && item.metadata,
  );
  const eligibleKey = eligible.map((item) => item.id).join(",");
  const allKey = items.map((item) => item.id).join(",");
  useEffect(() => {
    const ids = eligibleKey ? eligibleKey.split(",") : [];
    const added = ids.filter((id) => !seen.current.has(id));
    const allIds = allKey ? allKey.split(",") : [];
    setSelected(
      (old) =>
        new Set([...old].filter((id) => allIds.includes(id)).concat(added)),
    );
    setActiveId((old) =>
      old && allIds.includes(old) ? old : (ids[0] ?? null),
    );
    ids.forEach((id) => seen.current.add(id));
  }, [eligibleKey, allKey]);
  const active = eligible.find((item) => item.id === activeId) ?? eligible[0];
  const selectedIds = eligible
    .filter((item) => selected.has(item.id))
    .map((item) => item.id);
  const configuration =
    mode === "draft"
      ? history.current.draft
      : active
        ? (history.current.applied[active.id] ?? defaultComposition())
        : defaultComposition();
  function change(config: Composition) {
    try {
      const checked = validateComposition(reconcileLayers(config));
      setHistory((old) => edit(old, checked));
      setMode("draft");
      setMessage(
        "Ajustes em edição. Use Aplicar para atualizar os vídeos selecionados.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    }
  }
  function applySelected() {
    if (!selectedIds.length) {
      setMessage("Selecione pelo menos um vídeo analisado.");
      return;
    }
    setHistory((old) => apply(old, selectedIds));
    setMode("applied");
    setMessage(
      `Composição aplicada a ${selectedIds.length} vídeo(s). Nenhum arquivo foi renderizado ou alterado.`,
    );
  }
  function toggle(id: string) {
    setSelected((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  async function replaceImage(layerId: string) {
    if (
      !artwork.available ||
      importingRef.current ||
      history.current.draft.layers?.locked.includes(layerId)
    )
      return;
    importingRef.current = true;
    setImporting(true);
    try {
      const result = await artwork.importImage();
      if (!result) {
        setMessage("Substituição cancelada. A camada anterior foi preservada.");
        return;
      }
      const asset = validateArtwork(result);
      setAssets((old) => ({ ...old, [asset.id]: asset }));
      setHistory((old) =>
        edit(old, {
          ...old.current.draft,
          images: old.current.draft.images.map((layer) =>
            layer.id === layerId ? { ...layer, assetId: asset.id } : layer,
          ),
        }),
      );
      setMode("draft");
      setMessage(
        "Imagem substituída nesta camada. Confira sua proporção e aplique aos selecionados; modelos e tarefas já salvos permanecem intactos.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      importingRef.current = false;
      setImporting(false);
    }
  }
  async function importImage() {
    if (
      !artwork.available ||
      importingRef.current ||
      history.current.draft.images.length >= 8
    )
      return;
    importingRef.current = true;
    setImporting(true);
    try {
      const result = await artwork.importImage();
      if (!result) {
        setMessage("Seleção de imagem cancelada.");
        return;
      }
      const asset = validateArtwork(result);
      const canvas = history.current.draft.canvas;
      const initialWidth = Math.min(
        0.16,
        (0.25 * canvas.height * asset.width) / (canvas.width * asset.height),
      );
      if (initialWidth < 0.02)
        throw new Error(
          "Proporção da imagem muito extrema para a largura mínima. Prepare uma cópia com outra proporção; o original foi preservado.",
        );
      setAssets((old) => ({ ...old, [asset.id]: asset }));
      setHistory((old) => {
        const draft = old.current.draft;
        if (draft.images.length >= 8) return old;
        const used = new Set(
          [...draft.images, ...draft.texts].map((layer) => layer.id),
        );
        let n = 1;
        while (used.has(`logo-${n}`)) n++;
        return edit(old, {
          ...draft,
          images: [
            ...draft.images,
            {
              id: `logo-${n}`,
              assetId: asset.id,
              x: 0.76,
              y: 0.04,
              width: initialWidth,
              opacity: 1,
            },
          ],
        });
      });
      setMode("draft");
      setMessage(
        `Imagem autorizada: ${asset.name}. Aplique a composição para incluí-la no lote.`,
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      importingRef.current = false;
      setImporting(false);
    }
  }
  return {
    selectedLayer,
    selectLayer,
    settingsTab,
    setSettingsTab,
    history,
    draft: history.current.draft,
    configuration,
    active,
    selected,
    selectedIds,
    items,
    mode,
    setMode,
    assets,
    message,
    importing,
    artwork,
    loadComposition: (value: unknown, images: Artwork[]) => {
      const config = validateComposition(value);
      const checked = images.map(validateArtwork);
      const available = {
        ...assets,
        ...Object.fromEntries(checked.map((a) => [a.id, a])),
      };
      if (config.images.some((i) => !available[i.assetId]))
        throw new Error("Imagem do modelo ausente.");
      setAssets(available);
      change(config);
    },
    hydrate: (
      document: { draft: Composition; applied: Record<string, Composition> },
      images: Artwork[],
      selection: string[],
      active: string | null,
      ids: string[],
    ) => {
      const checked = images.map(validateArtwork);
      setAssets((old) => ({
        ...old,
        ...Object.fromEntries(checked.map((a) => [a.id, a])),
      }));
      seen.current = new Set(ids);
      setHistory({ past: [], current: document, future: [] });
      setSelected(new Set(selection));
      setActiveId(active);
      setMode("draft");
      setMessage(
        "Sessão restaurada. Analise os vídeos novamente antes de visualizar/aplicar.",
      );
    },
    activeId,
    change,
    applySelected,
    toggle,
    importImage,
    replaceImage,
    setActiveId,
    selectAll: () => setSelected(new Set(eligible.map((item) => item.id))),
    clearSelection: () => setSelected(new Set()),
    restore: () => {
      change(defaultComposition());
      setMessage(
        "Ajustes em edição restaurados. Composições aplicadas permanecem até aplicar novamente.",
      );
    },
    undo: () => {
      setHistory(undo);
      setMessage("Última alteração desfeita.");
    },
    redo: () => {
      setHistory(redo);
      setMessage("Alteração refeita.");
    },
  };
}
export type EditorState = ReturnType<typeof useEditor>;
