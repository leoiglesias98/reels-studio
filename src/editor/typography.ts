import metrics from "./font-metrics.json" with { type: "json" };
import type { FontKey, TextLayer } from "./model";
const table = metrics as Record<string, Record<string, number>>;
export function glyphAdvance(
  font: FontKey,
  weight: number,
  ch: string,
  size: number,
) {
  const units = table[`${font}-${weight}`]?.[String(ch.codePointAt(0))];
  return units === undefined ? null : (units * size) / 1024;
}
export function textLayout(t: TextLayer & { width: number; height: number }) {
  const padding = t.padding ?? 0,
    leading = t.leading ?? 1.2,
    weight = t.weight ?? 400;
  const inner = Math.max(0, t.width - 2 * padding);
  let unsupported = false;
  const measure = (s: string) =>
    [...s].reduce((sum, ch) => {
      const advance = glyphAdvance(t.font, weight, ch, t.size);
      if (advance === null) unsupported = true;
      return sum + (advance ?? t.size);
    }, 0);
  const lines: string[] = [];
  for (const paragraph of t.text.split("\n")) {
    if (t.layout !== "wrap") {
      lines.push(paragraph);
      continue;
    }
    let line = "";
    for (const ch of paragraph) {
      line += ch;
      if (measure(line) > inner && [...line].length > 1) {
        const prefix = line.slice(0, -ch.length);
        const space = prefix.lastIndexOf(" ");
        if (space > 0) {
          lines.push(line.slice(0, space).replace(/ +$/, ""));
          line = line.slice(space + 1);
        } else {
          lines.push(prefix);
          line = ch;
        }
      }
    }
    lines.push(line);
  }
  const widths = lines.map(measure);
  const needed = t.text
    ? (lines.length - 1) * t.size * leading + t.size * 1.25
    : 0;
  return {
    lines,
    widths,
    padding,
    lineHeight: t.size * leading,
    neededHeight: needed + 2 * padding,
    overflow:
      needed > Math.max(0, t.height - 2 * padding) ||
      widths.some((w) => w > inner),
    unsupported,
  };
}
