// goalkeeper.js — the keeper's craft: standing on the bisector between ball and
// goal, stepping out as the shot closes in, diving with real reach, rushing a
// one-on-one, and distributing to start the next attack.

import { PITCH, HALF_LENGTH, clamp, distanceBetween } from './pitch.js';
import { ballSpeed } from './ball.js';

export function keeperHomePosition(keeper, ball, defendSign) {
  const goalX = defendSign * HALF_LENGTH;
  const ballDistToGoal = Math.abs(ball.x - goalX);
  const stepOut = clamp(6.5 - ballDistToGoal * 0.09, 0.8, 5.2);
  const bisectorY = clamp(ball.y * (stepOut / Math.max(6, ballDistToGoal)), -PITCH.goalWidth / 2, PITCH.goalWidth / 2);
  return {
    x: goalX - defendSign * stepOut,
    y: clamp(bisectorY * 2.2, -PITCH.goalWidth * 0.72, PITCH.goalWidth * 0.72),
  };
}

export function keeperShouldRush(keeper, ball, defendSign, nearestDefenderDist) {
  const distToGoal = Math.abs(ball.x - defendSign * HALF_LENGTH);
  const ballLoose = ball.ownerId === null;
  const carrierClose = distToGoal < 16;
  return carrierClose && (ballLoose || nearestDefenderDist > 6) && Math.abs(ball.y) < 14;
}

export function keeperDiveReach(keeper) {
  const reflex = keeper.ratings.defending / 100;
  const freshness = 0.8 + 0.2 * (keeper.stamina / 100);
  return (1.7 + reflex * 1.5) * freshness;
}

export function attemptSave(keeper, ball, defendSign, rng) {
  const speed = ballSpeed(ball);
  const headingToGoal = Math.sign(ball.vx) === defendSign;
  if (!headingToGoal || speed < 3) return null;
  const goalX = defendSign * HALF_LENGTH;
  const timeToLine = Math.abs(goalX - ball.x) / Math.max(1, Math.abs(ball.vx));
  if (timeToLine > 0.85) return null;
  const yAtLine = ball.y + ball.vy * timeToLine;
  const zAtLine = ball.z + ball.vz * timeToLine - 4.9 * timeToLine * timeToLine;
  if (Math.abs(yAtLine) > PITCH.goalWidth / 2 || zAtLine > PITCH.barHeight) return null;
  const keeperReach = keeperDiveReach(keeper);
  const gapY = Math.abs(yAtLine - keeper.y);
  const heightPenalty = zAtLine > 1.4 ? (zAtLine - 1.4) * 0.55 : 0;
  const speedPenalty = clamp((speed - 14) * 0.035, 0, 0.5);
  const reaction = keeper.ratings.defending / 100;
  const saveChance = clamp(0.84 - gapY * 0.3 - heightPenalty - speedPenalty + reaction * 0.1, 0.03, 0.94);
  const diveSide = yAtLine >= keeper.y ? 1 : -1;
  keeper.diveTimer = 0.55;
  keeper.diveDirection = diveSide;
  if (gapY <= keeperReach && rng.chance(saveChance)) {
    const caught = speed < 13 && rng.chance(0.55 + reaction * 0.3);
    return { saved: true, caught, yAtLine, diveSide };
  }
  return { saved: false, caught: false, yAtLine, diveSide };
}

export function keeperDistributionTarget(keeper, teammates, rng) {
  const options = teammates
    .filter((p) => !p.isGoalkeeper && !p.sentOff)
    .map((p) => ({ player: p, space: distanceBetween(p, keeper) }))
    .sort((a, b) => b.space - a.space);
  if (options.length === 0) return null;
  const roll = rng.nextFloat();
  if (roll < 0.55) return { kind: 'throw', player: options[options.length - 1].player };
  if (roll < 0.9) return { kind: 'short-kick', player: options[Math.floor(options.length / 2)].player };
  return { kind: 'long-kick', player: options[0].player };
}
