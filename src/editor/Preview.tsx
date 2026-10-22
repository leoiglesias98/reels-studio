import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
} from "react";
import type { Item, LibraryClient } from "../library/types";
import { formatDuration } from "../library/types";
import { fitSafeArea, replaceLayer } from "./manipulation";
import { LayerOverlay } from "./LayerOverlay";
import { elements, replaceElement, framing } from "./elements";
import { FONT_FAMILIES } from "./model";
import type { Artwork, ArtworkClient, Composition } from "./model";
import { buildScene, safeRect, SAFE_PROFILES } from "./scene";
import { readViewPreferences, saveViewPreferences } from "./viewPreferences";
import { paintScene } from "./paint";
export function Preview({
  item,
  config,
  assets,
  client,
  artwork,
  selected = null,
  select = () => {},
  onChange,
  onRelink,
  focused = false,
}: {
  item: Item;
  config: Composition;
  assets: Record<string, Artwork>;
  client: LibraryClient;
  artwork: ArtworkClient;
  selected?: string | null;
  select?(id: string): void;
  onChange?(config: Composition): void;
  onRelink?(layerId: string): void;
  focused?: boolean;
}) {
  const [transient, setTransient] = useState<Composition | null>(null);
  const [safeError, setSafeError] = useState("");
  const [previewScale, setPreviewScale] = useState(1);
  const [fitWidth, setFitWidth] = useState(340);
  const viewerRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const resize = () => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      const available =
        window.innerHeight -
        Math.max(0, viewer.getBoundingClientRect().top + window.scrollY) -
        (focused ? 100 : 140);
      const width = Math.round(
        Math.max(
          200,
          Math.min(
            focused ? 560 : 420,
            (available * config.canvas.width) / config.canvas.height,
          ),
        ),
      );
      setFitWidth((old) => (old === width ? old : width));
    };
    resize();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    if (viewerRef.current) observer?.observe(viewerRef.current);
    window.addEventListener("resize", resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [config.canvas.width, config.canvas.height, focused]);
  useLayoutEffect(() => {
    setTransient(null);
  }, [config, item.id]);
  const visual = transient ?? config;
  const sourceUrl = client.preview(item.id);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imagesRef = useRef<Record<string, CanvasImageSource>>({});
  const [fontsReady, setFontsReady] = useState(false);
  const [fontError, setFontError] = useState("");
  const [imageError, setImageError] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [mediaState, setMediaState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [guide, setGuide] = useState<keyof typeof SAFE_PROFILES>(
    () => readViewPreferences().profile,
  );
  const [showGuides, setShowGuides] = useState(
    () => readViewPreferences().safe,
  );
  useEffect(
    () => saveViewPreferences({ safe: showGuides, profile: guide }),
    [showGuides, guide],
  );
  const fontKey = [
    ...new Set(config.texts.map((t) => `${t.font}:${t.weight ?? 400}`)),
  ]
    .sort()
    .join(",");
  const imageKey = [
    ...new Set(config.images.map((image) => image.assetId)),
  ].join(",");
  const sceneResult = useMemo(() => {
    try {
      return {
        scene: buildScene(visual, item.metadata?.aspect_ratio ?? 0, assets),
        error: "",
      };
    } catch (error) {
      return {
        scene: null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }, [visual, item.metadata?.aspect_ratio, assets]);
  const { scene } = sceneResult;
  const paint = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !scene) return;
    const video = videoRef.current;
    paintScene(
      ctx,
      scene,
      fontsReady && video && video.readyState >= 2 ? video : null,
      imagesRef.current,
    );
  }, [scene, fontsReady]);
  const latestPaint = useRef(paint);
  useLayoutEffect(() => {
    latestPaint.current = paint;
  }, [paint]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || typeof video.requestVideoFrameCallback !== "function") return;
    // loadeddata/canplay can precede the first drawable paused frame in Chromium.
    // One callback per source, not a continuous loop while paused; use current fonts/scene.
    const id = video.requestVideoFrameCallback(() => latestPaint.current());
    return () => video.cancelVideoFrameCallback(id);
  }, [item.id, sourceUrl]);
  useEffect(() => {
    let cancelled = false;
    if (!document.fonts) {
      setFontError(
        "Fontes indisponíveis neste ambiente. Prévia tipográfica não validada.",
      );
      return;
    }
    setFontsReady(false);
    setFontError("");
    Promise.all(
      (fontKey ? fontKey.split(",") : []).map((key) => {
        const [font, weight] = key.split(":");
        return document.fonts.load(
          `${weight} 72px "${FONT_FAMILIES[font as keyof typeof FONT_FAMILIES]}"`,
        );
      }),
    )
      .then((loaded) => {
        if (cancelled) return;
        if (loaded.some((fonts) => fonts.length === 0)) {
          setFontError("Não foi possível carregar as fontes locais.");
          return;
        }
        setFontsReady(true);
      })
      .catch(() => {
        if (!cancelled) setFontError("Falha ao carregar fontes locais.");
      });
    return () => {
      cancelled = true;
    };
  }, [fontKey]);
  useEffect(() => {
    let cancelled = false;
    const images: HTMLImageElement[] = [];
    imagesRef.current = {};
    setImageError("");
    setImageLoading(!!imageKey);
    const promises = (imageKey ? imageKey.split(",") : []).map(
      (id) =>
        new Promise<[string, HTMLImageElement]>((resolve, reject) => {
          const image = new Image();
          image.crossOrigin = "anonymous";
          images.push(image);
          image.onload = () => resolve([id, image]);
          image.onerror = () =>
            reject(
              new Error(
                `Imagem indisponível ou alterada: ${assets[id]?.name ?? id}. Use Substituir imagem nas propriedades da camada.`,
              ),
            );
          image.src = artwork.url(id);
        }),
    );
    Promise.allSettled(promises).then((results) => {
      if (cancelled) return;
      imagesRef.current = Object.fromEntries(
        results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
      );
      setImageError(
        results
          .flatMap((r) => (r.status === "rejected" ? [String(r.reason)] : []))
          .join(" "),
      );
      setImageLoading(false);
    });
    return () => {
      cancelled = true;
      images.forEach((image) => {
        image.onload = null;
        image.onerror = null;
        image.src = "";
      });
    };
  }, [imageKey, artwork, assets]);
  useEffect(() => {
    paint();
  }, [paint, imageLoading, imageError, mediaState]);
  useEffect(() => {
    if (!playing) return;
    let animation = 0;
    let last = 0;
    const frame = (now: number) => {
      if (now - last >= 1000 / 30) {
        paint();
        last = now;
      }
      animation = requestAnimationFrame(frame);
    };
    animation = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animation);
  }, [playing, paint]);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setMediaState("loading");
    setPlaying(false);
    setTime(0);
  }, [item.id]);
  useEffect(() => {
    const video = videoRef.current;
    // StrictMode replays effects on the same DOM node; restore a source removed by cleanup.
    if (video && video.getAttribute("src") !== sourceUrl) {
      video.src = sourceUrl;
      video.load();
    }
    return () => {
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [item.id, sourceUrl]);
  const safe = safeRect(guide, config.canvas);
  const failed =
    sceneResult.error ||
    fontError ||
    (mediaState === "error"
      ? "Vídeo ausente, alterado ou incompatível com o WebView2. Não há prévia de vídeo confiável."
      : "");
  return (
    <section
      ref={viewerRef}
      className="editor-viewer"
      aria-label="Visualizador de composição"
      onKeyDown={(e) => {
        if (e.altKey && e.shiftKey && e.code === "KeyS") {
          e.preventDefault();
          setShowGuides((v) => !v);
        }
      }}
    >
      <div className="viewer-toolbar">
        <div className="viewer-heading">
          <span>PRÉVIA LOCAL</span>
          <span>
            {config.canvas.width} × {config.canvas.height} · 9:16
          </span>
        </div>
        <div className="framing-status" role="status">
          <span>
            {config.layers?.hidden.includes("@video")
              ? "Vídeo oculto · áudio preservado"
              : config.video.mode === "contain"
                ? "AJUSTAR · imagem inteira"
                : config.video.mode === "cover"
                  ? "PREENCHER · com recorte"
                  : "LIVRE · personalizado"}
          </span>
          {scene && !config.layers?.hidden.includes("@video") && (
            <span>
              {scene.video.visible.width + 1 < scene.video.rect.width ||
              scene.video.visible.height + 1 < scene.video.rect.height
                ? "Parte da imagem fica fora da composição"
                : "Enquadramento completo"}
            </span>
          )}
        </div>
        {onChange && (
          <div
            className="framing-quick"
            role="group"
            aria-label="Modos de enquadramento"
          >
            {(
              [
                ["contain", "Ajustar"],
                ["cover", "Preencher"],
                ["custom", "Livre"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                aria-pressed={config.video.mode === mode}
                disabled={config.layers?.locked.includes("@video")}
                onClick={() => {
                  select("@video");
                  onChange(framing(config, mode));
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div
        className="composition-wrap"
        style={{
          aspectRatio: `${config.canvas.width}/${config.canvas.height}`,
          width: `min(100%, ${fitWidth * previewScale}px)`,
        }}
      >
        <video
          className="composition-source"
          key={item.id}
          ref={videoRef}
          crossOrigin="anonymous"
          preload="metadata"
          playsInline
          src={sourceUrl}
          aria-hidden="true"
          tabIndex={-1}
          onLoadStart={() => {
            setMediaState("loading");
            setPlaying(false);
            setTime(0);
          }}
          onLoadedData={() => {
            setMediaState("ready");
            paint();
          }}
          onCanPlay={paint}
          onSeeked={paint}
          onError={() => {
            setMediaState("error");
            setPlaying(false);
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        />
        <canvas
          ref={canvasRef}
          width={config.canvas.width}
          height={config.canvas.height}
          aria-label={`Composição de ${item.name}`}
          data-testid="composition-canvas"
        />
        {showGuides && (
          <svg
            className="safe-guides"
            viewBox={`0 0 ${config.canvas.width} ${config.canvas.height}`}
            role="img"
            aria-label={`Guia aproximada ${SAFE_PROFILES[guide].name}`}
          >
            <rect
              x={safe.x}
              y={safe.y}
              width={safe.width}
              height={safe.height}
              fill="none"
              stroke="#a1f0d3"
              strokeWidth="3"
              strokeDasharray="14 10"
            />
            <text x={safe.x + 12} y={safe.y + 32} fill="#a1f0d3" fontSize="24">
              ÁREA SEGURA APROXIMADA
            </text>
          </svg>
        )}
        {onChange && (
          <LayerOverlay
            config={visual}
            assets={assets}
            selected={selected}
            select={select}
            transient={setTransient}
            commit={onChange}
          />
        )}
        {(failed ||
          !fontsReady ||
          mediaState === "loading" ||
          imageLoading) && (
          <div
            className="composition-notice"
            role={failed ? "alert" : "status"}
          >
            {failed ||
              (imageLoading
                ? "Carregando imagem local…"
                : !fontsReady
                  ? "Carregando fontes locais…"
                  : "Carregando vídeo local…")}
            <small>
              Composição incompleta enquanto a mídia não está disponível.
            </small>
          </div>
        )}
      </div>
      <div className="playback-controls">
        <button
          className="secondary"
          disabled={mediaState !== "ready"}
          onClick={() => {
            const video = videoRef.current;
            if (!video) return;
            if (video.paused)
              void video.play().catch(() => setMediaState("error"));
            else video.pause();
          }}
        >
          {playing ? "Pausar" : "Reproduzir"}
        </button>
        <span>
          {formatDuration(time)} /{" "}
          {formatDuration(item.metadata?.duration ?? 0)}
        </span>
        <label className="sr-only" htmlFor="editor-seek">
          Posição de reprodução
        </label>
        <input
          id="editor-seek"
          type="range"
          min={0}
          max={item.metadata?.duration ?? 0}
          step={0.05}
          value={time}
          disabled={mediaState !== "ready"}
          onChange={(event) => {
            const video = videoRef.current;
            if (video) {
              video.currentTime = Number(event.target.value);
              setTime(Number(event.target.value));
            }
          }}
        />
      </div>
      {scene?.texts
        .filter(
          (t) =>
            !config.layers?.hidden.includes(t.id) &&
            t.text &&
            (t.overflow || t.unsupported || t.outside),
        )
        .map((t) => (
          <p className="text-warning" role="alert" key={t.id}>
            {t.outside
              ? t.layout === "wrap"
                ? "Caixa de texto fora do canvas. Reposicione ou reduza a caixa antes de exportar."
                : "Modelo antigo: caixa fora do canvas será recortada; reposicione ou ative Quebra automática."
              : t.unsupported
                ? "Caractere indisponível na fonte local. A exportação recusará este texto; use acentos pré-compostos e confira a fonte."
                : t.layout === "wrap"
                  ? "Texto excede a caixa. Aumente a altura/largura ou reduza o tamanho; a exportação será bloqueada para evitar corte."
                  : "Modelo antigo: texto pode estar recortado. Ative Quebra automática para reorganizar sem truncar."}
          </p>
        ))}
      <div className="guide-controls">
        <label>
          Zoom da prévia{" "}
          <select
            value={previewScale}
            onChange={(e) => setPreviewScale(Number(e.target.value))}
          >
            <option value={0.75}>75%</option>
            <option value={1}>Ajustar à janela</option>
            <option value={1.25}>125%</option>
            <option value={1.5}>150%</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            aria-keyshortcuts="Alt+Shift+S"
            checked={showGuides}
            onChange={(event) => setShowGuides(event.target.checked)}
          />{" "}
          Área segura
        </label>
        <label>
          <span className="sr-only">Guia de plataforma</span>
          <select
            value={guide}
            onChange={(event) =>
              setGuide(event.target.value as keyof typeof SAFE_PROFILES)
            }
          >
            {Object.entries(SAFE_PROFILES).map(([key, profile]) => (
              <option key={key} value={key}>
                {profile.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {onChange && selected && (
        <button
          className="secondary"
          onClick={() => {
            const element = elements(config, assets).find(
              (t) => t.id === selected,
            );
            if (!element || config.layers?.locked.includes(selected)) return;
            try {
              const area = {
                x: safe.x / config.canvas.width,
                y: safe.y / config.canvas.height,
                width: safe.width / config.canvas.width,
                height: safe.height / config.canvas.height,
              };
              if (element.layer)
                onChange(
                  replaceLayer(
                    config,
                    fitSafeArea(element.layer, config, assets, area),
                  ),
                );
              else {
                const b = element.box,
                  scale = Math.min(
                    1,
                    area.width / b.width,
                    area.height / b.height,
                  );
                const width = b.width * scale,
                  height = b.height * scale;
                onChange(
                  replaceElement(config, element, {
                    width,
                    height,
                    x: area.x + (area.width - width) / 2,
                    y: area.y + (area.height - height) / 2,
                  }),
                );
              }
              setSafeError("");
            } catch (error) {
              setSafeError(
                error instanceof Error
                  ? error.message
                  : "Não foi possível enquadrar na guia.",
              );
            }
          }}
        >
          Enquadrar camada na área segura
        </button>
      )}
      {imageError && (
        <div className="asset-warning" role="alert">
          <strong>Prévia incompleta · imagem ausente</strong>
          <p>
            {imageError} A exportação revalida os recursos e não ignora falhas.
          </p>
          {config.images.map((layer, i) => (
            <button
              key={layer.id}
              className="secondary"
              disabled={
                !onRelink ||
                !onChange ||
                config.layers?.locked.includes(layer.id)
              }
              onClick={() => onRelink?.(layer.id)}
            >
              Substituir imagem {i + 1}
            </button>
          ))}
        </div>
      )}
      {safeError && <p role="alert">{safeError}</p>}
      <details className="viewer-help">
        <summary>Sobre esta prévia</summary>
        <p className="viewer-note">
          Guias aproximadas, não incluídas na composição. Interfaces das redes
          variam. Cores e antialiasing podem diferir da exportação FFmpeg.
        </p>
      </details>
    </section>
  );
}
