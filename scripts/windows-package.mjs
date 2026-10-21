import { fontNotices } from "./font-pack.mjs";
import {
  readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync,
  readdirSync, lstatSync, realpathSync,
} from "node:fs";
import { resolve, dirname, join, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

export const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");
// Only Windows 10/11 OS DLLs. Reject dynamic CRT, WebView2 loader, SQLite
// and unexpected third-party imports instead of shipping a possibly broken EXE.
const systemDlls = new Set([
  "advapi32.dll", "bcrypt.dll", "bcryptprimitives.dll", "cabinet.dll",
  "cfgmgr32.dll", "combase.dll", "comctl32.dll", "comdlg32.dll", "coremessaging.dll", "crypt32.dll", "cryptbase.dll",
  "d2d1.dll", "d3d11.dll", "d3d12.dll", "dcomp.dll", "dbghelp.dll", "dnsapi.dll",
  "dwmapi.dll", "dwrite.dll", "dxgi.dll", "gdi32.dll", "imm32.dll", "iphlpapi.dll",
  "kernel32.dll", "kernelbase.dll", "msimg32.dll", "msvcrt.dll", "msvcp_win.dll",
  "ncrypt.dll", "netapi32.dll", "normaliz.dll", "ntdll.dll", "ole32.dll", "oleacc.dll",
  "oleaut32.dll", "powrprof.dll", "propsys.dll", "psapi.dll", "rpcrt4.dll",
  "secur32.dll", "setupapi.dll", "shcore.dll", "shell32.dll", "shlwapi.dll", "uiautomationcore.dll", "user32.dll",
  "userenv.dll", "ucrtbase.dll", "uxtheme.dll", "version.dll", "windows.ui.dll", "windowscodecs.dll",
  "winhttp.dll", "wininet.dll", "winmm.dll", "winspool.drv", "wintrust.dll",
  "wldap32.dll", "ws2_32.dll", "wtsapi32.dll", "wsock32.dll",
]);
export function inspectPe(buffer) {
  const bounds = (offset, size) => {
    if (!Number.isSafeInteger(offset) || offset < 0 || offset + size > buffer.length)
      throw new Error("PE truncado ou offset inválido");
  };
  bounds(0, 64);
  if (buffer.toString("ascii", 0, 2) !== "MZ") throw new Error("Executável sem MZ");
  const pe = buffer.readUInt32LE(60);
  bounds(pe, 24);
  if (buffer.readUInt32LE(pe) !== 0x4550 || buffer.readUInt16LE(pe + 4) !== 0x8664)
    throw new Error("Executável precisa ser PE Windows AMD64");
  const sections = buffer.readUInt16LE(pe + 6);
  const optionalSize = buffer.readUInt16LE(pe + 20);
  const opt = pe + 24;
  bounds(opt, optionalSize);
  if (optionalSize < 240 || buffer.readUInt16LE(opt) !== 0x20b || buffer.readUInt16LE(opt + 68) !== 2)
    throw new Error("Executável precisa ser PE32+ GUI");
  if (!sections || sections > 96) throw new Error("Seções PE inválidas");
  const sectionTable = opt + optionalSize;
  bounds(sectionTable, sections * 40);
  const rva = (address, length = 1) => {
    for (let i = 0; i < sections; i++) {
      const s = sectionTable + i * 40;
      const start = buffer.readUInt32LE(s + 12);
      const rawSize = buffer.readUInt32LE(s + 16);
      const raw = buffer.readUInt32LE(s + 20);
      if (address >= start && address - start + length <= rawSize) {
        const offset = raw + address - start;
        bounds(offset, length);
        return offset;
      }
    }
    throw new Error("RVA PE fora das seções");
  };
  const imports = new Set();
  const directories = buffer.readUInt32LE(opt + 108);
  for (const [index, stride, nameOffset] of [[1, 20, 12], [13, 32, 4]]) {
    if (directories <= index) continue;
    const directory = opt + 112 + index * 8;
    const start = buffer.readUInt32LE(directory);
    const size = buffer.readUInt32LE(directory + 4);
    if (!start) continue;
    if (size < stride || size > 1024 * stride) throw new Error("Tabela de imports inválida");
    let terminated = false;
    for (let i = 0; i + stride <= size; i += stride) {
      const entry = rva(start + i, stride);
      if (buffer.subarray(entry, entry + stride).every((v) => v === 0)) {
        terminated = true;
        break;
      }
      if (index === 13 && buffer.readUInt32LE(entry) !== 1)
        throw new Error("Delay import precisa usar RVA");
      const address = buffer.readUInt32LE(entry + nameOffset);
      let name = "";
      for (let n = 0; n < 260; n++) {
        const byte = buffer[rva(address + n)];
        if (!byte) break;
        name += String.fromCharCode(byte);
      }
      name = name.toLowerCase();
      if (!/^[a-z0-9_.-]{1,259}$/.test(name)) throw new Error("Nome de DLL inválido");
      imports.add(name);
    }
    if (!terminated) throw new Error("Tabela de imports sem terminador");
  }
  if (!imports.size) throw new Error("Executável sem imports verificáveis");
  const unexpected = [...imports].filter((name) => !systemDlls.has(name) && !/^(api-ms-win-|ext-ms-win-)[a-z0-9-]+\.dll$/.test(name));
  if (unexpected.length) throw new Error(`Dependência não incluída no Windows: ${unexpected.sort().join(", ")}`);
  return { architecture: "AMD64", subsystem: "Windows GUI", imports: [...imports].sort() };
}
export function packageFiles(root) {
  const files = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (lstatSync(path).isSymbolicLink()) throw new Error("Links proibidos no pacote");
      const name = relative(root, path).split(sep).join("/");
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) files.push(name);
      else throw new Error("Tipo de arquivo proibido");
    }
  };
  walk(root);
  return files.sort();
}
const fixedFiles = [
  "Reels Studio.exe", "Abrir Reels Studio.cmd", "LEIA-ME.txt",
  "Ferramentas/ffmpeg/COMO-INSTALAR.txt", "LICENCAS/Fontes-OFL.txt",
  "LICENCAS/DEPENDENCIAS.json", "LICENCAS/AVISOS.txt", "manifest.json",
];
export function validatePackage(root) {
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  if (manifest.schema !== 1 || !Array.isArray(manifest.files)) throw new Error("Manifesto incompatível");
  const actual = packageFiles(root);
  for (const file of actual) {
    if (!fixedFiles.includes(file) && !/^LICENCAS\/[a-zA-Z0-9_.-]+\.txt$/.test(file))
      throw new Error(`Arquivo não autorizado: ${file}`);
  }
  if (fixedFiles.some((file) => !actual.includes(file))) throw new Error("Arquivo obrigatório ausente");
  const expected = actual.filter((file) => file !== "manifest.json");
  const declared = manifest.files.map((item) => item.path).sort();
  if (JSON.stringify(expected) !== JSON.stringify(declared)) throw new Error("Lista do manifesto divergente");
  for (const item of manifest.files) {
    if (hash(readFileSync(join(root, item.path))) !== item.sha256) throw new Error("Hash divergente no pacote");
  }
  inspectPe(readFileSync(join(root, "Reels Studio.exe")));
  return manifest;
}
function collectNotices(repo, metadata, out) {
  const inventory = [];
  const put = (name, data) => writeFileSync(join(out, "LICENCAS", name), data);
  for (const name of ["react", "react-dom", "scheduler", "@tauri-apps/api"]) {
    const dir = join(repo, "node_modules", name);
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const license = readdirSync(dir).filter((file) => /^(LICENSE|COPYING|NOTICE)([._-]|$)/i.test(file));
    if (!license.length) throw new Error(`Licença npm ausente: ${name}`);
    for (const file of license) put(`npm-${name.replace(/[@/]/g, "_")}-${file.replace(/[^a-zA-Z0-9_.-]/g, "_")}.txt`, readFileSync(join(dir, file)));
    inventory.push({ ecosystem: "npm", name, version: pkg.version, license: pkg.license });
  }
  // Metadata is generated with --filter-platform and never shipped: it contains runner paths.
  const reachable = new Set();
  const nodes = new Map(metadata.resolve.nodes.map((n) => [n.id, n]));
  const visit = (id) => {
    if (reachable.has(id)) return;
    reachable.add(id);
    for (const dep of nodes.get(id)?.deps ?? []) visit(dep.pkg);
  };
  visit(metadata.resolve.root);
  for (const pkg of metadata.packages.filter((p) => reachable.has(p.id) && p.source)) {
    const root = dirname(pkg.manifest_path);
    const names = readdirSync(root).filter((file) => /^(LICENSE|LICENCE|COPYING|NOTICE|COPYRIGHT)([._-]|$)/i.test(file) && lstatSync(join(root, file)).isFile());
    if (pkg.license_file && !names.includes(pkg.license_file)) names.push(pkg.license_file);
    const notices = [];
    for (const name of names) {
      const file = realpathSync(resolve(root, name));
      if (!file.startsWith(realpathSync(root) + sep) || lstatSync(file).size > 2_000_000)
        throw new Error("Arquivo de licença inválido");
      const target = `rust-${pkg.name}-${pkg.version}-${name}.txt`.replace(/[^a-zA-Z0-9_.-]/g, "_");
      put(target, readFileSync(file));
      notices.push(target);
    }
    if (!names.length) {
      const fallback = {
        "alloc-stdlib@0.3.0": "alloc-stdlib-BSD.txt",
        "selectors@0.38.0": "MPL-2.0.txt",
        "webview2-com@0.39.1": "webview2-rs-MIT.txt",
        "webview2-com-macros@0.8.1": "webview2-rs-MIT.txt",
        "webview2-com-sys@0.39.1": "webview2-rs-MIT.txt",
      }[`${pkg.name}@${pkg.version}`];
      if (!fallback) throw new Error(`Licença ausente; revisar pacote ${pkg.name}@${pkg.version}`);
      put(fallback, readFileSync(join(repo, "distribution/windows/licenses", fallback)));
      notices.push(fallback);
    }
    if (pkg.name === "webview2-com-sys") {
      const loader = readFileSync(join(root, "x64/WebView2LoaderStatic.lib"));
      if (hash(loader) !== "89c6b872783b8f6c3cedbff618adb42082d455c615453ae10cfc753f1e8f25d8")
        throw new Error("Loader WebView2 mudou; revisar origem/licença antes de distribuir");
      put("Microsoft-WebView2-Loader.txt", readFileSync(join(repo, "distribution/windows/licenses/Microsoft-WebView2-Loader.txt")));
      notices.push("Microsoft-WebView2-Loader.txt");
    }
    inventory.push({ ecosystem: "cargo", name: pkg.name, version: pkg.version,
      license: pkg.license, notices, source: `https://static.crates.io/crates/${pkg.name}/${pkg.name}-${pkg.version}.crate` });
  }
  put("DEPENDENCIAS.json", JSON.stringify(inventory, null, 2) + "\n");
  put("AVISOS.txt", "Reels Studio - teste privado do proprietario.\n" +
    "Inventario inclui dependencias transitivas e de compilacao; nao afirma que todas estao no executavel.\n" +
    "Licencas e avisos fornecidos pelos pacotes acompanham este arquivo; SPDX e fontes estao em DEPENDENCIAS.json.\n" +
    "Fontes correspondentes, sem alteracoes, estao disponiveis gratuitamente nos URLs source do inventario.\n" +
    "Isto inclui componentes Mozilla Public License 2.0 (MPL): obtenha suas fontes pelos mesmos URLs.\n" +
    "WebView2 Runtime pertence a Microsoft e deve ser obtido separadamente. O loader MSVC e estatico.\n" +
    "FFmpeg/FFprobe NAO sao redistribuidos. Preserve os avisos e licencas do fornecedor ao baixa-los.\n" +
    "Este artefato de teste nao e uma autorizacao para redistribuicao publica.\n");
}
export function stagePackage({ repo, executable, metadata, out, commit, runUrl }) {
  if (!/^[a-f0-9]{40}$/.test(commit) || !/^https:\/\/github\.com\/leoiglesias98\/reels-studio\/actions\/runs\/\d+$/.test(runUrl))
    throw new Error("Proveniência inválida");
  const pe = inspectPe(readFileSync(executable));
  if (existsSync(out)) throw new Error("Destino já existe; nenhum arquivo foi removido");
  mkdirSync(join(out, "LICENCAS"), { recursive: true });
  mkdirSync(join(out, "Ferramentas", "ffmpeg"), { recursive: true });
  for (const [source, target] of [
    [executable, "Reels Studio.exe"],
    [join(repo, "distribution/windows/Abrir Reels Studio.cmd"), "Abrir Reels Studio.cmd"],
    [join(repo, "docs/WINDOWS_TEST_GUIDE.md"), "LEIA-ME.txt"],
    [join(repo, "distribution/windows/FFMPEG.txt"), "Ferramentas/ffmpeg/COMO-INSTALAR.txt"],
    [join(repo, "public/fonts/LICENSE.txt"), "LICENCAS/Fontes-OFL.txt"],
  ]) {
    if (target.endsWith(".cmd")) writeFileSync(join(out, target), readFileSync(source, "utf8").replace(/\r?\n/g, "\r\n"));
    else copyFileSync(source, join(out, target));
  }
  for (const [name, bytes] of fontNotices(repo)) writeFileSync(join(out, "LICENCAS", name), bytes);
  collectNotices(repo, metadata, out);
  const manifest = {
    schema: 1, product: "Reels Studio", version: "0.1.0-test", commit, runUrl,
    target: "x86_64-pc-windows-msvc", executable: pe,
    files: packageFiles(out).map((path) => ({ path, sha256: hash(readFileSync(join(out, path))) })),
  };
  writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  validatePackage(out);
  return manifest;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [executable, metadataFile, out, commit, runUrl] = process.argv.slice(2);
  if (!runUrl) throw new Error("Uso: node scripts/windows-package.mjs EXE METADATA OUT COMMIT RUN_URL");
  const manifest = stagePackage({ repo: process.cwd(), executable,
    metadata: JSON.parse(readFileSync(metadataFile, "utf8")), out, commit, runUrl });
  console.log(`Pacote validado: ${manifest.files.length} arquivos; AMD64 GUI; somente DLLs do Windows.`);
  console.log(`SHA256 executável: ${manifest.files.find((f) => f.path === "Reels Studio.exe").sha256}`);
}
