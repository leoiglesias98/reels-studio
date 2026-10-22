import { Icon } from "../components/Icon";
import { FONT_PACK } from "./fonts";
import { FontPicker } from "./FontPicker";
import { boundedBox, framing, restoreFraming } from "./elements";
import type { Composition, ImageLayer, TextLayer } from "./model";
import type { EditorState } from "./useEditor";
function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange(value: number): void;
}) {
  return (
    <label className="edit-control">
      <span>
        {label}
        <span className="control-value" aria-hidden="true">
          {Number(value.toFixed(2))}
          {suffix}
        </span>
      </span>
      <input
        aria-label={label}
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <input
        className="precision-input"
        aria-label={`${label} preciso`}
        type="number"
        value={Number(value.toFixed(3))}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const n = e.target.valueAsNumber;
          if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
        }}
      />
    </label>
  );
}
function Color({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange(value: string): void;
}) {
  return (
    <label className="color-control">
      <span>{label}</span>
      <input
        aria-label={label}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <code>{value}</code>
    </label>
  );
}
export function Controls({ state }: { state: EditorState }) {
  const tab = state.settingsTab,
    setTab = state.setSettingsTab;
  const config = state.draft;
  const update = (part: Partial<Composition>) =>
    state.change({ ...config, ...part });
  const video = (part: Partial<Composition["video"]>) =>
    update({
      video: {
        ...config.video,
        ...part,

        ...("zoom" in part ||
        "offsetX" in part ||
        "offsetY" in part ||
        "frame" in part
          ? { mode: "custom" as const }
          : {}),
      },
    });
  const text = (id: string, part: Partial<TextLayer>) =>
    update({
      texts: config.texts.map((t) => {
        if (t.id !== id) return t;
        const next = { ...t, ...part };
        return ["x", "y", "width", "height"].some((k) => k in part)
          ? { ...next, ...boundedBox(next) }
          : next;
      }),
    });
  const image = (id: string, part: Partial<ImageLayer>) =>
    update({
      images: config.images.map((layer) => {
        if (layer.id !== id) return layer;
        const next = { ...layer, ...part };
        if (part.opacity !== undefined) return next;
        const asset = state.assets[next.assetId];
        if (!asset) return layer;
        const limit = Math.min(
          1,
          (config.canvas.height * asset.width) /
            (config.canvas.width * asset.height),
        );
        if (limit < 0.02) return layer;
        const width = Math.min(next.width, limit);
        const height =
          (width * config.canvas.width * asset.height) /
          (config.canvas.height * asset.width);
        return {
          ...next,
          width,
          x: Math.max(0, Math.min(1 - width, next.x)),
          y: Math.max(0, Math.min(1 - height, next.y)),
        };
      }),
    });
  const selected = [...config.texts, ...config.images].find(
    (t) => t.id === state.selectedLayer,
  );
  return (
    <section className="editor-settings" aria-label="Ajustes da composição">
      <h2>Propriedades</h2>
      <p className="inspector-hint">
        Selecione um elemento na prévia ou em Camadas.
      </p>
      <div className="editor-tabs" aria-label="Seções de ajustes">
        {[
          ["video", "Vídeo"],
          ["visual", "Visual"],
          ["text", "Textos"],
          ["images", "Imagens"],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              if (id === "video") state.selectLayer("@video");
              if (id === "visual") state.selectLayer(null);
              const layers =
                id === "text"
                  ? config.texts
                  : id === "images"
                    ? config.images
                    : [];
              const layer =
                layers.find((t) => t.id === state.selectedLayer) ?? layers[0];
              if (layer) state.selectLayer(layer.id);
            }}
          >
            <Icon
              name={
                id === "text"
                  ? "text"
                  : id === "images"
                    ? "image"
                    : id === "visual"
                      ? "visual"
                      : "video"
              }
            />
            {label}
          </button>
        ))}
      </div>
      <fieldset className="settings-content">
        {tab === "video" && (
          <fieldset
            className="layer-properties"
            disabled={config.layers?.locked.includes("@video")}
          >
            <p className="control-hint">
              Enquadre sem esticar a imagem. Zoom e posição respeitam a
              proporção original.
            </p>

            <p className="framing-note">
              {config.video.mode === "contain"
                ? "Vídeo inteiro, sem cortes. O espaço restante usa o fundo da composição."
                : config.video.mode === "cover"
                  ? "Preenche a área. As partes que ultrapassam a moldura serão recortadas."
                  : "Mova e amplie além das bordas: o conteúdo externo é permitido e será recortado na exportação. Alt desativa o alinhamento magnético."}
            </p>
            <button
              className="secondary"
              onClick={() => state.change(restoreFraming(config))}
            >
              Restaurar enquadramento
            </button>
            <details className="advanced-controls">
              <summary>Escala e posição avançadas</summary>
              <label className="edit-control">
                Enquadramento
                <select
                  aria-label="Enquadramento"
                  value={config.video.mode ?? "custom"}
                  onChange={(event) =>
                    state.change(
                      framing(
                        config,
                        event.target.value as "contain" | "cover" | "custom",
                      ),
                    )
                  }
                >
                  <option value="contain">Ajustar · mostrar inteiro</option>
                  <option value="cover">Preencher · recorta excedentes</option>
                  <option value="custom">Livre · personalizado</option>
                </select>
              </label>
              {config.video.mode === "custom" && (
                <label className="edit-control">
                  Base da escala
                  <select
                    aria-label="Base da escala"
                    value={config.video.fit}
                    onChange={(event) =>
                      video({
                        fit: event.target.value as "contain" | "cover",
                        mode: "custom",
                      })
                    }
                  >
                    <option value="contain">
                      Ajustar · preservar imagem inteira
                    </option>
                    <option value="cover">Preencher · permitir recorte</option>
                  </select>
                </label>
              )}
              <Slider
                label="Zoom"
                value={config.video.zoom * 100}
                min={25}
                max={400}
                step={5}
                suffix="%"
                onChange={(n) => video({ zoom: n / 100 })}
              />
              <label className="edit-control">
                Alinhamento horizontal
                <select
                  value={config.video.alignX}
                  onChange={(e) => video({ alignX: Number(e.target.value) })}
                >
                  <option value={0}>Esquerda</option>
                  <option value={0.5}>Centro</option>
                  <option value={1}>Direita</option>
                </select>
              </label>
              <label className="edit-control">
                Alinhamento vertical
                <select
                  value={config.video.alignY}
                  onChange={(e) => video({ alignY: Number(e.target.value) })}
                >
                  <option value={0}>Topo</option>
                  <option value={0.5}>Centro</option>
                  <option value={1}>Base</option>
                </select>
              </label>
              <Slider
                label="Deslocamento horizontal"
                value={config.video.offsetX * 100}
                min={-50}
                max={50}
                suffix="%"
                onChange={(n) => video({ offsetX: n / 100 })}
              />
              <Slider
                label="Deslocamento vertical"
                value={config.video.offsetY * 100}
                min={-50}
                max={50}
                suffix="%"
                onChange={(n) => video({ offsetY: n / 100 })}
              />
              <button
                className="secondary"
                onClick={() =>
                  video({ alignX: 0.5, alignY: 0.5, offsetX: 0, offsetY: 0 })
                }
              >
                Centralizar vídeo
              </button>
              <details>
                <summary>Área do vídeo no canvas</summary>
                {(["x", "y", "width", "height"] as const).map((key, i) => (
                  <Slider
                    key={key}
                    label={
                      ["Área: X", "Área: Y", "Área: largura", "Área: altura"][i]
                    }
                    value={config.video.frame[key] * 100}
                    min={key === "width" || key === "height" ? 1 : -400}
                    max={400}
                    suffix="%"
                    onChange={(n) =>
                      video({
                        frame: { ...config.video.frame, [key]: n / 100 },
                      })
                    }
                  />
                ))}
              </details>
            </details>
          </fieldset>
        )}
        {tab === "visual" && (
          <>
            <Color
              label="Cor de fundo"
              value={config.background}
              onChange={(background) => update({ background })}
            />
            <fieldset disabled={config.layers?.locked.includes("@video")}>
              <legend>Borda do vídeo</legend>
              <Slider
                label="Espessura da borda"
                value={config.video.border.width}
                min={0}
                max={40}
                suffix=" px"
                onChange={(width) =>
                  video({ border: { ...config.video.border, width } })
                }
              />
              <Color
                label="Cor da borda"
                value={config.video.border.color}
                onChange={(color) =>
                  video({ border: { ...config.video.border, color } })
                }
              />
            </fieldset>
            {(["top", "bottom"] as const).map((edge, i) => (
              <fieldset
                key={edge}
                disabled={config.layers?.locked.includes(
                  edge === "top" ? "@top" : "@bottom",
                )}
              >
                <legend>{i === 0 ? "Faixa superior" : "Faixa inferior"}</legend>
                <label className="toggle-control">
                  <input
                    type="checkbox"
                    checked={config.bands[edge].enabled}
                    onChange={(event) =>
                      update({
                        bands: {
                          ...config.bands,
                          [edge]: {
                            ...config.bands[edge],
                            enabled: event.target.checked,
                          },
                        },
                      })
                    }
                  />{" "}
                  Ativar faixa {i === 0 ? "superior" : "inferior"}
                </label>
                <Slider
                  label={`Altura da faixa ${i === 0 ? "superior" : "inferior"}`}
                  value={config.bands[edge].height * 100}
                  min={0}
                  max={40}
                  suffix="%"
                  onChange={(n) =>
                    update({
                      bands: {
                        ...config.bands,
                        [edge]: {
                          ...config.bands[edge],
                          height: n / 100,
                          y:
                            edge === "bottom"
                              ? Math.min(config.bands[edge].y ?? 1, 1 - n / 100)
                              : config.bands[edge].y,
                        },
                      },
                    })
                  }
                />
                <Color
                  label={`Cor da faixa ${i === 0 ? "superior" : "inferior"}`}
                  value={config.bands[edge].color}
                  onChange={(color) =>
                    update({
                      bands: {
                        ...config.bands,
                        [edge]: { ...config.bands[edge], color },
                      },
                    })
                  }
                />
              </fieldset>
            ))}
          </>
        )}
        {tab === "text" && (
          <>
            <details className="control-help">
              <summary>Como editar textos</summary>
              <p className="control-hint">
                Arraste a caixa na prévia ou use setas (Shift: 10 px). A quebra
                automática respeita largura e margens; Enter inicia outro
                parágrafo. A fonte nunca é reduzida silenciosamente.
              </p>
            </details>
            {config.texts.map(
              (layer, index) =>
                (!selected ||
                  !("text" in selected) ||
                  selected.id === layer.id) && (
                  <fieldset
                    key={layer.id}
                    disabled={config.layers?.locked.includes(layer.id)}
                  >
                    <legend>
                      {index === 0 ? "Título superior" : `Texto ${index + 1}`}
                    </legend>
                    <label className="edit-control">
                      {index === 0
                        ? "Título superior"
                        : `Conteúdo do texto ${index + 1}`}
                      <textarea
                        aria-label={
                          index === 0
                            ? "Título superior"
                            : `Conteúdo do texto ${index + 1}`
                        }
                        rows={3}
                        maxLength={1200}
                        value={layer.text}
                        onChange={(e) =>
                          text(layer.id, { text: e.target.value })
                        }
                      />
                    </label>
                    <FontPicker
                      index={index}
                      value={layer.font}
                      sample={layer.text}
                      onChange={(font) =>
                        text(layer.id, {
                          font,
                          ...(font in FONT_PACK &&
                          FONT_PACK[font as keyof typeof FONT_PACK].single
                            ? { weight: 400 as const }
                            : {}),
                        })
                      }
                    />
                    <label className="edit-control">
                      Peso do texto {index + 1}
                      <select
                        disabled={
                          layer.font in FONT_PACK &&
                          FONT_PACK[layer.font as keyof typeof FONT_PACK].single
                        }
                        value={layer.weight ?? 400}
                        onChange={(e) =>
                          text(layer.id, {
                            weight: Number(e.target.value) as 400 | 700,
                          })
                        }
                      >
                        <option value={400}>Regular</option>
                        <option value={700}>Negrito</option>
                      </select>
                    </label>
                    <label className="toggle-control">
                      <input
                        type="checkbox"
                        checked={layer.layout === "wrap"}
                        onChange={(e) =>
                          text(layer.id, {
                            layout: e.target.checked ? "wrap" : "legacy",
                          })
                        }
                      />{" "}
                      Quebra automática
                    </label>
                    <details className="advanced-controls">
                      <summary>Espaçamento do texto</summary>
                      <Slider
                        label={`Margem interna do texto ${index + 1}`}
                        value={layer.padding ?? 0}
                        min={0}
                        max={80}
                        suffix=" px"
                        onChange={(padding) => text(layer.id, { padding })}
                      />
                      <Slider
                        label={`Entrelinhas do texto ${index + 1}`}
                        value={layer.leading ?? 1.2}
                        min={1}
                        max={2}
                        step={0.05}
                        onChange={(leading) => text(layer.id, { leading })}
                      />
                    </details>
                    <Slider
                      label={`Tamanho do texto ${index + 1}`}
                      value={layer.size}
                      min={16}
                      max={200}
                      suffix=" px"
                      onChange={(size) => text(layer.id, { size })}
                    />
                    <Color
                      label={`Cor do texto ${index + 1}`}
                      value={layer.color}
                      onChange={(color) => text(layer.id, { color })}
                    />
                    <label className="edit-control">
                      Alinhar texto {index + 1}
                      <select
                        value={layer.align}
                        onChange={(e) =>
                          text(layer.id, {
                            align: e.target.value as TextLayer["align"],
                          })
                        }
                      >
                        <option value="left">Esquerda</option>
                        <option value="center">Centro</option>
                        <option value="right">Direita</option>
                      </select>
                    </label>
                    <details className="advanced-controls">
                      <summary>Posição e tamanho da caixa</summary>
                      {(["x", "y", "width", "height"] as const).map(
                        (key, i) => (
                          <Slider
                            key={key}
                            label={`Texto ${index + 1}: ${["X", "Y", "largura", "altura"][i]}`}
                            value={layer[key] * 100}
                            min={key === "width" || key === "height" ? 1 : 0}
                            max={100}
                            suffix="%"
                            onChange={(n) => text(layer.id, { [key]: n / 100 })}
                          />
                        ),
                      )}
                    </details>
                    <button
                      className="link remove"
                      onClick={() =>
                        update({
                          texts: config.texts.filter((t) => t.id !== layer.id),
                        })
                      }
                    >
                      Remover texto {index + 1}
                    </button>
                  </fieldset>
                ),
            )}
            <button
              className="secondary"
              disabled={config.texts.length >= 8}
              onClick={() => {
                const used = new Set(
                  [...config.texts, ...config.images].map((t) => t.id),
                );
                let n = 1;
                while (used.has(`text-${n}`)) n++;
                state.selectLayer(`text-${n}`);
                setTab("text");
                update({
                  texts: [
                    ...config.texts,
                    {
                      id: `text-${n}`,
                      text: "",
                      font: "sans",
                      size: 48,
                      color: "#ffffff",
                      align: "center",
                      x: 0.1,
                      y: 0.84,
                      width: 0.8,
                      height: 0.12,
                      layout: "wrap",
                      weight: 400,
                      padding: 8,
                      leading: 1.2,
                    },
                  ],
                });
              }}
            >
              Adicionar texto
            </button>
          </>
        )}
        {tab === "images" && (
          <>
            <p className="control-hint">
              Imagens próprias PNG/JPEG, até 8 MiB e 4096 px por lado e até 4
              megapixels. A proporção é preservada. Até 8 camadas.
            </p>
            <button
              className="secondary"
              disabled={
                !state.artwork.available ||
                state.importing ||
                config.images.length >= 8
              }
              onClick={() => void state.importImage()}
            >
              {state.importing ? "Validando imagem…" : "Adicionar imagem local"}
            </button>
            {config.images.map(
              (layer, index) =>
                (!selected ||
                  "text" in selected ||
                  selected.id === layer.id) && (
                  <fieldset
                    key={layer.id}
                    disabled={config.layers?.locked.includes(layer.id)}
                  >
                    <legend>Imagem {index + 1}</legend>
                    <button
                      className="secondary"
                      disabled={state.importing || !state.artwork.available}
                      onClick={() => void state.replaceImage(layer.id)}
                    >
                      Substituir imagem {index + 1}
                    </button>
                    <p className="asset-name">
                      {state.assets[layer.assetId]?.name ??
                        "Imagem não autorizada"}
                    </p>
                    {(["x", "y", "width", "opacity"] as const).map((key, i) => (
                      <Slider
                        key={key}
                        label={`Imagem ${index + 1}: ${["X", "Y", "largura", "opacidade"][i]}`}
                        value={layer[key] * 100}
                        min={key === "width" ? 2 : 0}
                        max={100}
                        suffix="%"
                        onChange={(n) => image(layer.id, { [key]: n / 100 })}
                      />
                    ))}
                    <button
                      className="link remove"
                      onClick={() =>
                        update({
                          images: config.images.filter(
                            (i) => i.id !== layer.id,
                          ),
                        })
                      }
                    >
                      Remover imagem {index + 1}
                    </button>
                  </fieldset>
                ),
            )}
          </>
        )}
      </fieldset>
    </section>
  );
}
