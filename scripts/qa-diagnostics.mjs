import { stripVTControlCharacters } from "node:util";
import { readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";

// Publish diagnostics, never DOM snapshots, attachments, environment dumps or raw logs.
export function sanitizeDiagnostic(value, env = process.env) {
  let text = stripVTControlCharacters(String(value));
  for (const [name, secret] of Object.entries(env))
    if (
      /token|secret|password|credential|api_?key|private_?key/i.test(name) &&
      secret?.length >= 4
    )
      text = text.split(secret).join("<secret>");
  return text
    .replace(/data:[^,\s]+,[\w+/=-]+/gi, "<data>")
    .replace(/https?:\/\/[^\s<>]+/gi, "<url>")
    .replace(
      /\b(?:gh[pousr]_[\w]+|github_pat_[\w]+|AKIA[A-Z0-9]{16})\b/g,
      "<secret>",
    )
    .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "<email>")
    .replace(/"[^"\n]*"|'[^'\n]*'|`[^`\n]*`/g, '"<text>"')
    .replace(/[A-Za-z]:[\\/][^\s<>)]*|\/(?:[^\s/<>]+\/)+[^\s<>)]*/g, "<path>")
    .replace(
      /\b[^\s<>]*\.(?:mp4|mov|mkv|webm|png|jpe?g|sqlite\w*|db)(?:-\w+)?\b/gi,
      "<media-or-data>",
    )
    .replace(
      /^.*(?:authorization|password|secret|credential|api[_-]?key|access[_-]?token)\s*[:=].*$/gim,
      "<credential line removed>",
    )
    .replace(/[A-Za-z0-9+/=_-]{120,}/g, "<opaque-data>")
    .split("")
    .filter(
      (ch) =>
        ch === "\n" ||
        ch === "\t" ||
        (ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127),
    )
    .join("")
    .split("\n")
    .slice(0, 80)
    .map((line) => line.slice(0, 400))
    .join("\n")
    .slice(0, 8000);
}
function errorLines(message) {
  // Playwright includes DOM/call logs and source excerpts; publish the assertion header only.
  return stripVTControlCharacters(String(message ?? ""))
    .split(/Call log:|\n\s*>?\s*\d+\s*\|/)[0]
    .split("\n")
    .filter((line) =>
      /^(?:\s*(?:Error:|TypeError:|ReferenceError:|SyntaxError:|Expected:|Received:|Timeout:|Locator:|Test timeout|expect\(|page\.|browserType\.|Error context:))/.test(
        line,
      ),
    )
    .slice(0, 12);
}
export function playwrightDiagnostics(report) {
  const lines = [];
  const visit = (suite) => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests ?? [])
        for (const result of test.results ?? [])
          if (["failed", "timedOut", "interrupted"].includes(result.status)) {
            const file = basename(spec.file ?? suite.file ?? "");
            const location = /^[\w-]+\.spec\.ts$/.test(file)
              ? `${file}:${Number(spec.line) || 0}`
              : "test location unavailable";
            lines.push(`${location} — ${result.status}`);
            for (const error of result.errors ??
              (result.error ? [result.error] : [])) {
              const frame = String(error.stack ?? "").match(
                /([\w-]+\.spec\.ts):(\d+):(\d+)/,
              );
              if (frame)
                lines.push(`Assertion at ${frame[1]}:${frame[2]}:${frame[3]}`);
              lines.push(...errorLines(error.message));
            }
          }
    for (const child of suite.suites ?? []) visit(child);
  };
  for (const suite of report.suites ?? []) visit(suite);
  for (const error of report.errors ?? [])
    lines.push(...errorLines(error.message));
  return lines.join("\n");
}
function limitedRead(path, limit) {
  if (statSync(path).size > limit)
    throw new Error("Diagnostic input exceeds limit");
  return readFileSync(path, "utf8");
}
export function failureDiagnostics(root, id, log, env = process.env) {
  let text = "";
  if (id === "playwright") {
    try {
      text = playwrightDiagnostics(
        JSON.parse(
          limitedRead(
            join(root, "work/qa/playwright-results.json"),
            16 * 1024 * 1024,
          ),
        ),
      );
    } catch {
      /* Fall back to tool error headers, never dump the JSON. */
    }
  }
  if (!text) {
    try {
      text = stripVTControlCharacters(limitedRead(log, 8 * 1024 * 1024))
        .split("\n")
        .filter((line) =>
          /^(?:\s*(?:error(?:\[|:|\s)|Error:|TypeError:|ReferenceError:|SyntaxError:|Caused by:|npm error|[^\n]*\(\d+,\d+\): error TS\d+:|test result:|failures:|.*panicked at\b|.*\bFAILED\b))/.test(
            line,
          ),
        )
        .slice(0, 40)
        .join("\n");
    } catch {
      /* A missing/oversized log cannot become a successful check. */
    }
  }
  return sanitizeDiagnostic(
    text ||
      "No publishable diagnostic header; full log remains local. Reproduce the failed profile.",
    env,
  );
}
export function emitDiagnostics(text, write = console.log) {
  // Prefix EVERY line so untrusted output cannot become an Actions workflow command.
  for (const line of text.split("\n")) write(`QA | ${line}`);
}
