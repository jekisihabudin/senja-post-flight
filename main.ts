// SENJA POST — make.fun entrypoint.
//
// Copies the playable game and its screenshots into the output directory,
// then asks the vendored make.fun library to build dossier.json from them.
// Run with: node main.ts   (MAKEFUN_OUTPUT_DIR overrides the /output default)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The bounty gate's limits, mirrored here so a bad entry fails locally
// with the same refusal the scorer would give.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Plain-language list of the usual reasons a dossier gets refused. */
function likelyProblems(): string[] {
  const problems: string[] = [];

  if (!existsSync(join(outputDir, 'game', 'index.html'))) {
    problems.push('game/index.html is missing');
  }

  const shotsDir = join(outputDir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    if (shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} files, more than the 4 allowed`);
    }
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > 262144) {
        problems.push(`screenshots/${name} is ${size} bytes, over the 262144 allowed`);
      }
      const ext = extname(name).toLowerCase();
      if (ext !== '.png' && ext !== '.jpg' && ext !== '.jpeg') {
        problems.push(`screenshots/${name} is not a PNG or JPEG image`);
      }
    }
  } else {
    problems.push('screenshots/ is missing');
  }

  return problems;
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  for (const folder of ['game', 'screenshots']) {
    cpSync(join(repoDir, folder), join(outputDir, folder), { recursive: true });
  }

  try {
    const dossier = buildDossier(outputDir, caps);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    console.log(`SENJA POST dossier written to ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Dossier refused: ${err.message}`);
      for (const problem of likelyProblems()) {
        console.error(`  - ${problem}`);
      }
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
