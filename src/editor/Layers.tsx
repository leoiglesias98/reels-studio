import { Icon } from "../components/Icon";
import type { EditorState } from "./useEditor";
import {
  elements,
  boundedBox,
  flagLayer,
  removeElement,
  reorderLayer,
  replaceElement,
  centerElement,
} from "./elements";
import { layerBox } from "./manipulation";
export function Layers({
  state,
  part = "all",
}: {
  state: EditorState;
  part?: "all" | "list" | "actions";
}) {
  const c = state.draft,
    list = elements(c, state.assets),
    selected = list.find((e) => e.id === state.selectedLayer);
  const locked = selected && c.layers?.locked.includes(selected.id);
  function duplicate() {
    if (!selected?.layer || locked) return;
    const layer = selected.layer,
      used = new Set([...c.texts, ...c.images].map((l) => l.id));
    let n = 1;
    while (used.has(`copy-${n}`)) n++;
    const box = layerBox(layer, c, state.assets);
    const copy = {
      ...layer,
      id: `copy-${n}`,
      x: Math.max(0, Math.min(1 - box.width, layer.x + 0.02)),
      y: Math.max(0, Math.min(1 - box.height, layer.y + 0.02)),
    };
    if ("text" in copy && c.texts.length < 8)
      state.change({ ...c, texts: [...c.texts, copy] });
    else if (!("text" in copy) && c.images.length < 8)
      state.change({ ...c, images: [...c.images, copy] });
    state.selectLayer(copy.id);
  }
  return (
    <>
      {part !== "actions" && (
        <details className="layers-panel" open>
          <summary>
            Camadas <span>{list.length}</span>
          </summary>
          <div className="layer-list" aria-label="Selecionar camada">
            {[...list].reverse().map((e) => (
              <div className="layer-row" key={e.id}>
                <button
                  className="layer-pick"
                  aria-pressed={e.id === selected?.id}
                  onClick={() => state.selectLayer(e.id)}
                >
                  <Icon
                    name={
                      e.kind === "text"
                        ? "text"
                        : e.kind === "image"
                          ? "image"
                          : e.kind === "video"
                            ? "video"
                            : "visual"
                    }
                  />
                  <span>
                    {e.layer && "text" in e.layer
                      ? e.layer.text.slice(0, 24) || e.name
                      : e.name}
                  </span>
                </button>
                <button
                  className="icon-button"
                  title={`${c.layers?.hidden.includes(e.id) ? "Mostrar" : "Ocultar"} ${e.name}`}
                  aria-label={`${c.layers?.hidden.includes(e.id) ? "Mostrar" : "Ocultar"} ${e.name}`}
                  onClick={() => state.change(flagLayer(c, e.id, "hidden"))}
                >
                  <Icon
                    name={c.layers?.hidden.includes(e.id) ? "eye-off" : "eye"}
                  />
                </button>
                <button
                  className="icon-button"
                  title={`${c.layers?.locked.includes(e.id) ? "Desbloquear" : "Bloquear"} ${e.name}`}
                  aria-label={`${c.layers?.locked.includes(e.id) ? "Desbloquear" : "Bloquear"} ${e.name}`}
                  aria-pressed={c.layers?.locked.includes(e.id) ?? false}
                  onClick={() => state.change(flagLayer(c, e.id, "locked"))}
                >
                  <Icon
                    name={c.layers?.locked.includes(e.id) ? "lock" : "unlock"}
                  />
                </button>
              </div>
            ))}
          </div>
        </details>
      )}
      {part !== "list" && selected && (
        <div className="layer-actions">
          <strong>{selected.name}</strong>
          {locked && (
            <p role="status">Camada bloqueada. Desbloqueie para editar.</p>
          )}
          <div className="context-actions">
            <button
              className="secondary"
              disabled={!!locked}
              onClick={() => state.change(centerElement(c, selected, "x"))}
            >
              Centralizar na horizontal
            </button>
            <button
              className="secondary"
              disabled={!!locked}
              onClick={() => state.change(centerElement(c, selected, "y"))}
            >
              Centralizar na vertical
            </button>
            <button
              className="secondary"
              disabled={!!locked || c.layers?.order.at(-1) === selected.id}
              onClick={() => state.change(reorderLayer(c, selected.id, 1))}
            >
              Avançar camada
            </button>
            <button
              className="secondary"
              disabled={!!locked || c.layers?.order[0] === selected.id}
              onClick={() => state.change(reorderLayer(c, selected.id, -1))}
            >
              Recuar camada
            </button>
            {selected.layer && (
              <button
                className="secondary"
                disabled={
                  !!locked ||
                  (selected.kind === "text"
                    ? c.texts.length
                    : c.images.length) >= 8
                }
                onClick={duplicate}
              >
                Duplicar camada
              </button>
            )}
            <button
              className="link remove"
              disabled={!!locked}
              onClick={() => state.change(removeElement(c, selected.id))}
            >
              {selected.kind === "video"
                ? "Ocultar vídeo da composição"
                : "Excluir camada"}
            </button>
          </div>
          {selected.kind === "video" && (
            <small>
              Uma fonte de vídeo por composição. Ocultar preserva o arquivo e o
              áudio. A borda acompanha o vídeo.
            </small>
          )}
          {selected.kind === "band" && (
            <details className="advanced-controls">
              <summary>Precisão da faixa</summary>
              {(["x", "y", "width", "height"] as const).map((key, i) => (
                <label className="edit-control" key={key}>
                  <span>
                    {["Posição X", "Posição Y", "Largura", "Altura"][i]} (%)
                  </span>
                  <input
                    aria-label={`${selected.name}: ${key}`}
                    type="number"
                    value={Number((selected.box[key] * 100).toFixed(2))}
                    min={key === "width" || key === "height" ? 1 : 0}
                    max={key === "height" ? 40 : 100}
                    disabled={!!locked}
                    onChange={(event) => {
                      const n = event.target.valueAsNumber;
                      if (
                        Number.isFinite(n) &&
                        n >= 0 &&
                        n <= (key === "height" ? 40 : 100)
                      )
                        state.change(
                          replaceElement(
                            c,
                            selected,
                            boundedBox({ ...selected.box, [key]: n / 100 }),
                          ),
                        );
                    }}
                  />
                </label>
              ))}
            </details>
          )}
        </div>
      )}
    </>
  );
}
