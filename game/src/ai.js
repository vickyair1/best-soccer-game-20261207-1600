// Kestrel Derby — team brains: pressing shape, support runs, the
// carrier's pass/dribble/shoot choice and the goalkeeper's angles.
// Depth lives here: a move is shaped by runners, not by chasing.

import { PITCH, TUNING } from './config.js';
import { anchorPoint, nearestPlayer } from './players.js';
import { clamp, dist } from './rng.js';

export function attackGoalX(dir) {
  return dir > 0 ? PITCH.right : PITCH.left;
}

export function defendGoalX(dir) {
  return dir > 0 ? PITCH.left : PITCH.right;
}

function goalCentreY() {
  return (PITCH.top + PITCH.bottom) / 2;
}

// Movement targets for a whole team. The nearest defender presses the
// carrier, the second screens the passing lane to the striker, everyone
// else holds the sliding formation block; with the ball, wide players
// run beyond it so a pass forward is always on.
export function planTeamShape(state, club, dir) {
  const team = state.teams[club];
  const ball = state.ball;
  const owner = ball.owner;
  const teamHasBall = owner !== null && owner.club === club;
  const targets = new Map();
  const outfield = team.filter((p) => p.role !== 'GK');
  const sorted = [...outfield].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));

  for (const p of team) {
    if (p.role === 'GK') {
      targets.set(p, keeperTarget(state, p, dir));
      continue;
    }
    if (owner === p) continue; // the carrier is steered by its decision
    const anchor = anchorPoint(p, dir, ball, teamHasBall);
    let tx = anchor.x;
    let ty = anchor.y;
    let sprint = false;
    if (!teamHasBall && owner) {
      if (p === sorted[0]) {
        // Press: close the carrier down, arriving goal-side.
        tx = owner.x - dir * 6;
        ty = owner.y;
        sprint = true;
      } else if (p === sorted[1]) {
        // Screen: stand in the lane between carrier and the striker.
        const striker = state.teams[owner.club].find((q) => q.role === 'ST');
        tx = (owner.x + striker.x) / 2;
        ty = (owner.y + striker.y) / 2;
        sprint = dist(p.x, p.y, tx, ty) > 90;
      }
    } else if (teamHasBall) {
      if (p.role === 'LW' || p.role === 'ST') {
        // Run beyond the ball toward the far post and the near channel.
        tx = clamp(ball.x + dir * 150, PITCH.left + 30, PITCH.right - 30);
        ty = p.role === 'LW' ? PITCH.top + 70 : goalCentreY() + (ball.y < goalCentreY() ? 60 : -60);
        sprint = true;
      } else if (p.role === 'CM') {
        // Offer the wall pass: stay a short angle behind the carrier.
        tx = owner.x - dir * 70;
        ty = owner.y + (p.slot === 3 ? -64 : 64);
      }
    } else if (!owner) {
      // Loose ball: the nearest two chase it, the rest keep shape.
      if (p === sorted[0] || p === sorted[1]) {
        tx = ball.x + ball.vx * 0.18;
        ty = ball.y + ball.vy * 0.18;
        sprint = p === sorted[0];
      }
    }
    targets.set(p, { tx, ty, sprint });
  }
  return targets;
}

// The keeper shades toward the ball side of the goal and steps off the
// line as the ball comes closer, narrowing the angle.
export function keeperTarget(state, keeper, dir) {
  const ball = state.ball;
  const goalX = defendGoalX(dir);
  const cy = goalCentreY();
  const ballDist = Math.abs(ball.x - goalX);
  const stepOut = clamp(120 - ballDist * 0.12, 12, 52);
  const shade = clamp((ball.y - cy) * 0.42, -PITCH.goalMouth / 2 + 10, PITCH.goalMouth / 2 - 10);
  return {
    tx: goalX + dir * stepOut,
    ty: cy + shade,
    sprint: dist(keeper.x, keeper.y, goalX + dir * stepOut, cy + shade) > 60,
  };
}

// Pick the pass that most improves the attack: forward, into space,
// away from the nearest marker. A through ball leads the runner.
export function choosePassTarget(state, carrier, dir, through, rng, passErr) {
  const team = state.teams[carrier.club];
  const foes = state.teams[1 - carrier.club];
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * dir;
    const marker = nearestPlayer(foes, mate.x, mate.y, null).distance;
    const lane = nearestPlayer(foes, (mate.x + carrier.x) / 2, (mate.y + carrier.y) / 2, null).distance;
    let score = forward * 0.9 + marker * 0.55 + lane * 0.4 - dist(carrier.x, carrier.y, mate.x, mate.y) * 0.18;
    if (through) score += forward > 30 ? 60 : -40;
    score += rng.range(-8, 8);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return null;
  const lead = through ? 64 : 14;
  return {
    mate: best,
    tx: clamp(best.x + dir * lead + rng.range(-passErr, passErr) * 60, PITCH.left + 8, PITCH.right - 8),
    ty: clamp(best.y + rng.range(-passErr, passErr) * 46, PITCH.top + 8, PITCH.bottom - 8),
  };
}

// The carrier's brain: shoot when the angle is honest, pass when the
// press arrives, otherwise dribble into the space the shape opened.
export function decideCarrierAction(state, carrier, dir, diff, rng) {
  const ball = state.ball;
  const goalX = attackGoalX(dir);
  const cy = goalCentreY();
  const toGoal = dist(carrier.x, carrier.y, goalX, cy);
  const presser = nearestPlayer(state.teams[1 - carrier.club], carrier.x, carrier.y, null);
  const pressure = presser.distance;
  const inRange = toGoal < 330;
  const angle = Math.abs(carrier.y - cy) < 170;

  if (inRange && angle && rng.chance(diff.aiShoot)) {
    const keeper = state.teams[1 - carrier.club].find((p) => p.role === 'GK');
    const farPost = keeper.y < cy ? cy + PITCH.goalMouth / 2 - 14 : cy - PITCH.goalMouth / 2 + 14;
    return {
      kind: 'shoot',
      tx: goalX,
      ty: farPost + rng.range(-8, 8),
      power: clamp(0.55 + (330 - toGoal) / 700, 0.5, 1),
      lift: toGoal > 210 ? rng.range(120, 210) : rng.range(30, 90),
    };
  }
  if (pressure < 74 || (toGoal > 420 && rng.chance(0.5))) {
    const through = toGoal < 460 && rng.chance(0.42);
    const pass = choosePassTarget(state, carrier, dir, through, rng, diff.aiPassErr);
    if (pass) return { kind: through ? 'through' : 'pass', ...pass };
  }
  // Dribble: head for goal, veering away from the nearest defender.
  let tx = goalX;
  let ty = cy + (carrier.y < cy ? -40 : 40);
  if (presser.player && pressure < 120) {
    ty = carrier.y + (carrier.y < presser.player.y ? -120 : 120);
    tx = carrier.x + dir * 130;
  }
  return { kind: 'dribble', tx: clamp(tx, PITCH.left + 16, PITCH.right - 16), ty: clamp(ty, PITCH.top + 16, PITCH.bottom - 16), sprint: pressure > 90 && carrier.stamina > 0.25 };
}

// A keeper with the ball looks long for the striker, or rolls it short
// when the press is still high up the pitch.
export function keeperDistribution(state, keeper, dir, rng) {
  const striker = state.teams[keeper.club].find((p) => p.role === 'ST');
  const winger = state.teams[keeper.club].find((p) => p.role === 'LW');
  const target = rng.chance(0.62) ? striker : winger;
  return {
    mate: target,
    tx: target.x + dir * 30,
    ty: target.y + rng.range(-16, 16),
    speed: TUNING.throughSpeed + 60,
    lift: 150,
  };
}
