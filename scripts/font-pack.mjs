import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const digest = b => createHash("sha256").update(b).digest("hex");
/** One validated allowlist for CI and distribution notices; never copy arbitrary directories. */
export function fontNotices(repo) {
  const root = join(repo, "public/fonts/pack");
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  if (manifest.schema !== 1 || !/^[a-f0-9]{40}$/.test(manifest.sourceCommit) || Object.keys(manifest.fonts).length !== 22) throw new Error("Catálogo de fontes inválido");
  const files = [];
  for (const [key, font] of Object.entries(manifest.fonts)) {
    if (!/^[a-z0-9]+$/.test(key) || font.licenseFile !== `${key}-LICENSE.txt` || !["OFL-1.1", "Apache-2.0"].includes(font.license)) throw new Error("Licença/caminho de fonte inválido");
    if (!font.sourceDirectory.startsWith(`https://github.com/google/fonts/tree/${manifest.sourceCommit}/`)) throw new Error("Origem de fonte inválida");
    const license = readFileSync(join(root, font.licenseFile));
    if (digest(license) !== font.licenseSha256 || !/SIL OPEN FONT LICENSE|Apache License/.test(license.toString())) throw new Error("Licença de fonte divergente");
    files.push([`FontPack-${key}-LICENSE.txt`, license]);
    for (const weight of [400, 700]) {
      const f = font.weights[String(weight)];
      if (!f || !new RegExp(`^${key}-(400|700)\\.ttf$`).test(f.file) || !/^[a-f0-9]{64}$/.test(f.sourceSha256) || !f.source.startsWith(`https://raw.githubusercontent.com/google/fonts/${manifest.sourceCommit}/`)) throw new Error("Arquivo de fonte inválido");
      if (!existsSync(join(root, f.file)) || digest(readFileSync(join(root, f.file))) !== f.sha256) throw new Error("Hash de fonte divergente");
    }
  }
  files.push(["FontPack-PROVENIENCIA.txt", Buffer.from(JSON.stringify(manifest, null, 2) + "\n")]);
  return files;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fontNotices(process.cwd());
  console.log("22 famílias: hashes, origem imutável e licenças conferidos.");
}
