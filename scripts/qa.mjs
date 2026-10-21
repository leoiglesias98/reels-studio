import {
  failureDiagnostics,
  emitDiagnostics,
  sanitizeDiagnostic,
} from "./qa-diagnostics.mjs";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  openSync,
  closeSync,
  rmSync,
} from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
export const suites = {
  web: ["font-pack", "harness", "harness-tests", "distribution-tests", "lint", "react", "web-build"],
  rust: ["rust-format-core", "rust-format-host", "rust-core"],
  e2e: ["render-fixture-build", "playwright"],
  desktop: ["desktop-build"],
  security: ["npm-audit", "gitleaks", "audit-core", "audit-host"],
};
suites.local = [...suites.web, ...suites.rust, ...suites.e2e];
suites.all = [...suites.local, ...suites.desktop, ...suites.security];
export function parseArgs(args) {
  let suite = "local";
  if (args.length) {
    if (
      args.length !== 2 ||
      args[0] !== "--suite" ||
      !Object.hasOwn(suites, args[1])
    )
      throw new Error(
        `Uso: npm run qa -- --suite ${Object.keys(suites).join("|")}`,
      );
    suite = args[1];
  }
  return { suite };
}
export function npmExecutable(env = process.env) {
  const candidates = [
    env.npm_execpath,
    join(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js"),
    resolve(
      dirname(process.execPath),
      "../lib/node_modules/npm/bin/npm-cli.js",
    ),
    "/usr/share/nodejs/npm/bin/npm-cli.js",
  ];
  const cli = candidates.find((p) => p && existsSync(p));
  if (!cli)
    throw new Error("npm CLI ausente; execute pelo npm run qa com Node.js 24.");
  return [process.execPath, cli];
}
export function browserPrerequisite(override, bundled, exists = existsSync) {
  const executable = override || bundled;
  return executable && exists(executable)
    ? null
    : "Chromium ausente; execute npx playwright install chromium ou configure REELS_CHROMIUM_PATH válido";
}
export function exitCode(results) {
  return results.every((r) => r.status === "passed") ? 0 : 1;
}
export function summarize(report) {
  const labels = {
    passed: "Aprovado",
    failed: "Reprovado",
    blocked: "Bloqueado",
    not_run: "Não executado",
  };
  return (
    `# QA Reels Studio — ${report.suite}\n\nCommit: \`${report.commit}\`. Plataforma: ${report.platform}. Alterações locais: ${report.dirty ?? "desconhecido"}.\n\n| Verificação | Resultado | Segundos | Diagnóstico |\n| --- | --- | ---: | --- |\n` +
    report.results
      .map(
        (r) =>
          `| ${r.id} | ${labels[r.status]} | ${r.seconds.toFixed(2)} | ${r.reason ?? "Consulte o log local se necessário"} |`,
      )
      .join("\n") +
    "\n\nLogs completos permanecem em work/qa (ignorados); não são publicados automaticamente. Playwright/SQLite/core/build não equivalem a E2E nativo Windows.\n"
  );
}
async function probe(command, args, env) {
  return new Promise((resolveResult) => {
    const child = spawn(command, args, { env, stdio: "ignore", shell: false });
    let settled = false;
    const done = (value) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolveResult(value);
      }
    };
    const timer = setTimeout(() => {
      child.kill();
      done(false);
    }, 10000);
    child.once("error", () => done(false));
    child.once("close", (code) => done(code === 0));
  });
}
export async function runCommand(command, args, log, env) {
  return new Promise((resolveResult) => {
    const fd = openSync(log, "w");
    const child = spawn(command, args, {
      env,
      stdio: ["ignore", fd, fd],
      shell: false,
    });
    let finished = false;
    const done = (result) => {
      if (!finished) {
        finished = true;
        closeSync(fd);
        resolveResult(result);
      }
    };
    child.once("error", (error) =>
      done({ code: null, error: error.code ?? "spawn-error" }),
    );
    child.once("close", (code, signal) =>
      done({ code, error: signal ? `signal-${signal}` : null }),
    );
  });
}
export async function main(args = process.argv.slice(2)) {
  const { suite } = parseArgs(args);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const out = join(root, "work/qa", suite);
  mkdirSync(out, { recursive: true });
  const env = { ...process.env };
  let npm;
  try {
    npm = npmExecutable(env);
  } catch {
    npm = null;
  }
  const needs = async (id) => {
    if (Number(process.versions.node.split(".")[0]) !== 24)
      return "Node.js 24 é o runtime suportado";
    if (
      ["lint", "react", "web-build", "playwright", "desktop-build"].includes(
        id,
      ) &&
      !existsSync(join(root, "node_modules"))
    )
      return "Execute npm ci antes do QA";
    if (
      [
        "lint",
        "react",
        "web-build",
        "playwright",
        "desktop-build",
        "npm-audit",
      ].includes(id) &&
      !npm
    )
      return "npm CLI indisponível";
    if (id === "desktop-build" && process.platform !== "win32")
      return "Este perfil valida Windows; execute no Windows/CI. Host Linux requer GTK/WebKit separados";
    if (
      id.startsWith("rust-") ||
      id === "render-fixture-build" ||
      id.startsWith("audit-")
    ) {
      if (!(await probe("cargo", ["--version"], env)))
        return "Cargo não disponível no PATH";
      if (
        id.startsWith("rust-format") &&
        !(await probe("rustfmt", ["--version"], env))
      )
        return "Instale o componente rustfmt do toolchain";
      if (
        id.startsWith("audit-") &&
        !(await probe("cargo", ["audit", "--version"], env))
      )
        return "cargo-audit ausente; perfil não instala ferramentas";
    }
    if (["rust-core", "playwright"].includes(id))
      for (const tool of ["ffmpeg", "ffprobe"])
        if (!(await probe(tool, ["-version"], env)))
          return `${tool} ausente no PATH; veja docs/FFPROBE_WINDOWS.md`;
    if (id === "playwright") {
      try {
        const { chromium } = await import("@playwright/test");
        const reason = browserPrerequisite(
          env.REELS_CHROMIUM_PATH,
          chromium.executablePath(),
        );
        if (reason) return reason;
      } catch {
        return "Playwright indisponível; execute npm ci";
      }
    }
    if (id === "gitleaks" && !(await probe("gitleaks", ["version"], env)))
      return "Gitleaks ausente no PATH; nenhum scanner foi executado";
    return null;
  };
  const definitions = {
    harness: [process.execPath, ["scripts/repository-checks.mjs"]],
    "font-pack": [process.execPath, ["scripts/font-pack.mjs"]],
    "harness-tests": [process.execPath, ["--test", "scripts/harness.test.mjs"]],
    "distribution-tests": [process.execPath, ["--test", "scripts/windows-package.test.mjs"]],
    lint: ["npm", ["run", "lint"]],
    react: ["npm", ["test"]],
    "web-build": ["npm", ["run", "build"]],
    playwright: ["npm", ["run", "test:e2e"]],
    "rust-format-core": [
      "cargo",
      ["fmt", "--manifest-path", "crates/media-core/Cargo.toml", "--check"],
    ],
    "rust-format-host": [
      "cargo",
      ["fmt", "--manifest-path", "src-tauri/Cargo.toml", "--check"],
    ],
    "render-fixture-build": [
      "cargo",
      [
        "build",
        "--locked",
        "--manifest-path",
        "crates/media-core/Cargo.toml",
        "--example",
        "render_fixture",
      ],
    ],
    "rust-core": [
      "cargo",
      ["test", "--locked", "--manifest-path", "crates/media-core/Cargo.toml"],
    ],
    "desktop-build": [
      "npm",
      ["run", "tauri", "build", "--", "--no-bundle", "--", "--locked"],
    ],
    "npm-audit": ["npm", ["audit", "--json"]],
    gitleaks: [
      "gitleaks",
      [
        "git",
        "--redact=100",
        "--no-banner",
        "--report-format",
        "json",
        "--report-path",
        join(out, "gitleaks.json"),
      ],
    ],
    "audit-core": [
      "cargo",
      ["audit", "--file", "crates/media-core/Cargo.lock", "--json"],
    ],
    "audit-host": [
      "cargo",
      ["audit", "--file", "src-tauri/Cargo.lock", "--json"],
    ],
  };
  const report = {
    schema: 1,
    suite,
    commit: "unknown",
    platform: process.platform,
    dirty: null,
    started: new Date().toISOString(),
    results: suites[suite].map((id) => ({ id, status: "not_run", seconds: 0 })),
  };
  try {
    const { execFileSync } = await import("node:child_process");
    report.commit = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    report.dirty =
      execFileSync("git", ["status", "--porcelain=v1"], {
        cwd: root,
        encoding: "utf8",
      }).trim().length > 0;
  } catch {
    /* Non-Git exports are identified instead of fabricating a revision. */
  }
  const save = () => {
    writeFileSync(
      join(out, "report.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    writeFileSync(join(out, "summary.md"), summarize(report));
  };
  process.chdir(root);
  save();
  try {
    for (const result of report.results) {
      const reason = await needs(result.id);
      if (reason) {
        Object.assign(result, { status: "blocked", reason });
        save();
        console.log(`${result.id}: blocked — ${reason}`);
        continue;
      }
      let [command, commandArgs] = definitions[result.id];
      result.command = [
        command,
        ...commandArgs.map((arg) =>
          arg.startsWith(out)
            ? "work/qa/" + suite + "/" + arg.slice(out.length + 1)
            : arg,
        ),
      ];
      if (command === "npm") {
        [command, ...commandArgs] = [...npm, ...commandArgs];
      }
      if (result.id === "playwright")
        rmSync(join(root, "work/qa/playwright-results.json"), { force: true });
      const start = performance.now();
      const outcome = await runCommand(
        command,
        commandArgs,
        join(out, result.id + ".log"),
        env,
      );
      result.seconds = (performance.now() - start) / 1000;
      result.exit_code = outcome.code;
      result.status =
        outcome.code === 0
          ? "passed"
          : outcome.error === "ENOENT"
            ? "blocked"
            : "failed";
      if (result.status !== "passed")
        result.reason =
          outcome.error ??
          `Saída ${outcome.code}; veja work/qa/${suite}/${result.id}.log`;
      if (result.id.startsWith("audit-") && outcome.code === 0) {
        try {
          const text = readFileSync(join(out, result.id + ".log"), "utf8");
          const audit = JSON.parse(
            text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
          );
          const notices = Object.values(audit.warnings ?? {})
            .flat()
            .map((w) => w.advisory.id);
          result.notices = notices;
          if (notices.length)
            result.reason = `${notices.length} avisos: ${notices.join(", ")}; veja docs/SECURITY.md`;
        } catch {
          result.reason =
            "Auditoria terminou sem erro; conferir avisos no log local";
        }
      }
      if (result.status !== "passed") {
        result.diagnostics = failureDiagnostics(
          root,
          result.id,
          join(out, result.id + ".log"),
          env,
        );
        emitDiagnostics(result.diagnostics);
      }
      save();
      console.log(
        `${result.id}: ${result.status} (${result.seconds.toFixed(2)}s)`,
      );
    }
  } finally {
    save();
    console.log(summarize(report));
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, summarize(report));
    console.log(`Relatório: work/qa/${suite}/summary.md`);
  }
  return exitCode(report.results);
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      emitDiagnostics(sanitizeDiagnostic(error.message));
      process.exitCode = 1;
    });
