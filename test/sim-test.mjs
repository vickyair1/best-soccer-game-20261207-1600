// Headless proof for Emberfall Derby: full AI-versus-AI matches through the
// real simulation. Every match must reach full-time, produce goals, shots,
// passes and set pieces, and replay identically from the same seed.

import { createMatch, stepMatch, possessionShare } from '../game/src/match.js';

const FIXED_DT = 1 / 60;
const MAX_STEPS = 60 * 60 * 12;

function runMatch(seed, cupMatch) {
  const match = createMatch({
    seed,
    difficulty: 1,
    realMinutes: 2,
    cupMatch,
    humanTeamIndex: null,
    formations: ['4-3-3', '4-4-2'],
    mentalities: ['balanced', 'balanced'],
  });
  let steps = 0;
  let sawKickoff = false;
  let sawHalftime = false;
  let sawSetpiece = false;
  while (match.phase !== 'fulltime' && steps < MAX_STEPS) {
    stepMatch(match, FIXED_DT, null);
    steps++;
    for (const event of match.events) {
      if (event.type === 'kickoff') sawKickoff = true;
      if (event.type === 'halftime') sawHalftime = true;
      if (event.type === 'setpiece') sawSetpiece = true;
    }
  }
  return { match, steps, sawKickoff, sawHalftime, sawSetpiece };
}

function fingerprint(match) {
  const [home, away] = match.teams;
  return [
    `${home.score}-${away.score}`,
    home.stats.shots, away.stats.shots,
    home.stats.passes, away.stats.passes,
    home.stats.corners + away.stats.corners,
    home.stats.fouls + away.stats.fouls,
    home.stats.xg.toFixed(3), away.stats.xg.toFixed(3),
    match.events.length,
  ].join('|');
}

let failures = 0;
function check(condition, message) {
  if (condition) {
    console.log(`PASS ${message}`);
  } else {
    console.log(`FAIL ${message}`);
    failures++;
  }
}

for (const seed of [11, 42, 97]) {
  const { match, steps, sawKickoff, sawHalftime, sawSetpiece } = runMatch(seed, false);
  const [home, away] = match.teams;
  const totalGoals = home.score + away.score;
  const totalShots = home.stats.shots + away.stats.shots;
  const totalPasses = home.stats.passes + away.stats.passes;
  const possession = possessionShare(match);
  console.log(`seed ${seed}: ${home.score}-${away.score}, shots ${totalShots}, passes ${totalPasses}, xG ${home.stats.xg.toFixed(2)}-${away.stats.xg.toFixed(2)}, possession ${possession[0]}-${possession[1]}, steps ${steps}`);
  check(match.phase === 'fulltime', `seed ${seed} reaches full-time`);
  check(match.clock >= 90, `seed ${seed} clock reaches 90 (${match.clock.toFixed(1)})`);
  check(sawKickoff, `seed ${seed} kickoff happened`);
  check(sawHalftime, `seed ${seed} half-time happened`);
  check(sawSetpiece, `seed ${seed} set pieces happened`);
  check(totalGoals >= 1 && totalGoals <= 9, `seed ${seed} goals in sane range (${totalGoals})`);
  check(totalShots >= 6, `seed ${seed} shots >= 6 (${totalShots})`);
  check(totalPasses >= 40, `seed ${seed} passes >= 40 (${totalPasses})`);
  check(home.stats.passesCompleted + away.stats.passesCompleted >= 15, `seed ${seed} completed passes >= 15 (${home.stats.passesCompleted + away.stats.passesCompleted})`);
  check(home.stats.shots >= 1 && away.stats.shots >= 1, `seed ${seed} both teams shoot (${home.stats.shots}-${away.stats.shots})`);
  check(home.stats.onTarget + away.stats.onTarget >= 2, `seed ${seed} shots on target recorded`);
}

const first = runMatch(42, false);
const second = runMatch(42, false);
check(fingerprint(first.match) === fingerprint(second.match), 'same seed replays identically (deterministic)');

const cup = runMatch(1234, true);
check(cup.match.phase === 'fulltime', 'cup match reaches full-time');
check(cup.match.winnerIndex !== null, 'cup match always produces a winner (extra time / penalties)');

console.log(failures === 0 ? 'ALL SIM TESTS PASS' : `${failures} SIM TEST FAILURES`);
process.exit(failures === 0 ? 0 : 1);
