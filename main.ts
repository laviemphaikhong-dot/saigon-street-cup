// Saigon Street Cup — the entry's hand-in program (Node 22, standard library only).
//
// The game is the plain static files under game/ (game/index.html and its ES modules,
// no library, no network request) and the screenshots under screenshots/. This program
// hands them in: it copies both folders from beside this file into the output directory
// — /output inside the grader, or MAKEFUN_OUTPUT_DIR anywhere else — and writes
// /output/dossier.json there with buildDossier from the vendored make.fun library.
// The dossier is the summary the judge reads, so the program refuses to write it when
// the entry breaks one of the scorer's caps, and says which cap and which file.
//
// Run it locally to check the entry before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and serve the game itself with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, from the kit's gate: the text budget shapes the dossier's
// bytes; the rest refuse an entry the scorer would refuse — too many screenshots, one
// over 256 KiB, too many files in game/ or too many bytes of them, or a path too long.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isFile(path: string): boolean {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Every way this entry, as copied into `dir`, breaks a dossier cap — one line each.
 * buildDossier itself stops at its first refusal, so this walk lists them all, so a
 * broken entry can be fixed in one pass instead of one refusal at a time.
 */
function checkEntry(dir: string): string[] {
  const problems: string[] = [];
  const fmt = (value: number): string => value.toLocaleString('en-US');

  // game/: plain files and directories only, within the file count and byte caps,
  // with an index.html under its own cap.
  const gameDir = join(dir, 'game');
  if (!isDirectory(gameDir)) {
    problems.push('game/ is missing or not a directory (it holds the game, its index.html at its root)');
  } else {
    let entries = 0;
    let bytes = 0;
    const queue: string[] = [''];
    while (queue.length > 0) {
      const rel = queue.pop()!;
      const shown = rel === '' ? 'game/' : `game/${rel}/`;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        problems.push(`${shown} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
          problems.push(`game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
        }
        entries += 1;
        const full = join(gameDir, path);
        if (entry.isDirectory()) queue.push(path);
        else if (entry.isFile()) bytes += lstatSync(full).size;
        else problems.push(`game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
    if (entries > 993) problems.push(`game/ has ${fmt(entries)} files and directories (max 993)`);
    if (bytes > 50331648) problems.push(`game/'s files come to ${fmt(bytes)} bytes (max ${fmt(50331648)})`);
    const index = join(gameDir, 'index.html');
    if (!isFile(index)) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${fmt(lstatSync(index).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: 3 or 4 whole PNG or JPEG files, each under 256 KiB, with plain names.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    problems.push('screenshots/ is missing or not a directory (it holds the game\'s screenshots, the first by name the cover)');
  } else {
    let listing;
    try {
      listing = readdirSync(shotsDir, { withFileTypes: true });
    } catch {
      listing = [];
      problems.push('screenshots/ cannot be read');
    }
    const shots = listing
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) problems.push(`screenshots/ has ${fmt(shots.length)} files (max ${maxShots}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const path = join(shotsDir, name);
      if (lstatSync(path).size > maxShotBytes) {
        problems.push(`screenshots/${name} is ${fmt(lstatSync(path).size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const problems = checkEntry(outDir);
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry.');
  for (const problem of problems) console.error(`  ${problem}`);
  if (problems.length === 0) console.error(`  (buildDossier stopped at: ${error.message})`);
  else console.error(`  (buildDossier stopped at the first it met: ${error.message})`);
  process.exitCode = 1;
}
