import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, cpSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { inspectPe, stagePackage, validatePackage, hash } from "./windows-package.mjs";

function pe(dll = "kernel32.dll", delay = false) {
  const b = Buffer.alloc(2048);
  b.write("MZ"); b.writeUInt32LE(128, 60); b.writeUInt32LE(0x4550, 128);
  b.writeUInt16LE(0x8664, 132); b.writeUInt16LE(1, 134); b.writeUInt16LE(240, 148);
  const opt = 152;
  b.writeUInt16LE(0x20b, opt); b.writeUInt16LE(2, opt + 68); b.writeUInt32LE(16, opt + 108);
  const index = delay ? 13 : 1;
  b.writeUInt32LE(0x1000, opt + 112 + index * 8);
  b.writeUInt32LE(delay ? 64 : 40, opt + 116 + index * 8);
  const section = opt + 240;
  b.writeUInt32LE(0x1000, section + 12); b.writeUInt32LE(1024, section + 16); b.writeUInt32LE(512, section + 20);
  if (delay) b.writeUInt32LE(1, 512);
  b.writeUInt32LE(0x1100, 512 + (delay ? 4 : 12));
  b.write(dll + "\0", 768);
  return b;
}
test("PE exige AMD64 GUI e inspeciona imports normais e adiados", () => {
  assert.deepEqual(inspectPe(pe()).imports, ["kernel32.dll"]);
  assert.deepEqual(inspectPe(pe("user32.dll", true)).imports, ["user32.dll"]);
  for (const dll of ["combase.dll", "shcore.dll", "coremessaging.dll"])
    assert.deepEqual(inspectPe(pe(dll)).imports, [dll]);
  const x86 = pe(); x86.writeUInt16LE(0x14c, 132);
  assert.throws(() => inspectPe(x86), /AMD64/);
  const console = pe(); console.writeUInt16LE(3, 220);
  assert.throws(() => inspectPe(console), /GUI/);
  assert.throws(() => inspectPe(pe().subarray(0, 600)), /truncado/);
  assert.throws(() => inspectPe(pe("../secret.dll")), /Nome/);
  for (const dll of ["WebView2Loader.dll", "VCRUNTIME140.dll", "sqlite3.dll", "unknown.dll"])
    assert.throws(() => inspectPe(pe(dll)), /Dependência/);
});
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "reels-package-"));
  const repo = join(dir, "repo");
  for (const path of ["distribution/windows", "docs", "public/fonts"])
    mkdirSync(join(repo, path), { recursive: true });
  for (const file of ["distribution/windows/Abrir Reels Studio.cmd", "distribution/windows/FFMPEG.txt", "docs/WINDOWS_TEST_GUIDE.md", "public/fonts/LICENSE.txt"])
    writeFileSync(join(repo, file), "public instructions");
  for (const name of ["react", "react-dom", "scheduler", "@tauri-apps/api"]) {
    const pkg = join(repo, "node_modules", name); mkdirSync(pkg, { recursive: true });
    writeFileSync(join(pkg, "package.json"), JSON.stringify({ name, version: "1.0.0", license: "MIT" }));
    writeFileSync(join(pkg, "LICENSE"), "MIT test fixture");
  }
  cpSync(new URL("../public/fonts/pack", import.meta.url), join(repo, "public/fonts/pack"), { recursive: true });
  const executable = join(dir, "input.exe"); writeFileSync(executable, pe());
  const args = { repo, executable, out: join(dir, "stage"), commit: "a".repeat(40),
    runUrl: "https://github.com/leoiglesias98/reels-studio/actions/runs/123",
    metadata: { resolve: { root: "root", nodes: [{ id: "root", deps: [] }] }, packages: [] } };
  return { dir, args };
}
test("pacote usa lista explícita, manifesto íntegro e não copia dados do repositório", (t) => {
  const { dir, args } = fixture(); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(args.repo, "private.sqlite3"), "private");
  const m = stagePackage(args);
  assert.equal(m.files.some((f) => f.path.includes("private")), false);
  assert.equal(m.files.filter(f => /^LICENCAS\/FontPack-.*-LICENSE.txt$/.test(f.path)).length, 22);
  assert.equal(m.files.find((f) => f.path === "Reels Studio.exe").sha256, hash(pe()));
  assert.throws(() => stagePackage(args), /já existe/);
  validatePackage(args.out);
  writeFileSync(join(args.out, "LEIA-ME.txt"), "tampered");
  assert.throws(() => validatePackage(args.out), /Hash/);
});
test("validação rejeita arquivo extra, manifesto com traversal, ausência e symlink", (t) => {
  const { dir, args } = fixture(); t.after(() => rmSync(dir, { recursive: true, force: true }));
  stagePackage(args);
  const extra = join(args.out, "personal.sqlite3"); writeFileSync(extra, "secret");
  assert.throws(() => validatePackage(args.out), /não autorizado/); rmSync(extra);
  const file = join(args.out, "manifest.json");
  const original = readFileSync(file, "utf8");
  const m = JSON.parse(original); m.files[0].path = "../private.sqlite3";
  writeFileSync(file, JSON.stringify(m));
  assert.throws(() => validatePackage(args.out), /divergente/);
  writeFileSync(file, original);
  rmSync(join(args.out, "LEIA-ME.txt"));
  assert.throws(() => validatePackage(args.out), /obrigatório/);
  if (process.platform !== "win32") {
    symlinkSync(args.executable, join(args.out, "LEIA-ME.txt"));
    assert.throws(() => validatePackage(args.out), /Links/);
  }
});
test("proveniência inválida falha antes de criar o pacote", (t) => {
  const { dir, args } = fixture(); t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => stagePackage({ ...args, runUrl: "https://example.com/secret" }), /Proveniência/);
});
test("avisos suportam versões Cargo com build metadata sem expor paths locais", (t) => {
  const { dir, args } = fixture(); t.after(() => rmSync(dir, { recursive: true, force: true }));
  const dependency = join(dir, "private-runner-path"); mkdirSync(dependency);
  writeFileSync(join(dependency, "LICENSE"), "MIT fixture");
  args.metadata = { resolve: { root: "root", nodes: [{ id: "root", deps: [{ pkg: "dep" }] }, { id: "dep", deps: [] }] },
    packages: [{ id: "dep", source: "registry", name: "toml", version: "1.1.8+spec-1.1.0", license: "MIT", manifest_path: join(dependency, "Cargo.toml") }] };
  const manifest = stagePackage(args);
  assert.ok(manifest.files.some((f) => f.path === "LICENCAS/rust-toml-1.1.8_spec-1.1.0-LICENSE.txt"));
  const inventory = readFileSync(join(args.out, "LICENCAS/DEPENDENCIAS.json"), "utf8");
  assert.equal(inventory.includes("private-runner-path"), false);
  assert.ok(inventory.includes("toml-1.1.8+spec-1.1.0.crate"));
});
test("abridor Windows explica extração incompleta em pasta com espaços, acento e metacaracteres", { skip: process.platform !== "win32" }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "reels-launcher-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, "Reels teste & ! espaço"); mkdirSync(root);
  const launcher = join(root, "Abrir Reels Studio.cmd");
  writeFileSync(launcher, readFileSync(new URL("../distribution/windows/Abrir Reels Studio.cmd", import.meta.url)));
  const result = spawnSync(join(process.env.SystemRoot, "System32", "cmd.exe"),
    ["/d", "/s", "/c", `""${launcher}""`],
    { windowsVerbatimArguments: true, input: "\r\n", encoding: "utf8", timeout: 10000 });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Extraia todo o ZIP/);
  // No EXE is present: this verifies CMD quoting/preflight, never launches the GUI.
});
test("PowerShell cria e relê ZIP com hashes corretos em pasta com espaços e acento", { skip: process.platform !== "win32" }, (t) => {
  const { dir, args } = fixture(); t.after(() => rmSync(dir, { recursive: true, force: true }));
  stagePackage(args);
  const out = join(dir, "ZIP espaço & teste");
  const result = spawnSync("pwsh", ["-NoLogo", "-NoProfile", "-NonInteractive", "-File",
    fileURLToPath(new URL("./zip-windows-package.ps1", import.meta.url)),
    "-Stage", args.out, "-OutputDirectory", out],
  { encoding: "utf8", timeout: 30000, shell: false,
    env: { ...process.env, GITHUB_STEP_SUMMARY: "" } });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ZIP validado:/);
  const expected = hash(readFileSync(join(out, "ReelsStudio-Windows-x64-test.zip")));
  assert.equal(readFileSync(join(out, "SHA256SUMS.txt"), "utf8").trim(), `${expected}  ReelsStudio-Windows-x64-test.zip`);
});
