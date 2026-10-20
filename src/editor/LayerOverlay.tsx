import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import type { Artwork, Composition } from "./model";
import { layerBox, replaceLayer, transformLayer } from "./manipulation";
import type { Layer } from "./manipulation";
export function LayerOverlay({
  config,
  assets,
  selected,
  select,
  transient,
  commit,
}: {
  config: Composition;
  assets: Record<string, Artwork>;
  selected: string | null;
  select(id: string): void;
  transient(value: Composition | null): void;
  commit(value: Composition): void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    width: number;
    height: number;
    layer: Layer;
    resize: boolean;
    base: Composition;
    next: Composition;
  } | null>(null);
  const animation = useRef(0);
  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  function start(
    e: PointerEvent<HTMLButtonElement>,
    layer: Layer,
    resize: boolean,
  ) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    select(layer.id);
    const bounds = root.current!.getBoundingClientRect();
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width: bounds.width,
      height: bounds.height,
      layer,
      resize,
      base: config,
      next: config,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const layer = transformLayer(
      g.layer,
      layerBox(g.layer, g.base, assets),
      (e.clientX - g.x) / g.width,
      (e.clientY - g.y) / g.height,
      g.resize,
      !e.altKey,
    );
    g.next = replaceLayer(g.base, layer);
    if (!animation.current)
      animation.current = requestAnimationFrame(() => {
        animation.current = 0;
        if (gesture.current) transient(gesture.current.next);
      });
  }
  function finish(e: PointerEvent<HTMLButtonElement>, cancel = false) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    cancelAnimationFrame(animation.current);
    animation.current = 0;
    gesture.current = null;
    if (!cancel && g.next !== g.base) commit(g.next);
    transient(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  }
  return (
    <div ref={root} className="manipulation" aria-label="Camadas interativas">
      {[...config.texts, ...config.images].map((layer, index) => {
        const box = layerBox(layer, config, assets),
          active = selected === layer.id;
        const name =
          "text" in layer
            ? `texto ${config.texts.indexOf(layer) + 1}`
            : `imagem ${config.images.indexOf(layer) + 1}`;
        const handlers = {
          onPointerMove: move,
          onPointerUp: (e: PointerEvent<HTMLButtonElement>) => finish(e),
          onPointerCancel: (e: PointerEvent<HTMLButtonElement>) =>
            finish(e, true),
          onLostPointerCapture: (e: PointerEvent<HTMLButtonElement>) =>
            finish(e, true),
        };
        return (
          <div
            className={`layer-box ${active ? "selected" : ""}`}
            key={layer.id}
            style={{
              left: `${box.x * 100}%`,
              top: `${box.y * 100}%`,
              width: `${box.width * 100}%`,
              height: `${box.height * 100}%`,
              zIndex: index + 1,
            }}
          >
            <button
              className="layer-hit"
              aria-label={`Mover ${name}`}
              aria-pressed={active}
              onFocus={() => select(layer.id)}
              onPointerDown={(e) => start(e, layer, false)}
              {...handlers}
              onKeyDown={(e) => {
                if (e.key === "Delete" || e.key === "Backspace") {
                  e.preventDefault();
                  commit({
                    ...config,
                    texts: config.texts.filter((t) => t.id !== layer.id),
                    images: config.images.filter((i) => i.id !== layer.id),
                  });
                  return;
                }
                if (e.key === "Escape") {
                  gesture.current = null;
                  transient(null);
                  return;
                }
                if (
                  !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                    e.key,
                  )
                )
                  return;
                e.preventDefault();
                const step = e.shiftKey ? 10 : 1;
                commit(
                  replaceLayer(
                    config,
                    transformLayer(
                      layer,
                      box,
                      (e.key === "ArrowLeft"
                        ? -step
                        : e.key === "ArrowRight"
                          ? step
                          : 0) / config.canvas.width,
                      (e.key === "ArrowUp"
                        ? -step
                        : e.key === "ArrowDown"
                          ? step
                          : 0) / config.canvas.height,
                      false,
                      false,
                    ),
                  ),
                );
              }}
            />
            {active && (
              <button
                className="layer-resize"
                aria-label={`Redimensionar ${name}`}
                onPointerDown={(e) => start(e, layer, true)}
                {...handlers}
                onKeyDown={(e) => {
                  if (
                    ![
                      "ArrowLeft",
                      "ArrowRight",
                      "ArrowUp",
                      "ArrowDown",
                    ].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  const n = e.shiftKey ? 10 : 1;
                  commit(
                    replaceLayer(
                      config,
                      transformLayer(
                        layer,
                        box,
                        (e.key === "ArrowLeft"
                          ? -n
                          : e.key === "ArrowRight"
                            ? n
                            : 0) / config.canvas.width,
                        (e.key === "ArrowUp"
                          ? -n
                          : e.key === "ArrowDown"
                            ? n
                            : 0) / config.canvas.height,
                        true,
                      ),
                    ),
                  );
                }}
              />
            )}
          </div>
        );
      })}
      {selected && (
        <>
          <span className="snap-axis horizontal" />
          <span className="snap-axis vertical" />
        </>
      )}
    </div>
  );
}
