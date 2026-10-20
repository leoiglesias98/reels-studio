import type {
  Artwork,
  Composition,
  ImageLayer,
  Rect,
  TextLayer,
} from "./model";
export type Layer = TextLayer | ImageLayer;
export function layerBox(
  layer: Layer,
  config: Composition,
  assets: Record<string, Artwork>,
): Rect {
  return {
    x: layer.x,
    y: layer.y,
    width: layer.width,
    height:
      "height" in layer
        ? layer.height
        : (((layer.width * config.canvas.width) / config.canvas.height) *
            (assets[layer.assetId]?.height ?? 1)) /
          (assets[layer.assetId]?.width ?? 1),
  };
}
const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(min, n), Math.max(min, max));
/** All input comes from a captured gesture, not cumulative deltas. Image aspect stays fixed. */
export function transformLayer(
  layer: Layer,
  box: Rect,
  dx: number,
  dy: number,
  resize: boolean,
  snap = true,
): Layer {
  if (resize) {
    if (
      !("height" in layer) &&
      Math.abs((dy * box.width) / box.height) > Math.abs(dx)
    )
      dx = (dy * box.width) / box.height;
    const width = clamp(
      box.width + dx,
      "height" in layer ? 0.01 : 0.02,
      1 - box.x,
    );
    const height =
      "height" in layer
        ? clamp(box.height + dy, 0.01, 1 - box.y)
        : (width * box.height) / box.width;
    if (!("height" in layer))
      return {
        ...layer,
        width: Math.max(
          0.02,
          Math.min(width, (box.width * (1 - box.y)) / box.height),
        ),
      };
    return { ...layer, width, height };
  }
  let x = clamp(box.x + dx, 0, 1 - box.width),
    y = clamp(box.y + dy, 0, 1 - box.height);
  if (snap) {
    if (Math.abs(x + box.width / 2 - 0.5) < 0.008) x = (1 - box.width) / 2;
    if (Math.abs(y + box.height / 2 - 0.5) < 0.008) y = (1 - box.height) / 2;
  }
  return { ...layer, x, y };
}
export function replaceLayer(config: Composition, layer: Layer): Composition {
  return "text" in layer
    ? {
        ...config,
        texts: config.texts.map((t) => (t.id === layer.id ? layer : t)),
      }
    : {
        ...config,
        images: config.images.map((i) => (i.id === layer.id ? layer : i)),
      };
}

/** Fit a selected layer into an approximate platform guide, preserving artwork aspect. */
export function fitSafeArea(
  layer: Layer,
  config: Composition,
  assets: Record<string, Artwork>,
  safe: Rect,
): Layer {
  const box = layerBox(layer, config, assets);
  if ("height" in layer) {
    const width = Math.min(layer.width, safe.width),
      height = Math.min(layer.height, safe.height);
    return {
      ...layer,
      width,
      height,
      x: clamp(layer.x, safe.x, safe.x + safe.width - width),
      y: clamp(layer.y, safe.y, safe.y + safe.height - height),
    };
  }
  const scale = Math.min(1, safe.width / box.width, safe.height / box.height);
  const width = box.width * scale,
    height = box.height * scale;
  if (width < 0.02)
    throw new Error(
      "Imagem muito estreita para caber na guia com a largura mínima. Use outro enquadramento ou recurso.",
    );
  return {
    ...layer,
    width,
    x: clamp(layer.x, safe.x, safe.x + safe.width - width),
    y: clamp(layer.y, safe.y, safe.y + safe.height - height),
  };
}
