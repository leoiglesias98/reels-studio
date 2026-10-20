import { textLayout } from "./typography";
import { layerKeys, reconcileLayers, validateComposition } from "./model";
import type { Artwork, Composition, Rect } from "./model";
export type PixelRect = Rect;
export function pixels(
  r: Rect,
  canvas: { width: number; height: number },
): PixelRect {
  return {
    x: Math.round(r.x * canvas.width),
    y: Math.round(r.y * canvas.height),
    width: Math.max(1, Math.round(r.width * canvas.width)),
    height: Math.max(1, Math.round(r.height * canvas.height)),
  };
}
export function videoGeometry(config: Composition, aspectRatio: number) {
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0 || aspectRatio > 1000)
    throw new Error(
      "Proporção do vídeo inválida. Analise o arquivo novamente.",
    );
  const v = config.video;
  const frame = pixels(v.frame, config.canvas);
  const height =
    (v.fit === "contain"
      ? Math.min(frame.width / aspectRatio, frame.height)
      : Math.max(frame.width / aspectRatio, frame.height)) * v.zoom;
  const rect = {
    width: Math.max(1, Math.round(height * aspectRatio)),
    height: Math.max(1, Math.round(height)),
    x: 0,
    y: 0,
  };
  if (rect.width > 32768 || rect.height > 32768)
    throw new Error(
      "Escala extrema para esta mídia. Reduza o zoom ou use Ajustar.",
    );
  rect.x = Math.round(
    frame.x + (frame.width - rect.width) * v.alignX + v.offsetX * frame.width,
  );
  rect.y = Math.round(
    frame.y +
      (frame.height - rect.height) * v.alignY +
      v.offsetY * frame.height,
  );
  const x = Math.max(0, frame.x, rect.x);
  const y = Math.max(0, frame.y, rect.y);
  const right = Math.min(
    config.canvas.width,
    frame.x + frame.width,
    rect.x + rect.width,
  );
  const bottom = Math.min(
    config.canvas.height,
    frame.y + frame.height,
    rect.y + rect.height,
  );
  return {
    frame,
    rect,
    visible: {
      x,
      y,
      width: config.layers?.hidden.includes("@video")
        ? 0
        : Math.max(0, right - x),
      height: Math.max(0, bottom - y),
    },
    border: v.border,
  };
}
export function buildScene(
  input: Composition,
  aspectRatio: number,
  assets: Record<string, Artwork>,
) {
  const config = validateComposition(reconcileLayers(input));
  const { width, height } = config.canvas;
  return {
    canvas: config.canvas,
    background: config.background,
    video: videoGeometry(config, aspectRatio),
    order: config.layers?.order ?? layerKeys(config),
    hidden: config.layers?.hidden ?? [],
    bands: (["top", "bottom"] as const)
      .filter((edge) => config.bands[edge].enabled)
      .map((edge) => {
        const band = config.bands[edge];
        return {
          ...pixels(
            {
              x: band.x ?? 0,
              y: band.y ?? (edge === "top" ? 0 : 1 - band.height),
              width: band.width ?? 1,
              height: band.height,
            },
            config.canvas,
          ),
          id: edge === "top" ? "@top" : "@bottom",
          color: band.color,
        };
      }),
    texts: config.texts.map((t) => {
      const box = pixels(t, config.canvas);
      return {
        ...t,
        ...box,
        ...textLayout({ ...t, ...box }),
        outside: box.x + box.width > width || box.y + box.height > height,
      };
    }),
    images: config.images.map((layer) => {
      const asset = assets[layer.assetId];
      if (!asset || asset.width <= 0 || asset.height <= 0)
        throw new Error(
          "Uma imagem não está autorizada nesta sessão. Importe-a novamente.",
        );
      const imageWidth = Math.max(1, Math.round(width * layer.width));
      return {
        ...layer,
        x: Math.round(layer.x * width),
        y: Math.round(layer.y * height),
        width: imageWidth,
        height: Math.max(
          1,
          Math.round((imageWidth * asset.height) / asset.width),
        ),
      };
    }),
  };
}
export type Scene = ReturnType<typeof buildScene>;
export const SAFE_PROFILES = {
  reels: { name: "Reels", left: 0.06, right: 0.16, top: 0.12, bottom: 0.22 },
  shorts: { name: "Shorts", left: 0.08, right: 0.16, top: 0.1, bottom: 0.2 },
  tiktok: { name: "TikTok", left: 0.06, right: 0.22, top: 0.1, bottom: 0.23 },
} as const;
export function safeRect(
  profile: keyof typeof SAFE_PROFILES,
  canvas: { width: number; height: number },
) {
  const p = SAFE_PROFILES[profile];
  return pixels(
    {
      x: p.left,
      y: p.top,
      width: 1 - p.left - p.right,
      height: 1 - p.top - p.bottom,
    },
    canvas,
  );
}
