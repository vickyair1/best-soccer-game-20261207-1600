// team-ai.js — how a team thinks without the ball and with it: the shape slides
// toward the ball, the nearest men press while a cover shadow screens the pass,
// support runners overlap and underlap, and the offside line steps up together.

import { PITCH, HALF_LENGTH, HALF_WIDTH, clamp, distanceBetween } from './pitch.js';
import { FORMATIONS, MENTALITIES } from './squads.js';

export function formationHomeSpot(slot, teamSign, mentalityKey) {
  const mentality = MENTALITIES[mentalityKey];
  const [role, nx, ny] = slot;
  const xNorm = teamSign > 0 ? nx : 1 - nx;
  const lineShift = role === 'GK' ? 0 : (mentality.lineHeight - 1) * 0.06;
  const x = (clamp(xNorm + lineShift * teamSign, 0.02, 0.98) - 0.5) * PITCH.length;
  const y = (ny - 0.5) * PITCH.width * mentality.width;
  return { x, y: clamp(y, -HALF_WIDTH + 1.5, HALF_WIDTH - 1.5) };
}

export function shiftShapeTowardBall(team, ball, teamSign, hasPossession) {
  const ballPullX = ball.x * (hasPossession ? 0.2 : 0.26);
  const ballPullY = ball.y * 0.18;
  const ballInOurHalf = ball.x * teamSign < 0;
  for (const player of team.players) {
    if (player.isGoalkeeper || player.hasBall || player.sentOff) continue;
    const roleDepth = player.slotRole === 'ST' ? 0.4 : player.slotRole === 'CB' ? 1.15 : 0.85;
    let targetX = player.homeX + ballPullX * roleDepth;
    if (!hasPossession && ballInOurHalf && ['CB', 'RB', 'LB', 'DM'].includes(player.slotRole)) {
      targetX -= teamSign * 5.5;
    }
    if (hasPossession && ['ST', 'RW', 'LW'].includes(player.slotRole)) {
      targetX = Math.max(targetX * teamSign, (ball.x + teamSign * 8) * teamSign) * teamSign;
    }
    player.targetX = clamp(targetX, -HALF_LENGTH + 1, HALF_LENGTH - 1);
    player.targetY = clamp(player.homeY + ballPullY, -HALF_WIDTH + 1, HALF_WIDTH - 1);
    player.aiState = 'shape';
  }
}

export function assignPressing(team, ball, ballCarrier, mentalityKey) {
  const mentality = MENTALITIES[mentalityKey];
  const outfield = team.players.filter((p) => !p.isGoalkeeper && !p.sentOff && !p.substituted);
  const sorted = [...outfield].sort((a, b) => distanceBetween(a, ball) - distanceBetween(b, ball));
  const pressers = mentality.pressIntensity > 1.1 ? 3 : mentality.pressIntensity > 0.7 ? 2 : 1;
  const ballInPressZone = ball.x * (team.sign) < 6 || Math.abs(ball.y) > 24;
  sorted.forEach((player, index) => {
    if (index < pressers && ballInPressZone) {
      const lead = ballCarrier ? 0.3 : 0;
      const laneCut = index === 1 ? -team.sign * 2.2 : 0;
      player.targetX = ball.x + (ballCarrier ? ballCarrier.vx * lead : 0) + laneCut;
      player.targetY = ball.y + (ballCarrier ? ballCarrier.vy * lead : 0);
      player.aiState = 'press';
      player.sprinting = player.stamina > 18;
    } else if (index < pressers) {
      const goalSide = ball.x - team.sign * 2.6;
      player.targetX = goalSide;
      player.targetY = ball.y * 0.85;
      player.aiState = 'contain';
      player.sprinting = player.stamina > 30;
    } else if (index === pressers) {
      player.targetX = (ball.x + player.homeX) / 2;
      player.targetY = ball.y * 0.6 + player.homeY * 0.4;
      player.aiState = 'cover-shadow';
      player.sprinting = false;
    } else {
      player.sprinting = false;
    }
  });
  return sorted;
}

export function makeSupportRuns(team, ball, teamSign) {
  const carrier = team.players.find((p) => p.hasBall);
  if (!carrier) return;
  for (const player of team.players) {
    if (player === carrier || player.isGoalkeeper || player.sentOff) continue;
    const ahead = (player.homeX - ball.x) * teamSign > -4;
    if (!ahead) {
      if (['CM', 'DM', 'CB'].includes(player.slotRole)) {
        player.targetX = clamp(carrier.x - teamSign * 7, -HALF_LENGTH + 2, HALF_LENGTH - 2);
        player.targetY = clamp(player.homeY * 0.8 + ball.y * 0.2, -HALF_WIDTH + 2, HALF_WIDTH - 2);
        player.aiState = 'show-for-ball';
        player.sprinting = false;
      }
      continue;
    }
    const wideRole = ['RW', 'LW', 'WB', 'RB', 'LB', 'RM', 'LM'].includes(player.slotRole);
    if (wideRole) {
      player.targetX = clamp(ball.x + teamSign * 19, -HALF_LENGTH + 2, HALF_LENGTH - 2);
      player.targetY = clamp(player.homeY * 1.18, -HALF_WIDTH + 2, HALF_WIDTH - 2);
      player.aiState = 'overlap';
      player.sprinting = player.stamina > 25;
    } else if (player.slotRole === 'ST' || player.slotRole === 'AM') {
      player.targetX = clamp(Math.max(player.homeX * teamSign, (ball.x + teamSign * 16) * teamSign) * teamSign, -HALF_LENGTH + 2, HALF_LENGTH - 2);
      player.targetY = clamp(player.homeY * 0.7 + ball.y * 0.3, -HALF_WIDTH + 2, HALF_WIDTH - 2);
      player.aiState = 'third-man-run';
      player.sprinting = player.stamina > 30;
    }
  }
}

export function offsideLineX(defendingTeam, defendSign) {
  const outfield = defendingTeam.players.filter((p) => !p.sentOff && !p.substituted);
  const depths = outfield.map((p) => p.x * defendSign).sort((a, b) => b - a);
  if (depths.length < 2) return defendSign * HALF_LENGTH;
  return depths[1] * defendSign;
}

export function isOffsidePosition(player, ball, defendingTeam, attackSign) {
  if (player.isGoalkeeper) return false;
  const inOpponentHalf = player.x * attackSign > 0;
  if (!inOpponentHalf) return false;
  const aheadOfBall = (player.x - ball.x) * attackSign > 0.3;
  if (!aheadOfBall) return false;
  const line = offsideLineX(defendingTeam, attackSign);
  return (player.x - line) * attackSign > 0.15;
}

export function choosePassTarget(carrier, teammates, opponents, teamSign, rng, difficulty) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.sentOff || mate.substituted) continue;
    const dist = distanceBetween(carrier, mate);
    if (dist < 3 || dist > 42) continue;
    const progress = (mate.x - carrier.x) * teamSign;
    const nearestOpponent = Math.min(...opponents.filter((o) => !o.sentOff).map((o) => distanceBetween(o, mate)));
    const openness = clamp(nearestOpponent / 9, 0, 1.4);
    const laneBlocked = opponents.some((o) => {
      if (o.sentOff) return false;
      const t = clamp(((o.x - carrier.x) * (mate.x - carrier.x) + (o.y - carrier.y) * (mate.y - carrier.y)) / (dist * dist), 0, 1);
      const px = carrier.x + (mate.x - carrier.x) * t;
      const py = carrier.y + (mate.y - carrier.y) * t;
      return Math.sqrt((o.x - px) ** 2 + (o.y - py) ** 2) < 1.6 && t > 0.12 && t < 0.9;
    });
    const noise = rng.gaussian(0, 2.2 - difficulty * 0.5);
    const inFinalThird = mate.x * teamSign > HALF_LENGTH / 3;
    const backwardPenalty = progress < -2 ? 7 : 0;
    const longBallPenalty = Math.max(0, dist - 27) * 0.85;
    const score = progress * 1.7 + openness * 3.4 - dist * 0.06 - longBallPenalty - (laneBlocked ? 6 : 0) - backwardPenalty + (inFinalThird ? 6 : 0) + noise;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best ? { target: best, score: bestScore } : null;
}

export function carrierDecision(carrier, context, rng) {
  const { ball, teamSign, teammates, opponents, difficulty, mentalityKey } = context;
  const goalX = teamSign * HALF_LENGTH;
  const distToGoal = Math.abs(goalX - carrier.x);
  const pressure = Math.min(...opponents.filter((o) => !o.sentOff).map((o) => distanceBetween(o, carrier)));
  const mentality = MENTALITIES[mentalityKey];
  const shootRange = 36 + (carrier.ratings.shooting - 60) * 0.25;
  const poorAngle = distToGoal > 24 && Math.abs(carrier.y) > 14;
  if (distToGoal < shootRange && Math.abs(carrier.y) < 25 && pressure > 1.2 && (!poorAngle || rng.chance(0.25))) {
    const angleQuality = 1 - Math.abs(carrier.y) / 30;
    if (rng.chance(0.6 + angleQuality * 0.4 + (mentality.tempo - 1) * 0.3)) return { action: 'shoot' };
  }
  if (distToGoal < 42 && pressure > 2.8) return { action: 'dribble' };
  if (distToGoal < 56 && rng.chance(0.55)) {
    const pass = choosePassTarget(carrier, teammates, opponents, teamSign, rng, difficulty);
    if (pass && (pass.target.x - carrier.x) * teamSign > 5) return { action: 'through-ball', target: pass.target };
  }
  if (pressure > 4.5) return { action: 'dribble' };
  if (pressure < 2.4) {
    const nearestOpponent = opponents.filter((o) => !o.sentOff).sort((a, b) => distanceBetween(a, carrier) - distanceBetween(b, carrier))[0];
    const paceEdge = nearestOpponent ? carrier.ratings.pace - nearestOpponent.ratings.pace : 0;
    if (paceEdge > -6 && rng.chance(0.34)) return { action: 'dribble' };
    const pass = choosePassTarget(carrier, teammates, opponents, teamSign, rng, difficulty);
    if (pass) return { action: 'pass', target: pass.target };
  }
  const pass = choosePassTarget(carrier, teammates, opponents, teamSign, rng, difficulty);
  if (pass && rng.chance(0.68)) return { action: 'pass', target: pass.target };
  return { action: 'dribble' };
}

export function dribbleTarget(carrier, opponents, teamSign, rng) {
  const goalX = teamSign * HALF_LENGTH;
  const nearest = opponents.filter((o) => !o.sentOff).sort((a, b) => distanceBetween(a, carrier) - distanceBetween(b, carrier))[0];
  let targetY = carrier.y * 0.92;
  if (nearest && distanceBetween(nearest, carrier) < 5) {
    targetY = carrier.y + (carrier.y >= nearest.y ? 4.5 : -4.5) + rng.gaussian(0, 1);
  }
  return {
    x: clamp(carrier.x + teamSign * 14, -HALF_LENGTH + 1.5, HALF_LENGTH - 1.5),
    y: clamp(targetY * 0.9, -HALF_WIDTH + 1.5, HALF_WIDTH - 1.5),
  };
}

export function formationSlots(formationName) {
  return FORMATIONS[formationName];
}
