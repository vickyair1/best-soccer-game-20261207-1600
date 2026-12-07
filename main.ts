// Kestrel Derby hand-in program (Node 22, standard library only).
// The game is the static site under game/; this program copies game/
// and screenshots/ from beside itself into the output directory and
// writes dossier.json there with the vendored make.fun library, so
// the grader's rebuild produces the same bytes. No clock, no
// randomness, no network: two runs write identical output.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the
// rest refuse an entry the scorer would refuse, so a local run fails
// exactly where the gate would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) return;
  cpSync(source, join(outputDir, name), { recursive: true });
}

function treeTotals(dir: string): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      entries += 1;
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) bytes += statSync(path).size;
    }
  };
  walk(dir);
  return { entries, bytes };
}

function refusalReport(err: Error): string {
  const lines: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  const gameOut = join(outputDir, 'game');
  if (existsSync(gameOut)) {
    const totals = treeTotals(gameOut);
    lines.push(`  game/ in the output holds ${totals.entries} entries, ${totals.bytes} bytes (caps: 993 entries, 50331648 bytes)`);
  }
  const shotsOut = join(outputDir, 'screenshots');
  if (existsSync(shotsOut)) {
    for (const name of readdirSync(shotsOut).sort()) {
      lines.push(`  screenshots/${name}: ${statSync(join(shotsOut, name)).size} bytes (cap: 262144)`);
    }
  }
  return lines.join('\n');
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
copyIntoOutput('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(err));
  process.exitCode = 1;
}
