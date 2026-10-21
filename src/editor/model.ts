import { FONT_PACK } from "./fonts";
/** Versioned, serializable editing data. No shell filters, file paths or playback state. */
export type Rect = { x: number; y: number; width: number; height: number };
export type FontKey = "sans" | "serif" | "mono" | keyof typeof FONT_PACK;
export type TextLayer = Rect & {
  id: string;
  text: string;
  font: FontKey;
  size: number;
  color: string;
  align: "left" | "center" | "right";
  layout?: "legacy" | "wrap";
  weight?: 400 | 700;
  padding?: number;
  leading?: number;
};
export type ImageLayer = {
  id: string;
  assetId: string;
  x: number;
  y: number;
  width: number;
  opacity: number;
};
export type LayerState = {
  order: string[];
  locked: string[];
  hidden: string[];
};
export type Band = {
  enabled: boolean;
  height: number;
  color: string;
  x?: number;
  y?: number;
  width?: number;
};
export type Composition = {
  version: 2 | 3 | 4;
  layers?: LayerState;
  canvas: { width: number; height: number };
  background: string;
  video: {
    frame: Rect;
    fit: "contain" | "cover";
    mode?: "contain" | "cover" | "custom";
    zoom: number;
    alignX: number;
    alignY: number;
    offsetX: number;
    offsetY: number;
    border: { width: number; color: string };
  };
  bands: {
    top: Band;
    bottom: Band;
  };
  texts: TextLayer[];
  images: ImageLayer[];
};
export type Artwork = {
  id: string;
  name: string;
  width: number;
  height: number;
  size: number;
  mime: "image/png" | "image/jpeg";
};
export type ArtworkClient = {
  available: boolean;
  importImage(): Promise<Artwork | null>;
  url(id: string): string;
};
export const FONT_FAMILIES: Record<FontKey, string> = {
  sans: "RS Sans",
  serif: "RS Serif",
  mono: "RS Mono",
  ...(Object.fromEntries(
    Object.entries(FONT_PACK).map(([key, f]) => [key, f.family]),
  ) as Record<keyof typeof FONT_PACK, string>),
};
export const FONT_FILES: Record<FontKey, string> = {
  sans: "LiberationSans-Regular.ttf",
  serif: "LiberationSerif-Regular.ttf",
  mono: "LiberationMono-Regular.ttf",
  ...(Object.fromEntries(
    Object.entries(FONT_PACK).map(([key, f]) => [key, `pack/${f.file}`]),
  ) as Record<keyof typeof FONT_PACK, string>),
};
export function defaultComposition(): Composition {
  return {
    version: 4,
    layers: {
      order: ["@top", "@bottom", "@video", "title"],
      locked: [],
      hidden: [],
    },
    canvas: { width: 1080, height: 1920 },
    background: "#111827",
    video: {
      frame: { x: 0.04, y: 0.21, width: 0.92, height: 0.58 },
      fit: "contain",
      mode: "contain",
      zoom: 1,
      alignX: 0.5,
      alignY: 0.5,
      offsetX: 0,
      offsetY: 0,
      border: { width: 0, color: "#b7c5ff" },
    },
    bands: {
      top: {
        enabled: false,
        height: 0.18,
        color: "#28334d",
        x: 0,
        y: 0,
        width: 1,
      },
      bottom: {
        enabled: false,
        height: 0.16,
        color: "#28334d",
        x: 0,
        y: 0.84,
        width: 1,
      },
    },
    texts: [
      {
        id: "title",
        text: "",
        font: "sans",
        size: 72,
        color: "#ffffff",
        align: "center",
        x: 0.08,
        y: 0.12,
        width: 0.76,
        height: 0.22,
        layout: "wrap",
        weight: 700,
        padding: 12,
        leading: 1.2,
      },
    ],
    images: [],
  };
}
function object(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw new Error("Configuração inválida.");
  return v as Record<string, unknown>;
}
function num(v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
    throw new Error(`Valor deve estar entre ${min} e ${max}.`);
  return v;
}
function color(v: unknown): string {
  if (typeof v !== "string" || !/^#[\da-f]{6}$/i.test(v))
    throw new Error("Use uma cor hexadecimal opaca (#RRGGBB).");
  return v.toLowerCase();
}
function id(v: unknown): string {
  if (typeof v !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(v))
    throw new Error("ID de camada inválido.");
  return v;
}
function rect(v: unknown): Rect {
  const r = object(v);
  return {
    x: num(r.x, 0, 1),
    y: num(r.y, 0, 1),
    width: num(r.width, 0.01, 1),
    height: num(r.height, 0.01, 1),
  };
}
function choice<T extends string>(v: unknown, options: readonly T[]): T {
  if (!options.includes(v as T)) throw new Error("Opção de edição inválida.");
  return v as T;
}
function band(v: unknown, edge: "top" | "bottom") {
  const b = object(v);
  if (typeof b.enabled !== "boolean") throw new Error("Faixa inválida.");
  return {
    enabled: b.enabled,
    height: num(b.height, 0, 0.4),
    color: color(b.color),
    x: num(b.x ?? 0, 0, 1),
    y: num(b.y ?? (edge === "top" ? 0 : 1 - num(b.height, 0, 0.4)), 0, 1),
    width: num(b.width ?? 1, 0.01, 1),
  };
}
export function layerKeys(c: Pick<Composition, "texts" | "images">): string[] {
  return [
    "@top",
    "@bottom",
    "@video",
    ...c.texts.map((t) => t.id),
    ...c.images.map((i) => i.id),
  ];
}
/** UI edits reconcile additions/removals before strict validation; stored data never drops unknown keys. */
export function reconcileLayers(c: Composition): Composition {
  const keys = layerKeys(c),
    old = c.layers;
  return {
    ...c,
    layers: {
      order: [
        ...(old?.order ?? []).filter((k) => keys.includes(k)),
        ...keys.filter((k) => !old?.order.includes(k)),
      ],
      locked: (old?.locked ?? []).filter((k) => keys.includes(k)),
      hidden: (old?.hidden ?? []).filter((k) => keys.includes(k)),
    },
  };
}
/** Rebuilds clean data and rejects non-finite/out-of-range values before painting or applying. */
export function validateComposition(input: unknown): Composition {
  const c = object(input);
  if (c.version !== 1 && c.version !== 2 && c.version !== 3 && c.version !== 4)
    throw new Error("Versão de composição não suportada.");
  const canvas = object(c.canvas);
  const width = num(canvas.width, 256, 4096);
  const height = num(canvas.height, 256, 4096);
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width % 2 ||
    height % 2 ||
    width * height > 16777216
  )
    throw new Error("Canvas precisa de dimensões pares válidas.");
  const v = object(c.video);
  const border = object(v.border);
  const bands = object(c.bands);
  if (
    !Array.isArray(c.texts) ||
    c.texts.length > 8 ||
    !Array.isArray(c.images) ||
    c.images.length > 8
  )
    throw new Error("Use até 8 textos e 8 imagens por composição.");
  const texts: TextLayer[] = c.texts.map((input) => {
    const t = object(input);
    if (
      typeof t.text !== "string" ||
      t.text.length > 1200 ||
      t.text.split("\n").length > 8 ||
      [...t.text].some((char) => {
        const code = char.charCodeAt(0);
        return (code < 32 && code !== 10) || code === 127;
      })
    )
      throw new Error(
        "Texto inválido: até 1.200 caracteres, 8 linhas, sem caracteres de controle.",
      );
    if (t.weight !== undefined && t.weight !== 400 && t.weight !== 700)
      throw new Error("Peso de fonte inválido.");
    return {
      ...rect(t),
      id: id(t.id),
      text: t.text,
      font:
        c.version === 1
          ? choice(t.font, ["sans", "serif"])
          : choice(
              t.font,
              c.version === 4
                ? (Object.keys(FONT_FAMILIES) as FontKey[])
                : ["sans", "serif", "mono"],
            ),
      layout:
        c.version === 1
          ? "legacy"
          : choice(t.layout ?? "legacy", ["legacy", "wrap"] as const),
      weight:
        c.version === 1 ? 400 : (num(t.weight ?? 400, 400, 700) as 400 | 700),
      padding: c.version === 1 ? 0 : num(t.padding ?? 0, 0, 80),
      leading: c.version === 1 ? 1.2 : num(t.leading ?? 1.2, 1, 2),
      size: num(t.size, 16, 200),
      color: color(t.color),
      align: choice(t.align, ["left", "center", "right"]),
    };
  });
  const images: ImageLayer[] = c.images.map((input) => {
    const i = object(input);
    if (typeof i.assetId !== "string" || !/^art-\d+$/.test(i.assetId))
      throw new Error("Imagem deve ser autorizada nesta sessão.");
    return {
      id: id(i.id),
      assetId: i.assetId,
      x: num(i.x, 0, 1),
      y: num(i.y, 0, 1),
      width: num(i.width, 0.02, 1),
      opacity: num(i.opacity, 0, 1),
    };
  });
  const ids = [...texts, ...images].map((layer) => layer.id);
  if (new Set(ids).size !== ids.length)
    throw new Error("IDs de camada repetidos.");
  const keys = layerKeys({ texts, images });
  const rawLayers =
    (c.version === 3 || c.version === 4) && c.layers !== undefined
      ? object(c.layers)
      : { order: keys, locked: [], hidden: [] };
  function checkedKeys(value: unknown, complete: boolean): string[] {
    if (
      !Array.isArray(value) ||
      value.some((k) => typeof k !== "string" || !keys.includes(k)) ||
      new Set(value).size !== value.length ||
      (complete && value.length !== keys.length)
    )
      throw new Error("Ordem ou estado de camadas inválido.");
    return value as string[];
  }
  const layers = {
    order: checkedKeys(rawLayers.order, true),
    locked: checkedKeys(rawLayers.locked, false),
    hidden: checkedKeys(rawLayers.hidden, false),
  };
  const frame =
    c.version === 4
      ? (() => {
          const f = object(v.frame);
          return {
            x: num(f.x, -4, 4),
            y: num(f.y, -4, 4),
            width: num(f.width, 0.01, 4),
            height: num(f.height, 0.01, 4),
          };
        })()
      : rect(v.frame);
  const fit = choice(v.fit, ["contain", "cover"] as const);
  const canonical =
    frame.x >= 0 &&
    frame.y >= 0 &&
    v.zoom === 1 &&
    v.offsetX === 0 &&
    v.offsetY === 0 &&
    frame.x + frame.width <= 1.000000001 &&
    frame.y + frame.height <= 1.000000001;
  const requestedMode =
    (c.version === 3 || c.version === 4) && v.mode !== undefined
      ? choice(v.mode, ["contain", "cover", "custom"] as const)
      : canonical
        ? fit
        : "custom";
  // Legacy advanced edits remain valid, visibly identified as Custom instead of promising no crop.
  const mode =
    requestedMode !== "custom" && (!canonical || requestedMode !== fit)
      ? "custom"
      : requestedMode;
  return {
    version: 4,
    layers,
    canvas: { width, height },
    background: color(c.background),
    video: {
      frame,
      fit,
      mode,
      zoom: num(v.zoom, 0.25, 4),
      alignX: num(v.alignX, 0, 1),
      alignY: num(v.alignY, 0, 1),
      offsetX: num(v.offsetX, -0.5, 0.5),
      offsetY: num(v.offsetY, -0.5, 0.5),
      border: { width: num(border.width, 0, 40), color: color(border.color) },
    },
    bands: {
      top: band(bands.top, "top"),
      bottom: band(bands.bottom, "bottom"),
    },
    texts,
    images,
  };
}
export function serializeComposition(config: Composition): string {
  return JSON.stringify(validateComposition(config));
}
export function validateArtwork(value: unknown): Artwork {
  const a = object(value);
  if (
    typeof a.id !== "string" ||
    !/^art-\d+$/.test(a.id) ||
    typeof a.name !== "string" ||
    a.name.length > 1024
  )
    throw new Error("Resposta de imagem inválida.");
  return {
    id: a.id,
    name: a.name,
    width: num(a.width, 1, 4096),
    height: num(a.height, 1, 4096),
    size: num(a.size, 1, 8 * 1024 * 1024),
    mime: choice(a.mime, ["image/png", "image/jpeg"]),
  };
}
