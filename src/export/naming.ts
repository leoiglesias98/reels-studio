import { validatePattern } from "./client";
export type Naming = {
  numbered: boolean;
  digits: 3 | 4;
  separator: " - " | "_";
  base: "original" | "custom";
  title: string;
  prefix: string;
};
export const defaultNaming: Naming = {
  numbered: true,
  digits: 3,
  separator: " - ",
  base: "original",
  title: "Meu vídeo",
  prefix: "",
};
export function namingPattern(n: Naming): string {
  // Literal names cannot introduce hidden template tokens or paths.
  if (/[{}]/.test(n.prefix + (n.base === "custom" ? n.title : "")))
    throw new Error("Prefixo e título não podem conter chaves.");
  if (n.base === "custom" && !n.title.trim())
    throw new Error("Informe o título base.");
  const base = n.base === "original" ? "{nome}" : n.title.trim();
  const number = n.numbered
    ? `${n.digits === 4 ? "{ordem4}" : "{ordem}"}${n.separator}`
    : "";
  return validatePattern(`${n.prefix}${number}${base}`);
}
export function previewFilename(
  pattern: string,
  name: string,
  order: number,
): string {
  const safe = [...name]
    .map((ch) => {
      const n = ch.codePointAt(0)!;
      return n < 32 || (n >= 127 && n <= 159) ? "-" : ch;
    })
    .join("");
  const stem =
    safe
      .replace(/\.[^.]*$/, "")
      .replace(/[<>:"/\\|?*{}]/g, "-")
      .replace(/^[ .]+|[ .]+$/g, "") || "video";
  return `${pattern.replaceAll("{nome}", stem).replaceAll("{ordem}", String(order).padStart(3, "0")).replaceAll("{ordem4}", String(order).padStart(4, "0"))}.mp4`;
}
