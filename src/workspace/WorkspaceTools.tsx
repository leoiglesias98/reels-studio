import { useEffect, useRef } from "react";
import { Icon } from "../components/Icon";
import type { WorkspaceState } from "./useWorkspace";
export function WorkspaceTools({ state }: { state: WorkspaceState }) {
  const p = state.preferences;
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const closeOutside = (event: Event) => {
      if (
        menu.current?.open &&
        event.target instanceof Node &&
        !menu.current.contains(event.target)
      )
        menu.current.open = false;
    };
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);
  return (
    <section className="workspace-tools" aria-label="Layout do Estúdio">
      <div className="workspace-title">
        <span className="eyebrow">COMPOSIÇÃO</span>
        <strong>
          9:16 <span>1080 × 1920</span>
        </strong>
      </div>
      <div className="workspace-toggles">
        <button
          className="tertiary"
          aria-pressed={p.batch && !p.focus}
          aria-expanded={p.batch && !p.focus}
          aria-controls="studio-batch"
          title="Recolher ou expandir vídeos e camadas"
          onClick={() =>
            state.update({ batch: p.focus ? true : !p.batch, focus: false })
          }
        >
          <Icon name="Biblioteca" />
          Vídeos e camadas
        </button>
        <button
          className="tertiary"
          aria-pressed={p.properties && !p.focus}
          aria-expanded={p.properties && !p.focus}
          aria-controls="studio-properties"
          title="Recolher ou expandir propriedades"
          onClick={() =>
            state.update({
              properties: p.focus ? true : !p.properties,
              focus: false,
            })
          }
        >
          <Icon name="Configurações" />
          Propriedades
        </button>
        <button
          className="tertiary"
          aria-pressed={p.focus}
          title="Priorizar a prévia sem alterar a composição"
          onClick={() => state.update({ focus: !p.focus })}
        >
          <Icon name="focus" />
          {p.focus ? "Sair do foco" : "Foco no canvas"}
        </button>
        <details
          className="layout-options"
          ref={menu}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              if (menu.current) {
                menu.current.open = false;
                menu.current.querySelector("summary")?.focus();
              }
            }
          }}
        >
          <summary>Layout</summary>
          <div className="layout-popover">
            <p>Arraste as divisórias em janelas largas ou use estes campos.</p>
            <label>
              Largura de vídeos (px)
              <input
                type="number"
                min={200}
                max={360}
                step={1}
                value={p.batchWidth}
                onChange={(e) => {
                  const n = e.target.valueAsNumber;
                  if (Number.isInteger(n) && n >= 200 && n <= 360)
                    state.update({ batchWidth: n });
                }}
              />
            </label>
            <label>
              Largura de propriedades (px)
              <input
                type="number"
                min={280}
                max={420}
                step={1}
                value={p.propertiesWidth}
                onChange={(e) => {
                  const n = e.target.valueAsNumber;
                  if (Number.isInteger(n) && n >= 280 && n <= 420)
                    state.update({ propertiesWidth: n });
                }}
              />
            </label>
            <button className="secondary" onClick={() => state.reset()}>
              Restaurar layout padrão
            </button>
          </div>
        </details>
      </div>
      {state.storageFailed && (
        <p className="layout-warning" role="status">
          Layout disponível nesta janela. Não foi possível guardar a preferência
          para a próxima abertura.
        </p>
      )}
    </section>
  );
}
