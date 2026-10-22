import { useState } from "react";
import { FONT_PACK } from "./fonts";
import { FONT_FAMILIES } from "./model";
import type { FontKey } from "./model";
const legacy = {
  sans: "Liberation Sans",
  serif: "Liberation Serif",
  mono: "Liberation Mono",
};
export function FontPicker({
  index,
  value,
  sample,
  onChange,
}: {
  index: number;
  value: FontKey;
  sample: string;
  onChange(font: FontKey): void;
}) {
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("Todas");
  const entries = Object.entries(FONT_PACK).filter(
    ([, f]) =>
      `${f.name} ${f.sourceName}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()) &&
      (tag === "Todas" || (f.tags as readonly string[]).includes(tag)),
  );
  const [page, setPage] = useState(0);
  const offset = Math.min(page, Math.max(0, Math.ceil(entries.length / 6) - 1));
  return (
    <div className="font-picker">
      <label className="edit-control">
        Fonte do texto {index + 1}
        <select
          aria-label={`Fonte do texto ${index + 1}`}
          value={value}
          onChange={(e) => onChange(e.target.value as FontKey)}
        >
          {Object.entries(legacy).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
          {Object.entries(FONT_PACK).map(([key, f]) => (
            <option key={key} value={key}>
              {f.name}
              {f.name !== f.sourceName ? ` · base ${f.sourceName}` : ""}
            </option>
          ))}
        </select>
      </label>
      <details>
        <summary>Explorar fontes · 25 famílias offline</summary>
        <label>
          Buscar fontes
          <input
            aria-label="Buscar fontes"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Categoria de fonte
          <select
            aria-label="Categoria de fonte"
            value={tag}
            onChange={(e) => {
              setTag(e.target.value);
              setPage(0);
            }}
          >
            {[
              "Todas",
              "Popular",
              "Título",
              "Street",
              "Retro",
              "Cinemático",
              "Sans",
              "Display",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <div className="font-grid">
          {entries.slice(offset * 6, offset * 6 + 6).map(([key, f]) => (
            <button
              className="font-card"
              aria-pressed={value === key}
              key={key}
              onClick={() => onChange(key as FontKey)}
            >
              <strong>
                {f.name === f.sourceName ? f.name : `Base ${f.sourceName}`}
              </strong>
              <span
                className="font-sample"
                style={{ fontFamily: FONT_FAMILIES[key as FontKey] }}
              >
                {sample.slice(0, 40) || "Seu próximo vídeo"}
              </span>
              <small>
                {f.name !== f.sourceName ? `${f.name} · ` : ""}
                {f.tags.join(" · ")}
                {f.single ? " · peso único" : " · regular / negrito"}
              </small>
            </button>
          ))}
        </div>
        {!entries.length && <p role="status">Nenhuma fonte encontrada.</p>}
        {entries.length > 6 && (
          <div className="pagination">
            <button disabled={!offset} onClick={() => setPage(offset - 1)}>
              Fontes anteriores
            </button>
            <span>
              {offset + 1} / {Math.ceil(entries.length / 6)}
            </span>
            <button
              disabled={(offset + 1) * 6 >= entries.length}
              onClick={() => setPage(offset + 1)}
            >
              Próximas fontes
            </button>
          </div>
        )}
      </details>
    </div>
  );
}
