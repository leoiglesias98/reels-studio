import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import type { Artwork, Composition } from "./model";
import { elements, removeElement, transformElement } from "./elements";
import type { Element } from "./elements";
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
    layer: Element;
    resize: boolean;
    base: Composition;
    next: Composition;
  } | null>(null);
  const animation = useRef(0);
  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  function start(
    e: PointerEvent<HTMLButtonElement>,
    layer: Element,
    resize: boolean,
  ) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    select(layer.id);
    if (config.layers?.locked.includes(layer.id)) return;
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
    g.next = transformElement(
      g.base,
      g.layer,
      (e.clientX - g.x) / g.width,
      (e.clientY - g.y) / g.height,
      g.resize,
      !e.altKey,
    );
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
      {elements(config, assets)
        .filter((e) => !config.layers?.hidden.includes(e.id))
        .map((layer, index) => {
          const box = layer.box,
            active = selected === layer.id;
          const name =
            layer.kind === "video"
              ? "vídeo principal"
              : layer.name.toLocaleLowerCase();
          const locked = config.layers?.locked.includes(layer.id);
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
              className={`layer-box ${active ? "selected" : ""} ${locked ? "locked" : ""}`}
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
                title={`Mover ${name} · setas para precisão`}
                aria-label={`Mover ${name}`}
                aria-pressed={active}
                onFocus={() => select(layer.id)}
                onPointerDown={(e) => start(e, layer, false)}
                {...handlers}
                onKeyDown={(e) => {
                  if (e.key === "Delete" || e.key === "Backspace") {
                    e.preventDefault();
                    commit(removeElement(config, layer.id));
                    return;
                  }
                  if (e.key === "Escape") {
                    cancelAnimationFrame(animation.current);
                    animation.current = 0;
                    gesture.current = null;
                    transient(null);
                    return;
                  }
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
                  const step = e.shiftKey ? 10 : 1;
                  commit(
                    transformElement(
                      config,
                      layer,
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
                  );
                }}
              />
              {active && !locked && (
                <button
                  className="layer-resize"
                  title={`Redimensionar ${name}`}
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
                      transformElement(
                        config,
                        layer,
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
                        false,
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
