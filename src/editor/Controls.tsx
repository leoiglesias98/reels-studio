import { useState } from "react";
import type { Composition, TextLayer } from "./model";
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
  const [tab, setTab] = useState("video");
  const config = state.draft;
  const update = (part: Partial<Composition>) =>
    state.change({ ...config, ...part });
  const video = (part: Partial<Composition["video"]>) =>
    update({ video: { ...config.video, ...part } });
  const text = (id: string, part: Partial<TextLayer>) =>
    update({
      texts: config.texts.map((t) => (t.id === id ? { ...t, ...part } : t)),
    });
  return (
    <section className="editor-settings" aria-label="Ajustes da composição">
      <h2>Ajustes do lote</h2>
      <div className="editor-tabs" aria-label="Seções de ajustes">
        {[
          ["video", "Vídeo"],
          ["visual", "Visual"],
          ["text", "Textos"],
          ["images", "Imagens"],
        ].map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="settings-content">
        {tab === "video" && (
          <>
            <p className="control-hint">
              Enquadre sem esticar a imagem. Zoom e posição respeitam a
              proporção original.
            </p>
            <label className="edit-control">
              Enquadramento
              <select
                value={config.video.fit}
                onChange={(event) =>
                  video({ fit: event.target.value as "contain" | "cover" })
                }
              >
                <option value="contain">Ajustar · vídeo completo</option>
                <option value="cover">Preencher · recorta excedentes</option>
              </select>
            </label>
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
                  min={key === "width" || key === "height" ? 1 : 0}
                  max={100}
                  suffix="%"
                  onChange={(n) =>
                    video({ frame: { ...config.video.frame, [key]: n / 100 } })
                  }
                />
              ))}
            </details>
          </>
        )}
        {tab === "visual" && (
          <>
            <Color
              label="Cor de fundo"
              value={config.background}
              onChange={(background) => update({ background })}
            />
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
            {(["top", "bottom"] as const).map((edge, i) => (
              <fieldset key={edge}>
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
                        [edge]: { ...config.bands[edge], height: n / 100 },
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
            <p className="control-hint">
              Use Enter para quebrar linhas. O texto respeita sua caixa; não é
              esticado nem reduzido automaticamente.
            </p>
            {config.texts.map((layer, index) => (
              <fieldset key={layer.id}>
                <legend>
                  {index === 0 ? "Título superior" : `Texto ${index + 1}`}
                </legend>
                <label className="edit-control">
                  {index === 0
                    ? "Título superior"
                    : `Conteúdo do texto ${index + 1}`}
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={layer.text}
                    onChange={(e) => text(layer.id, { text: e.target.value })}
                  />
                </label>
                <label className="edit-control">
                  Fonte do texto {index + 1}
                  <select
                    value={layer.font}
                    onChange={(e) =>
                      text(layer.id, {
                        font: e.target.value as "sans" | "serif",
                      })
                    }
                  >
                    <option value="sans">Liberation Sans</option>
                    <option value="serif">Liberation Serif</option>
                  </select>
                </label>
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
                {(["x", "y", "width", "height"] as const).map((key, i) => (
                  <Slider
                    key={key}
                    label={`Texto ${index + 1}: ${["X", "Y", "largura", "altura"][i]}`}
                    value={layer[key] * 100}
                    min={key === "width" || key === "height" ? 1 : 0}
                    max={100}
                    suffix="%"
                    onChange={(n) => text(layer.id, { [key]: n / 100 })}
                  />
                ))}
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
            ))}
            <button
              className="secondary"
              disabled={config.texts.length >= 8}
              onClick={() => {
                const used = new Set(
                  [...config.texts, ...config.images].map((t) => t.id),
                );
                let n = 1;
                while (used.has(`text-${n}`)) n++;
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
            {config.images.map((layer, index) => (
              <fieldset key={layer.id}>
                <legend>Imagem {index + 1}</legend>
                <p className="asset-name">
                  {state.assets[layer.assetId]?.name ?? "Imagem não autorizada"}
                </p>
                {(["x", "y", "width", "opacity"] as const).map((key, i) => (
                  <Slider
                    key={key}
                    label={`Imagem ${index + 1}: ${["X", "Y", "largura", "opacidade"][i]}`}
                    value={layer[key] * 100}
                    min={key === "width" ? 2 : 0}
                    max={100}
                    suffix="%"
                    onChange={(n) =>
                      update({
                        images: config.images.map((image) =>
                          image.id === layer.id
                            ? { ...image, [key]: n / 100 }
                            : image,
                        ),
                      })
                    }
                  />
                ))}
                <button
                  className="link remove"
                  onClick={() =>
                    update({
                      images: config.images.filter((i) => i.id !== layer.id),
                    })
                  }
                >
                  Remover imagem {index + 1}
                </button>
              </fieldset>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
