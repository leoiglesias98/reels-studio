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
import { FONT_FAMILIES } from "./model";
import type { Artwork, ArtworkClient, Composition } from "./model";
import { buildScene, safeRect, SAFE_PROFILES } from "./scene";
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
}: {
  item: Item;
  config: Composition;
  assets: Record<string, Artwork>;
  client: LibraryClient;
  artwork: ArtworkClient;
  selected?: string | null;
  select?(id: string): void;
  onChange?(config: Composition): void;
}) {
  const [transient, setTransient] = useState<Composition | null>(null);
  const [safeError, setSafeError] = useState("");
  const [previewScale, setPreviewScale] = useState(1);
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
  const [guide, setGuide] = useState<keyof typeof SAFE_PROFILES>("reels");
  const [showGuides, setShowGuides] = useState(true);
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
      fontsReady && mediaState === "ready" && video && video.readyState >= 2
        ? video
        : null,
      imagesRef.current,
    );
  }, [scene, fontsReady, mediaState]);
  useEffect(() => {
    let cancelled = false;
    if (!document.fonts) {
      setFontError(
        "Fontes indisponíveis neste ambiente. Prévia tipográfica não validada.",
      );
      return;
    }
    Promise.all(
      Object.values(FONT_FAMILIES).flatMap((font) =>
        [400, 700].map((weight) =>
          document.fonts.load(`${weight} 72px "${font}"`),
        ),
      ),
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
  }, []);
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
                "Imagem indisponível ou alterada. Remova a camada e importe novamente.",
              ),
            );
          image.src = artwork.url(id);
        }),
    );
    Promise.all(promises)
      .then((entries) => {
        if (!cancelled) {
          imagesRef.current = Object.fromEntries(entries);
          setImageLoading(false);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setImageError(String(error));
          setImageLoading(false);
        }
      });
    return () => {
      cancelled = true;
      images.forEach((image) => {
        image.onload = null;
        image.onerror = null;
        image.src = "";
      });
    };
  }, [imageKey, artwork]);
  useEffect(() => {
    paint();
  }, [paint, imageLoading, imageError]);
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
    imageError ||
    (mediaState === "error"
      ? "Vídeo ausente, alterado ou incompatível com o WebView2. Não há prévia de vídeo confiável."
      : "");
  return (
    <section className="editor-viewer" aria-label="Visualizador de composição">
      <div className="viewer-heading">
        <span>PRÉVIA LOCAL</span>
        <span>
          {config.canvas.width} × {config.canvas.height} · 9:16
        </span>
      </div>
      <div
        className="composition-wrap"
        style={{
          aspectRatio: `${config.canvas.width}/${config.canvas.height}`,
          width: `min(100%, ${340 * previewScale}px)`,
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
          onLoadedData={() => setMediaState("ready")}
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
        .filter((t) => t.text && (t.overflow || t.unsupported || t.outside))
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
            <option value={1}>Ajustar</option>
            <option value={1.25}>125%</option>
            <option value={1.5}>150%</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={showGuides}
            onChange={(event) => setShowGuides(event.target.checked)}
          />{" "}
          Guias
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
            const layer = [...config.texts, ...config.images].find(
              (t) => t.id === selected,
            );
            if (!layer) return;
            try {
              onChange(
                replaceLayer(
                  config,
                  fitSafeArea(layer, config, assets, {
                    x: safe.x / config.canvas.width,
                    y: safe.y / config.canvas.height,
                    width: safe.width / config.canvas.width,
                    height: safe.height / config.canvas.height,
                  }),
                ),
              );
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
      {safeError && <p role="alert">{safeError}</p>}
      <p className="viewer-note">
        Guias aproximadas, não incluídas na composição. Interfaces das redes
        variam. Cores e antialiasing podem diferir da exportação FFmpeg.
      </p>
    </section>
  );
}
