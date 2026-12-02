// SENJA RIDGE RALLY — the hand-in program (Node 22, standard library only).
// It copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Every refusal the dossier builder would raise, one line each: a cap with
// the path over it and what was measured, or another rule a file breaks.
// buildDossier itself stops at the first refusal; this report shows them all.
function listRefusals(rootDir, rootName) {
  const found = [];
  let files = 0;
  let bytes = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const rel = relative(rootDir, path);
      if (Buffer.byteLength(rel, 'utf8') > caps.game_path_max_bytes) {
        found.push(`dossier cap: ${rootName}/${rel} path is ${Buffer.byteLength(rel, 'utf8')} bytes, over ${caps.game_path_max_bytes}`);
      }
      if (entry.isDirectory()) {
        walk(path);
      } else if (entry.isFile()) {
        files += 1;
        bytes += statSync(path).size;
      } else {
        found.push(`dossier: ${rootName}/${rel} is not a plain file`);
      }
    }
  };
  walk(rootDir);
  if (files > caps.game_max_files) found.push(`dossier cap: ${rootName} has ${files} files, over ${caps.game_max_files}`);
  if (bytes > caps.game_max_bytes) found.push(`dossier cap: ${rootName} is ${bytes} bytes, over ${caps.game_max_bytes}`);
  return found;
}

function screenshotRefusals() {
  const found = [];
  const dir = join(out, 'screenshots');
  if (!existsSync(dir)) return ['dossier: screenshots/ is missing'];
  const names = readdirSync(dir).filter((n) => !n.startsWith('.'));
  if (names.length < 3) found.push(`dossier: ${names.length} screenshots, need 3 or 4`);
  if (names.length > caps.screenshots.max) found.push(`dossier cap: ${names.length} screenshots, over ${caps.screenshots.max}`);
  for (const name of names) {
    const path = join(dir, name);
    if (!lstatSync(path).isFile()) {
      found.push(`dossier: screenshots/${name} is not a plain file`);
      continue;
    }
    const size = statSync(path).size;
    if (size > caps.screenshots.max_bytes) {
      found.push(`dossier cap: screenshots/${name} is ${size} bytes, over ${caps.screenshots.max_bytes}`);
    }
    const head = readFileSync(path);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is not a whole PNG or JPEG`);
    if (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('.') || name.startsWith('-')) {
      found.push(`dossier: screenshots/${name} has a name outside letters, digits and . _ -`);
    }
  }
  return found;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const extra = [...listRefusals(join(out, 'game'), 'game'), ...screenshotRefusals()];
  console.error(`dossier: ${err.message}`);
  for (const line of extra) console.error(line);
  console.error(`dossier cap: text_max_bytes is ${caps.text_max_bytes}`);
  process.exitCode = 1;
}
