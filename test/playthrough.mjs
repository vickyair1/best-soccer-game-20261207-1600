// Kestrel Derby playthrough test: runs whole AI-vs-AI matches through
// the real simulation and proves the match completes, goals register,
// restarts happen and the clock ends the match at full-time.

import { simulateMatch } from '../game/src/match.js';

let failures = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  if (!ok) failures += 1;
}

for (const seed of [7, 42, 1999]) {
  const result = simulateMatch(seed, 120);
  const totalGoals = result.score[0] + result.score[1];
  const totalShots = result.stats[0].shots + result.stats[1].shots;
  const totalPasses = result.stats[0].passes + result.stats[1].passes;
  const restarts = result.stats[0].corners + result.stats[1].corners + result.stats[0].fouls + result.stats[1].fouls;
  check(`seed ${seed}: match reaches full-time`, result.finished, `clock=${result.clock.toFixed(1)} steps=${result.steps}`);
  check(`seed ${seed}: goals register`, totalGoals >= 1, `score=${result.score[0]}-${result.score[1]}`);
  check(`seed ${seed}: shots are taken`, totalShots >= 4, `shots=${totalShots}`);
  check(`seed ${seed}: passing shapes moves`, totalPasses >= 10, `passes=${totalPasses}`);
  check(`seed ${seed}: restarts occur (corners/fouls)`, restarts >= 1, `corners+fouls=${restarts}`);
  check(`seed ${seed}: clock ends at 90`, result.clock === 90, `clock=${result.clock}`);
}

console.log(failures === 0 ? 'PLAYTHROUGH: ALL PASS' : `PLAYTHROUGH: ${failures} FAILURES`);
process.exitCode = failures === 0 ? 0 : 1;
