import { useEffect, useRef } from "react";
import type { RefObject } from "react";
export function PanelResize({
  side,
  width,
  root,
  commit,
}: {
  side: "batch" | "properties";
  width: number;
  root: RefObject<HTMLDivElement | null>;
  commit(width: number): void;
}) {
  const min = side === "batch" ? 200 : 280,
    max = side === "batch" ? 360 : 420;
  const gesture = useRef<{
    start: number;
    width: number;
    next: number;
    frame: number;
  } | null>(null);
  const variable = side === "batch" ? "--batch-width" : "--properties-width";
  const clamp = (n: number) => Math.round(Math.min(max, Math.max(min, n)));
  useEffect(
    () => () => {
      if (gesture.current) cancelAnimationFrame(gesture.current.frame);
    },
    [],
  );
  function finish(apply: boolean) {
    const g = gesture.current;
    if (!g) return;
    cancelAnimationFrame(g.frame);
    gesture.current = null;
    root.current?.style.setProperty(variable, `${apply ? g.next : width}px`);
    if (apply) commit(g.next);
  }
  return (
    <div
      className={`panel-resize resize-${side}`}
      role="separator"
      tabIndex={0}
      aria-label={
        side === "batch"
          ? "Largura do painel de vídeos"
          : "Largura do painel de propriedades"
      }
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels; use setas para ajustar`}
      title="Arraste ou use as setas. Escape cancela."
      onPointerDown={(e) => {
        if (e.button !== 0 || gesture.current) return;
        e.preventDefault();
        e.currentTarget.focus();
        e.currentTarget.setPointerCapture(e.pointerId);
        const actual =
          root.current
            ?.querySelector(
              side === "batch" ? ".editor-batch" : ".workspace-properties",
            )
            ?.getBoundingClientRect().width ?? width;
        gesture.current = {
          start: e.clientX,
          width: actual,
          next: clamp(actual),
          frame: 0,
        };
      }}
      onPointerMove={(e) => {
        const g = gesture.current;
        if (!g) return;
        g.next = clamp(
          g.width + (e.clientX - g.start) * (side === "batch" ? 1 : -1),
        );
        if (!g.frame)
          g.frame = requestAnimationFrame(() => {
            g.frame = 0;
            root.current?.style.setProperty(variable, `${g.next}px`);
          });
      }}
      onPointerUp={(e) => {
        finish(true);
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => finish(false)}
      onLostPointerCapture={() => finish(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          finish(false);
          e.stopPropagation();
          return;
        }
        let n: number | undefined;
        if (e.key === "Home") n = min;
        if (e.key === "End") n = max;
        if (["ArrowLeft", "ArrowRight"].includes(e.key))
          n =
            width +
            (e.key === "ArrowRight" ? 1 : -1) *
              (side === "batch" ? 1 : -1) *
              (e.shiftKey ? 32 : 16);
        if (n !== undefined) {
          e.preventDefault();
          commit(clamp(n));
        }
      }}
    >
      <span aria-hidden="true" />
    </div>
  );
}
