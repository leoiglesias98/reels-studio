import { readFileSync, existsSync, realpathSync, lstatSync } from "node:fs";
import { resolve, dirname, extname, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
export const skillNames = [
  "architecture-guardian",
  "project-memory",
  "qa-automation",
  "security-auditor",
  "ui-ux-designer",
  "video-processing",
];
export function withoutFences(text) {
  return text.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm, "");
}
export function headings(text) {
  const counts = new Map();
  return new Set(
    [...withoutFences(text).matchAll(/^#{1,6}\s+(.+?)\s*#*$/gm)].map((m) => {
      const slug = m[1]
        .replace(/[`*_]/g, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}_\s-]/gu, "")
        .trim()
        .replace(/\s/g, "-");
      const n = counts.get(slug) ?? 0;
      counts.set(slug, n + 1);
      return n ? `${slug}-${n}` : slug;
    }),
  );
}
export function validateSkill(text, name) {
  const issues = [];
  const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!front) return ["frontmatter ausente"];
  if (!new RegExp(`^name: ${name}$`, "m").test(front[1]))
    issues.push("name não corresponde à pasta");
  if (!/^description: .{30,}$/m.test(front[1]))
    issues.push("description precisa explicar o gatilho em uma linha");
  for (const heading of [
    "Quando usar",
    "Procedimento",
    "Evidência de conclusão",
  ])
    if (!text.includes(`## ${heading}`))
      issues.push(`seção ausente: ${heading}`);
  if (text.includes("~/.") || /[A-Za-z]:\\Users\\/.test(text))
    issues.push("referência pessoal não portátil");
  return issues;
}
export function trackedFiles(root) {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean);
}
export function checkRepository(root, files = trackedFiles(root)) {
  const issues = [];
  const base = realpathSync(root);
  const moduleStems = new Map();
  for (const file of new Set(files)) {
    if (!/\.(?:[cm]?[jt]sx?)$/i.test(file)) continue;
    // Extensionless TS/Vite resolution on Windows can pick .ts before .tsx,
    // even if the import was intended for a differently cased component name.
    const stem = file.replace(/\.(?:[cm]?[jt]sx?)$/i, "").toLowerCase();
    if (moduleStems.has(stem))
      issues.push(
        `${file}: módulo ambíguo no Windows com ${moduleStems.get(stem)}`,
      );
    else moduleStems.set(stem, file);
  }
  const unsafe =
    /(?:\.(?:db|sqlite|sqlite3)(?:-(?:wal|shm|journal))?|\.(?:mp4|mov|mkv|webm|avi|pem|key|p12|pfx|log|exe|dll|msi|zip|dmg|so))$/i;
  for (const file of files) {
    const path = resolve(root, file);
    if (
      /^(?:work|dist|target|node_modules|src-tauri\/target)\//.test(file) ||
      unsafe.test(file) ||
      (/(^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith(".env.example"))
    )
      issues.push(`${file}: arquivo privado/build não deve ser versionado`);
    if (!existsSync(path)) {
      issues.push(`${file}: referência Git ausente no checkout`);
      continue;
    }
    if (lstatSync(path).isSymbolicLink()) {
      issues.push(`${file}: link não portátil; revisar antes de versionar`);
      continue;
    }
    if (extname(file) === ".json") {
      try {
        JSON.parse(readFileSync(path, "utf8"));
      } catch {
        issues.push(`${file}: JSON inválido`);
      }
    }
    if (extname(file) !== ".md") continue;
    const text = withoutFences(readFileSync(path, "utf8"));
    for (const match of text.matchAll(
      /!?\[[^\]\n]*\]\(<?([^\s)>]+)>?(?:\s+"[^"]*")?\)/g,
    )) {
      const target = match[1];
      if (/^(?:https?:|mailto:|app:|data:)/i.test(target)) continue;
      try {
        const [link, anchor] = target.split("#");
        const dest = link
          ? resolve(dirname(path), decodeURIComponent(link))
          : path;
        if (!existsSync(dest)) {
          issues.push(`${file}: link local inexistente: ${target}`);
          continue;
        }
        const actual = realpathSync(dest);
        if (actual !== base && !actual.startsWith(base + sep)) {
          issues.push(`${file}: link fora do repositório`);
          continue;
        }
        if (
          anchor &&
          extname(dest) === ".md" &&
          !headings(readFileSync(dest, "utf8")).has(decodeURIComponent(anchor))
        )
          issues.push(`${file}: âncora local inexistente: ${target}`);
      } catch {
        issues.push(`${file}: link local inválido`);
      }
    }
  }
  for (const name of skillNames) {
    const file = `.agents/skills/${name}/SKILL.md`;
    const path = resolve(root, file);
    if (!existsSync(path)) {
      issues.push(`${file}: skill ausente`);
      continue;
    }
    for (const issue of validateSkill(readFileSync(path, "utf8"), name))
      issues.push(`${file}: ${issue}`);
  }
  for (const workflowFile of files.filter((file) =>
    /^\.github\/workflows\/[^/]+\.ya?ml$/.test(file),
  )) {
    const workflow = resolve(root, workflowFile);
    if (!existsSync(workflow)) continue;
    const text = readFileSync(workflow, "utf8");
    for (const m of text.matchAll(/uses:\s*([^\s#]+)/g))
      if (
        !m[1].startsWith("./") &&
        !/^[\w.-]+\/[\w./-]+@[a-f0-9]{40}$/.test(m[1])
      )
        issues.push(`${workflowFile}: Action externa sem SHA completo`);
    if (/pull_request_target|secrets\s*\.|secrets:\s*inherit/.test(text))
      issues.push(
        `${workflowFile}: evento privilegiado/segredos fora do escopo`,
      );
  }
  return issues;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  let issues;
  try {
    issues = checkRepository(process.cwd());
  } catch {
    console.error(
      "Leitura do índice Git bloqueada/indisponível; verifique permissões do ambiente.",
    );
    process.exitCode = 1;
  }
  if (issues?.length) {
    issues.forEach((s) => console.error(s));
    process.exitCode = 1;
  } else if (issues)
    console.log(
      "Referências locais, seis skills, JSON, arquivos publicáveis e Actions: aprovados. Não substitui Gitleaks ou revisão de segurança.",
    );
}
