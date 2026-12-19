// SENJA POST entrypoint: copies game/ and screenshots/ to the output
// directory and writes the judge dossier with the vendored make.fun
// library (vendor/makefun-game.ts, copied from the kit unchanged).
// Run: MAKEFUN_OUTPUT_DIR=out node main.ts   (Node 22+)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('SENJA POST: game/, screenshots/ and dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems: string[] = [];
  const shots = existsSync(join(out, 'screenshots')) ? readdirSync(join(out, 'screenshots')) : [];
  if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4)`);
  for (const name of shots) {
    const bytes = statSync(join(out, 'screenshots', name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
  }
  if (!existsSync(join(out, 'game', 'index.html'))) problems.push('game/index.html is missing');
  console.error('main.ts: no dossier.json written:', err.message);
  for (const p of problems) console.error('  dossier cap:', p);
  process.exitCode = 1;
}
