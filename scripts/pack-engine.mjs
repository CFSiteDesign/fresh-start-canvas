// Packs engine/ into supabase/functions/engine-install/bundle.ts, the engine inside the Mac installer.
// Run after changing anything in engine/, then deploy the engine-install function:
//   node scripts/pack-engine.mjs
// Ships the desk's address and publishable key (both public: the site's own bundle has them) and a version.
// Installed engines follow the deployed version by themselves (engine/uni/update.py), within a few minutes.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const engine = join(root, "engine");
const out = join(root, "supabase/functions/engine-install/bundle.ts");

const env = Object.fromEntries(
  readFileSync(join(root, ".env"), "utf8")
    .split("\n")
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const desk = { url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_PUBLISHABLE_KEY };
if (!desk.url || !desk.key) throw new Error(".env needs VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY");

const files = ["run.py", "login.py", "requirements.txt", "README.md", ...readdirSync(join(engine, "uni")).filter((f) => f.endsWith(".py")).map((f) => `uni/${f}`)];

const stage = mkdtempSync(join(tmpdir(), "uni-engine-"));
try {
  mkdirSync(join(stage, "uni"));
  const hash = createHash("sha256");
  for (const f of files.sort()) {
    cpSync(join(engine, f), join(stage, f));
    hash.update(f).update(readFileSync(join(engine, f)));
  }
  const day = new Date().toISOString().slice(0, 10);
  const version = `${day}.${hash.digest("hex").slice(0, 8)}`;
  writeFileSync(join(stage, "desk.json"), JSON.stringify(desk, null, 2) + "\n");
  writeFileSync(join(stage, "version.txt"), version + "\n");

  const tgz = join(stage, "engine.tgz");
  // No Mac metadata, and no local user names in the archive.
  execFileSync("tar", ["--no-mac-metadata", "--uid", "0", "--gid", "0", "--uname", "", "--gname", "", "-czf", tgz, "-C", stage, "desk.json", "version.txt", ...files], { env: { ...process.env, COPYFILE_DISABLE: "1" } });
  const bytes = readFileSync(tgz);
  const b64 = bytes.toString("base64");
  const sha256 = createHash("sha256").update(bytes).digest("hex");

  writeFileSync(
    out,
    `// Made by scripts/pack-engine.mjs from engine/. Don't edit: change engine/ and run the script again.\n` +
      `export const VERSION = ${JSON.stringify(version)};\n` +
      `export const BUNDLE_SHA256 = ${JSON.stringify(sha256)};\n` +
      `export const BUNDLE = ${JSON.stringify(b64)};\n`,
  );
  console.log(`engine ${version}: ${files.length} files, ${Math.round(b64.length / 1024)} KB -> ${out.replace(root, "")}`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
