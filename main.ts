// Lantern Hedge hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with the kit's buildDossier.
// The grader mounts the output at /output; MAKEFUN_OUTPUT_DIR stands in
// for it when running locally. Output is deterministic: files are copied
// in sorted path order and no timestamps are embedded anywhere.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// Caps from the competition bundle: dossier text 160 KiB, at most four
// screenshots of at most 256 KiB each.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
};

function listFiles(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else found.push(relative(root, full));
    }
  };
  walk(root);
  return found.sort();
}

function copyTree(from: string, to: string): number {
  let count = 0;
  for (const rel of listFiles(from)) {
    const dest = join(to, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(from, rel), dest);
    count += 1;
  }
  return count;
}

// Fail loudly before copying if the screenshots break the caps, so a
// bad hand-in is caught here rather than at the grader's gate.
const shotFiles = listFiles(join(repoRoot, "screenshots"))
  .filter((name) => /\.(png|jpe?g)$/i.test(name));
if (shotFiles.length < 3 || shotFiles.length > CAPS.screenshots.max) {
  throw new Error(`screenshots: need 3-${CAPS.screenshots.max} images, found ${shotFiles.length}`);
}
for (const name of shotFiles) {
  const size = statSync(join(repoRoot, "screenshots", name)).size;
  if (size > CAPS.screenshots.max_bytes) {
    throw new Error(`screenshots/${name}: ${size} bytes exceeds ${CAPS.screenshots.max_bytes}`);
  }
}
console.log(`screenshots validated: ${shotFiles.join(", ")}`);

for (const part of ["game", "screenshots"]) {
  const src = join(repoRoot, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ in repository`);
  const dest = join(outputDir, part);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const n = copyTree(src, dest);
  console.log(`${part}: ${n} files`);
}

const dossier = buildDossier(repoRoot, CAPS);
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`dossier.json: ${dossier.length} bytes`);
