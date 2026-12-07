// set-pieces.js — restarts with ceremony: throw-ins, corner routines with men
// attacking the near and far posts, goal kicks, free kicks behind a wall with a
// curling aim, and penalties.

import { PITCH, HALF_LENGTH, HALF_WIDTH, clamp, angleTo } from './pitch.js';
import { strikeBall, passBallToward } from './ball.js';

export function throwInSetup(ball, team, opponents) {
  const spot = { x: clamp(ball.x, -HALF_LENGTH + 2, HALF_LENGTH - 2), y: Math.sign(ball.y) * (HALF_WIDTH - 0.4) };
  const taker = nearestOutfield(team, spot);
  return { kind: 'throw-in', spot, taker, teamIndex: team.index };
}

export function cornerSetup(ball, team, attackSign) {
  const spot = { x: attackSign * (HALF_LENGTH - 0.6), y: Math.sign(ball.y || 1) * (HALF_WIDTH - 0.6) };
  const taker = nearestOutfield(team, spot);
  const routines = ['near-post-flick', 'far-post-loft', 'short-corner', 'edge-of-box'];
  return { kind: 'corner', spot, taker, teamIndex: team.index, routines };
}

export function goalKickSetup(team, defendSign) {
  const keeper = team.players.find((p) => p.isGoalkeeper);
  const spot = { x: defendSign * (HALF_LENGTH - PITCH.sixYardDepth), y: 0 };
  return { kind: 'goal-kick', spot, taker: keeper, teamIndex: team.index };
}

export function freeKickSetup(ball, team, defendingTeam, attackSign, foulSpot) {
  const spot = { x: foulSpot.x, y: foulSpot.y };
  const taker = bestFreeKickTaker(team, spot, attackSign);
  const distToGoal = Math.abs(attackSign * HALF_LENGTH - spot.x);
  const inShootingRange = distToGoal < 32 && Math.abs(spot.y) < 24;
  const wall = inShootingRange ? buildWall(defendingTeam, spot, attackSign) : [];
  return { kind: 'free-kick', spot, taker, teamIndex: team.index, wall, inShootingRange };
}

export function buildWall(defendingTeam, spot, attackSign) {
  const goal = { x: attackSign * HALF_LENGTH, y: 0 };
  const angle = angleTo(spot, goal);
  const wallCentre = {
    x: spot.x + Math.cos(angle) * 9.15,
    y: spot.y + Math.sin(angle) * 9.15,
  };
  const candidates = defendingTeam.players
    .filter((p) => !p.isGoalkeeper && !p.sentOff)
    .sort((a, b) => Math.abs(a.x - wallCentre.x) + Math.abs(a.y - wallCentre.y) - (Math.abs(b.x - wallCentre.x) + Math.abs(b.y - wallCentre.y)));
  const wallSize = Math.abs(spot.y) < 10 ? 4 : 3;
  return candidates.slice(0, wallSize).map((player, index) => ({
    player,
    x: wallCentre.x + Math.cos(angle + Math.PI / 2) * (index - (wallSize - 1) / 2) * 0.62,
    y: wallCentre.y + Math.sin(angle + Math.PI / 2) * (index - (wallSize - 1) / 2) * 0.62,
  }));
}

export function bestFreeKickTaker(team, spot, attackSign) {
  const candidates = team.players.filter((p) => !p.isGoalkeeper && !p.sentOff);
  candidates.sort((a, b) => (b.ratings.shooting + b.ratings.passing) - (a.ratings.shooting + a.ratings.passing));
  return candidates[0];
}

export function nearestOutfield(team, spot) {
  const candidates = team.players.filter((p) => !p.isGoalkeeper && !p.sentOff && !p.substituted);
  candidates.sort((a, b) => ((a.x - spot.x) ** 2 + (a.y - spot.y) ** 2) - ((b.x - spot.x) ** 2 + (b.y - spot.y) ** 2));
  return candidates[0];
}

export function takeThrowIn(ball, setup, team, rng) {
  const options = team.players.filter((p) => p !== setup.taker && !p.isGoalkeeper && !p.sentOff);
  options.sort((a, b) => ((a.x - ball.x) ** 2 + (a.y - ball.y) ** 2) - ((b.x - ball.x) ** 2 + (b.y - ball.y) ** 2));
  const receiver = options[Math.min(options.length - 1, rng.nextInt(0, 2))];
  passBallToward(ball, { x: receiver.x, y: receiver.y }, 9, 1.6);
  ball.lastTouchTeam = setup.teamIndex;
  ball.lastTouchPlayerId = setup.taker.id;
  return receiver;
}

export function takeCorner(ball, setup, team, attackSign, rng) {
  const routine = rng.pick(setup.routines);
  const goal = { x: attackSign * HALF_LENGTH, y: 0 };
  const attackers = team.players.filter((p) => !p.isGoalkeeper && !p.sentOff && ['ST', 'CB', 'AM', 'CM'].includes(p.slotRole));
  let target;
  if (routine === 'near-post-flick') target = { x: goal.x - attackSign * 5.5, y: Math.sign(ball.y) * 2.2 };
  else if (routine === 'far-post-loft') target = { x: goal.x - attackSign * 7, y: -Math.sign(ball.y) * 4.5 };
  else if (routine === 'edge-of-box') target = { x: goal.x - attackSign * 18, y: rng.nextRange(-5, 5) };
  else target = { x: ball.x - attackSign * 6, y: ball.y * 0.82 };
  passBallToward(ball, target, routine === 'short-corner' ? 10 : 16, routine === 'short-corner' ? 0.4 : 4.6);
  ball.lastTouchTeam = setup.teamIndex;
  ball.lastTouchPlayerId = setup.taker.id;
  for (const attacker of attackers) {
    attacker.targetX = target.x + rng.gaussian(0, 1.6);
    attacker.targetY = target.y + rng.gaussian(0, 1.6);
    attacker.aiState = 'attack-corner';
  }
  return routine;
}

export function takeFreeKick(ball, setup, team, attackSign, rng) {
  const goal = { x: attackSign * HALF_LENGTH, y: rng.nextRange(-2.8, 2.8) };
  if (setup.inShootingRange && rng.chance(0.72)) {
    const angle = angleTo(ball, goal);
    const power = rng.nextRange(20, 26);
    strikeBall(ball, angle + rng.gaussian(0, 0.035), power, rng.nextRange(3.4, 5.2), rng.nextRange(-0.8, 0.8));
    ball.lastTouchTeam = setup.teamIndex;
    ball.lastTouchPlayerId = setup.taker.id;
    return 'shot';
  }
  const options = team.players.filter((p) => p !== setup.taker && !p.isGoalkeeper && !p.sentOff);
  options.sort((a, b) => (b.x * attackSign) - (a.x * attackSign));
  const receiver = options[rng.nextInt(0, Math.min(3, options.length - 1))];
  passBallToward(ball, { x: receiver.x, y: receiver.y }, 13, 2.2);
  ball.lastTouchTeam = setup.teamIndex;
  ball.lastTouchPlayerId = setup.taker.id;
  return 'cross';
}

export function penaltySetup(team, attackSign) {
  const spot = { x: attackSign * (HALF_LENGTH - PITCH.penaltySpot), y: 0 };
  const taker = team.players.filter((p) => !p.isGoalkeeper && !p.sentOff).sort((a, b) => b.ratings.shooting - a.ratings.shooting)[0];
  return { kind: 'penalty', spot, taker, teamIndex: team.index };
}

export function takePenalty(ball, setup, keeper, attackSign, rng) {
  const corner = rng.pick([-2.9, -1.4, 1.4, 2.9]);
  const target = { x: attackSign * HALF_LENGTH, y: corner + rng.gaussian(0, 0.35) };
  const angle = angleTo(ball, target);
  const power = rng.nextRange(23, 28);
  strikeBall(ball, angle, power, rng.nextRange(0.4, 2.4), 0);
  ball.lastTouchTeam = setup.teamIndex;
  ball.lastTouchPlayerId = setup.taker.id;
  keeper.diveTimer = 0.6;
  keeper.diveDirection = rng.chance(0.42) ? Math.sign(corner) : -Math.sign(corner);
  return target;
}

export function kickoffSetup(team, teamSign) {
  const spot = { x: 0, y: 0 };
  const taker = team.players.find((p) => p.slotRole === 'ST') || nearestOutfield(team, spot);
  return { kind: 'kickoff', spot, taker, teamIndex: team.index };
}
