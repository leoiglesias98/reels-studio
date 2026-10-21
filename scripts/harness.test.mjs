import {
  failureDiagnostics,
  sanitizeDiagnostic,
  emitDiagnostics,
} from "./qa-diagnostics.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  cpSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fontNotices } from "./font-pack.mjs";
import {
  skillNames,
  validateSkill,
  headings,
  checkRepository,
} from "./repository-checks.mjs";
import {
  suites,
  parseArgs,
  exitCode,
  summarize,
  runCommand,
  browserPrerequisite,
} from "./qa.mjs";
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "reels-harness-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (name, data) => {
    const file = join(root, name);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, data);
  };
  for (const name of skillNames)
    put(
      `.agents/skills/${name}/SKILL.md`,
      `---\nname: ${name}\ndescription: Orientação específica para tarefa e evidência verificável.\n---\n## Quando usar\n## Procedimento\n## Evidência de conclusão\n`,
    );
  return { root, put };
}
test("perfis e argumentos não aceitam comandos arbitrários ou aprovação parcial", () => {
  assert.equal(parseArgs([]).suite, "local");
  assert.equal(parseArgs(["--suite", "rust"]).suite, "rust");
  assert.throws(() => parseArgs(["--suite", "curl bad"]));
  assert.throws(() => parseArgs(["--suite", "web", "extra"]));
  assert.equal(new Set(suites.all).size, suites.all.length);
  assert.equal(exitCode([{ status: "passed" }]), 0);
  for (const status of ["failed", "blocked", "not_run"])
    assert.equal(exitCode([{ status: "passed" }, { status }]), 1);
});
test("font pack preserva licenças e recusa bytes/origens/caminhos alterados", (t) => {
  const { root, put } = fixture(t);
  cpSync(new URL("../public/fonts/pack", import.meta.url), join(root, "public/fonts/pack"), { recursive: true });
  assert.equal(fontNotices(root).length, 23);
  const path = join(root, "public/fonts/pack/manifest.json");
  const original = JSON.parse(readFileSync(path, "utf8"));
  for (const mutate of [m => { m.fonts.inter.licenseFile = "../../private.txt"; }, m => { m.fonts.inter.weights[400].file = "../private.ttf"; }, m => { m.fonts.inter.sourceDirectory = "https://example.invalid/other"; }]) {
    const bad = structuredClone(original); mutate(bad); put("public/fonts/pack/manifest.json", JSON.stringify(bad));
    assert.throws(() => fontNotices(root));
  }
  put("public/fonts/pack/manifest.json", JSON.stringify(original));
  put("public/fonts/pack/inter-400.ttf", "tampered synthetic bytes");
  assert.throws(() => fontNotices(root), /Hash/);
});
test("relatório distingue reprovação, bloqueio e não execução sem inventar aprovação", () => {
  const text = summarize({
    suite: "test",
    commit: "abc",
    platform: "test",
    results: ["passed", "failed", "blocked", "not_run"].map((status, i) => ({
      id: "check" + i,
      status,
      seconds: 0,
      reason: "Diagnóstico controlado",
    })),
  });
  for (const label of ["Aprovado", "Reprovado", "Bloqueado", "Não executado"])
    assert.ok(text.includes(label));
  assert.ok(!text.includes("undefined"));
});
test("metadados e gatilhos de skills precisam de formato portátil e seções úteis", () => {
  assert.deepEqual(
    validateSkill(
      "---\nname: qa-automation\ndescription: Acione para planejar QA reproduzível com resultados reais.\n---\n## Quando usar\n## Procedimento\n## Evidência de conclusão\n",
      "qa-automation",
    ),
    [],
  );
  assert.ok(
    validateSkill("---\nname: wrong\ndescription: curta\n---", "qa-automation")
      .length >= 3,
  );
  assert.ok(validateSkill("sem frontmatter", "qa-automation").length);
});
test("links locais e âncoras são verificados sem buscar URLs remotas ou exemplos cercados", (t) => {
  const { root, put } = fixture(t);
  put(
    "README.md",
    "# Início\n[QA](docs/QA.md#resultados)\n[externa](https://example.invalid/ignored)\n```md\n[exemplo](missing.md)\n```\n",
  );
  put("docs/QA.md", "# QA\n## Resultados\n");
  assert.deepEqual(checkRepository(root, ["README.md", "docs/QA.md"]), []);
  put("README.md", "[quebrado](docs/QA.md#ausente)\n[arquivo](missing.md)");
  const issues = checkRepository(root, ["README.md", "docs/QA.md"]);
  assert.ok(issues.some((s) => s.includes("âncora")));
  assert.ok(issues.some((s) => s.includes("inexistente")));
  assert.deepEqual(
    [...headings("# Título\n## Repetido\n## Repetido\n")],
    ["título", "repetido", "repetido-1"],
  );
});
test("arquivos privados, JSON inválido e Actions mutáveis são recusados", (t) => {
  const { root, put } = fixture(t);
  put("private.sqlite3-wal", "synthetic");
  put("bad.json", "{");
  put(
    ".github/workflows/ci.yml",
    "uses: actions/checkout@v4\non: pull_request_target\n",
  );
  const issues = checkRepository(root, [
    "private.sqlite3-wal",
    "bad.json",
    ".github/workflows/ci.yml",
  ]);
  assert.ok(issues.some((s) => s.includes("arquivo privado")));
  assert.ok(issues.some((s) => s.includes("JSON inválido")));
  assert.ok(issues.some((s) => s.includes("SHA completo")));
  assert.ok(issues.some((s) => s.includes("privilegiado")));
});
test("política de Actions também cobre novos workflows de distribuição", (t) => {
  const { root, put } = fixture(t);
  const file = ".github/workflows/windows-test-package.yml";
  put(file, "uses: actions/upload-artifact@v4\non: pull_request_target\n");
  const issues = checkRepository(root, [file]);
  assert.ok(issues.some((s) => s.includes(file) && s.includes("SHA completo")));
  assert.ok(issues.some((s) => s.includes(file) && s.includes("privilegiado")));
});
test("execução usa argv sem shell, preserva log e propaga falha", async (t) => {
  const { root } = fixture(t);
  const log = join(root, "failure.log");
  const result = await runCommand(
    process.execPath,
    [
      "-e",
      "console.log(process.argv[1]);process.exitCode=7",
      "literal; $(not-a-command)",
    ],
    log,
    process.env,
  );
  assert.equal(result.code, 7);
  assert.equal(readFileSync(log, "utf8").trim(), "literal; $(not-a-command)");
  const missing = await runCommand(
    join(root, "missing-tool"),
    [],
    join(root, "missing.log"),
    process.env,
  );
  assert.equal(missing.error, "ENOENT");
});

test("Chromium ausente bloqueia QA e override inválido não usa fallback silencioso", () => {
  const exists = (path) => path === "/installed/chromium";
  assert.equal(
    browserPrerequisite(undefined, "/installed/chromium", exists),
    null,
  );
  assert.equal(
    browserPrerequisite("/installed/chromium", "/missing", exists),
    null,
  );
  assert.match(
    browserPrerequisite(undefined, "/missing", exists),
    /Chromium ausente/,
  );
  assert.match(
    browserPrerequisite("/missing", "/installed/chromium", exists),
    /Chromium ausente/,
  );
});

test("diagnóstico preserva falha real e remove dados privados/attachments do Playwright", (t) => {
  const { root, put } = fixture(t);
  put(
    "work/qa/playwright-results.json",
    JSON.stringify({
      suites: [
        {
          specs: [
            {
              file: "presets.spec.ts",
              line: 12,
              tests: [
                {
                  results: [
                    {
                      status: "failed",
                      errors: [
                        {
                          stack:
                            "Error: assertion\n at /home/private/project/tests/e2e/presets.spec.ts:164:7",
                          message:
                            "\u001b[31mError: expect(received).toEqual(expected)\u001b[0m\nExpected: true\nReceived: false\nCall log:\nprivate DOM must never appear",
                        },
                      ],
                      attachments: [
                        {
                          path: "/private/secret-video.mp4",
                          body: "private attachment",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }),
  );
  const text = failureDiagnostics(
    root,
    "playwright",
    join(root, "unused.log"),
    {},
  );
  assert.match(text, /Assertion at presets.spec.ts:164:7/);
  assert.doesNotMatch(text, /home|private\/project/);
  assert.match(text, /Expected: true/);
  assert.match(text, /Received: false/);
  assert.doesNotMatch(text, /private DOM|private attachment|secret-video/);
});
test("diagnósticos de subprocessos não publicam tokens, paths, mídias ou comandos Actions", async (t) => {
  const { root } = fixture(t);
  const log = join(root, "failure.log");
  const outcome = await runCommand(
    process.execPath,
    [
      "-e",
      'console.error("Error: fixture-credential-value /home/person/private/video.mp4"); process.exitCode=7',
    ],
    log,
    process.env,
  );
  const text = failureDiagnostics(root, "rust-core", log, {
    TEST_TOKEN: "fixture-credential-value",
  });
  assert.equal(outcome.code, 7);
  assert.match(text, /Error:/);
  assert.doesNotMatch(text, /fixture-credential-value|person|video.mp4/);
  assert.doesNotMatch(
    sanitizeDiagnostic(
      'Error: "private name" user@example.invalid data:image/png;base64,AAAA ' +
        "ghp_" +
        "X".repeat(36),
      {},
    ),
    /private name|user@|AAAA|ghp_/,
  );
  const lines = [];
  emitDiagnostics("Error: failure\n::error::untrusted", (line) =>
    lines.push(line),
  );
  assert.ok(lines.every((line) => line.startsWith("QA | ")));
  assert.ok(lines.every((line) => !line.startsWith("::")));
});
test("JSON do Playwright ausente ou inválido usa erro real do log, sem despejar contexto", (t) => {
  const { root, put } = fixture(t);
  put(
    "failure.log",
    "DOM private contents\nError: browserType.launch: failed\n",
  );
  put("work/qa/playwright-results.json", "{");
  assert.equal(
    failureDiagnostics(root, "playwright", join(root, "failure.log"), {}),
    "Error: browserType.launch: failed",
  );
});

test("resolução Windows recusa módulos .ts/.tsx com basename que difere só por caixa", (t) => {
  const { root, put } = fixture(t);
  put("src/editor/Layer.tsx", "export const component=1;");
  put("src/editor/layer.ts", "export const geometry=1;");
  assert.ok(
    checkRepository(root, ["src/editor/Layer.tsx", "src/editor/layer.ts"]).some(
      (issue) => issue.includes("módulo ambíguo no Windows"),
    ),
  );
  put("src/editor/LayerOverlay.tsx", "export const component=1;");
  assert.deepEqual(
    checkRepository(root, [
      "src/editor/LayerOverlay.tsx",
      "src/editor/layer.ts",
    ]),
    [],
  );
});

test("falha TypeScript do desktop mantém códigos no log sanitizado", (t) => {
  const { root, put } = fixture(t);
  put(
    "compiler.log",
    'C:/Users/Private/project/src/Preview.tsx(12,10): error TS2305: Module "./layer" has no exported member "Layer".\nC:/Users/Private/project/src/Layer.ts(1,1): error TS1149: File name differs only in casing.\nPRIVATE_SOURCE_EXCERPT\n',
  );
  const text = failureDiagnostics(
    root,
    "desktop-build",
    join(root, "compiler.log"),
    {},
  );
  assert.match(text, /TS2305/);
  assert.match(text, /TS1149/);
  assert.ok(!text.includes("Private"));
  assert.ok(!text.includes("PRIVATE_SOURCE_EXCERPT"));
  assert.ok(!text.includes("./layer"));
});
