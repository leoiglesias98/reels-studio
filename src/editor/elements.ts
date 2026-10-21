import { defaultComposition, layerKeys, reconcileLayers } from "./model";
import type { Artwork, Composition, Rect } from "./model";
import { layerBox, replaceLayer, transformLayer } from "./manipulation";
import type { Layer } from "./manipulation";
export type Element = {
  id: string;
  name: string;
  kind: "video" | "band" | "text" | "image";
  box: Rect;
  layer?: Layer;
  edge?: "top" | "bottom";
};
/** Interactive numeric edits keep a reachable box. Loading legacy data remains lossless. */
export function boundedBox(box: Rect): Rect {
  const width = Math.min(1, Math.max(0.01, box.width));
  const height = Math.min(1, Math.max(0.01, box.height));
  return {
    width,
    height,
    x: Math.max(0, Math.min(1 - width, box.x)),
    y: Math.max(0, Math.min(1 - height, box.y)),
  };
}
export function elements(
  c: Composition,
  assets: Record<string, Artwork>,
): Element[] {
  const all: Element[] = [
    {
      id: "@video",
      name: "Vídeo principal",
      kind: "video",
      box: c.video.frame,
    },
    ...(["top", "bottom"] as const)
      .filter((edge) => c.bands[edge].enabled)
      .map((edge) => ({
        id: edge === "top" ? "@top" : "@bottom",
        name: edge === "top" ? "Faixa superior" : "Faixa inferior",
        kind: "band" as const,
        edge,
        box: {
          x: c.bands[edge].x ?? 0,
          y: c.bands[edge].y ?? (edge === "top" ? 0 : 1 - c.bands[edge].height),
          width: c.bands[edge].width ?? 1,
          height: c.bands[edge].height,
        },
      })),
    ...c.texts.map((layer, index) => ({
      id: layer.id,
      name: `texto ${index + 1}`,
      kind: "text" as const,
      box: layerBox(layer, c, assets),
      layer,
    })),
    ...c.images.map((layer, index) => ({
      id: layer.id,
      name: `imagem ${index + 1}`,
      kind: "image" as const,
      box: layerBox(layer, c, assets),
      layer,
    })),
  ];
  return (c.layers?.order ?? layerKeys(c)).flatMap((id) =>
    all.filter((e) => e.id === id),
  );
}
export function replaceElement(
  c: Composition,
  e: Element,
  box: Rect,
): Composition {
  if (e.kind === "video")
    return { ...c, video: { ...c.video, frame: box, mode: "custom" } };
  if (e.kind === "band" && e.edge)
    return {
      ...c,
      bands: { ...c.bands, [e.edge]: { ...c.bands[e.edge], ...box } },
    };
  return e.layer
    ? replaceLayer(c, {
        ...e.layer,
        ...("height" in e.layer
          ? box
          : { x: box.x, y: box.y, width: box.width }),
      })
    : c;
}
export function centerElement(
  c: Composition,
  e: Element,
  axis: "x" | "y",
): Composition {
  const size = axis === "x" ? e.box.width : e.box.height;
  const position = (1 - size) / 2;
  return replaceElement(c, e, {
    ...e.box,
    [axis]: e.kind === "video" ? position : Math.max(0, position),
  });
}
export function transformElement(
  c: Composition,
  e: Element,
  dx: number,
  dy: number,
  resize: boolean,
  snap = true,
): Composition {
  if (c.layers?.locked.includes(e.id)) return c;
  if (e.layer)
    return replaceLayer(
      c,
      transformLayer(e.layer, e.box, dx, dy, resize, snap),
    );
  const box = e.box;
  let next: Rect;
  if (e.kind === "video") {
    if (resize) {
      if (Math.abs((dy * box.width) / box.height) > Math.abs(dx))
        dx = (dy * box.width) / box.height;
      const scale = Math.max(
        Math.max(0.01 / box.width, 0.01 / box.height),
        Math.min(1 + dx / box.width, 4 / box.width, 4 / box.height),
      );
      next = { ...box, width: box.width * scale, height: box.height * scale };
    } else {
      const align = (value: number, size: number) =>
        snap
          ? ([0, (1 - size) / 2, 1 - size].find(
              (n) => Math.abs(value - n) < 0.008,
            ) ?? value)
          : value;
      next = {
        ...box,
        x: Math.max(-4, Math.min(4, align(box.x + dx, box.width))),
        y: Math.max(-4, Math.min(4, align(box.y + dy, box.height))),
      };
    }
  } else {
    const transformed = transformLayer(
      {
        ...box,
        id: e.id,
        text: "",
        font: "sans",
        size: 16,
        color: "#ffffff",
        align: "left",
      },
      box,
      dx,
      dy,
      resize,
      snap,
    );
    next = {
      x: transformed.x,
      y: transformed.y,
      width: transformed.width,
      height: "height" in transformed ? transformed.height : box.height,
    };
    if (e.kind === "band") next.height = Math.min(0.4, next.height);
  }
  return replaceElement(c, e, next);
}
export function framing(
  c: Composition,
  mode: "contain" | "cover" | "custom",
): Composition {
  if (mode === "custom") return { ...c, video: { ...c.video, mode } };
  const f = c.video.frame;
  const width = Math.min(1, f.width),
    height = Math.min(1, f.height);
  return {
    ...c,
    video: {
      ...c.video,
      mode,
      fit: mode,
      zoom: 1,
      alignX: 0.5,
      alignY: 0.5,
      offsetX: 0,
      offsetY: 0,
      frame: {
        width,
        height,
        x: Math.max(0, Math.min(f.x, 1 - width)),
        y: Math.max(0, Math.min(f.y, 1 - height)),
      },
    },
  };
}
export function restoreFraming(c: Composition): Composition {
  return {
    ...c,
    video: { ...defaultComposition().video, border: c.video.border },
  };
}
export function flagLayer(
  c: Composition,
  id: string,
  flag: "locked" | "hidden",
): Composition {
  const next = reconcileLayers(c),
    state = next.layers!;
  return {
    ...next,
    layers: {
      ...state,
      [flag]: state[flag].includes(id)
        ? state[flag].filter((k) => k !== id)
        : [...state[flag], id],
    },
  };
}
export function reorderLayer(
  c: Composition,
  id: string,
  step: number,
): Composition {
  const next = reconcileLayers(c),
    order = [...next.layers!.order],
    i = order.indexOf(id),
    j = Math.max(0, Math.min(order.length - 1, i + step));
  if (i < 0 || c.layers?.locked.includes(id)) return c;
  [order[i], order[j]] = [order[j], order[i]];
  return { ...next, layers: { ...next.layers!, order } };
}
export function removeElement(c: Composition, id: string): Composition {
  if (c.layers?.locked.includes(id)) return c;
  if (id === "@video")
    return c.layers?.hidden.includes(id) ? c : flagLayer(c, id, "hidden");
  if (id === "@top" || id === "@bottom") {
    const edge = id === "@top" ? "top" : "bottom";
    return {
      ...c,
      bands: { ...c.bands, [edge]: { ...c.bands[edge], enabled: false } },
    };
  }
  return reconcileLayers({
    ...c,
    texts: c.texts.filter((t) => t.id !== id),
    images: c.images.filter((i) => i.id !== id),
  });
}
