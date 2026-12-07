// match.js — the ninety minutes: kickoff, open play, goals and celebrations,
// half-time with the sides swapped, fouls and cards, offside, stoppage time,
// full-time, and in the cup extra time and a penalty shootout. One state
// machine drives the human game and the headless AI-versus-AI proof alike.

import { PITCH, HALF_LENGTH, HALF_WIDTH, clamp, distanceBetween, angleTo, expectedGoalsValue, insidePenaltyBox } from './pitch.js';
import { createBall, stepBall, strikeBall, passBallToward, ballSpeed, checkPostCollision, deflectOffPost, ballOutOfPlay, settleBallInNet, BALL_RADIUS } from './ball.js';
import { createPlayer, stepPlayer, separatePlayers, firstTouchQuality } from './players.js';
import { keeperHomePosition, keeperShouldRush, attemptSave, keeperDistributionTarget } from './goalkeeper.js';
import { formationHomeSpot, shiftShapeTowardBall, assignPressing, makeSupportRuns, isOffsidePosition, carrierDecision, dribbleTarget } from './team-ai.js';
import { throwInSetup, cornerSetup, goalKickSetup, freeKickSetup, penaltySetup, kickoffSetup, takeThrowIn, takeCorner, takeFreeKick, takePenalty } from './set-pieces.js';
import { CLUBS, FORMATIONS, pickStartingEleven } from './squads.js';
import { makeRng } from './rng.js';

export const DIFFICULTIES = [
  { label: 'Sunday League', aiReaction: 0.62, aiAccuracy: 0.72, aiSpeed: 0.94 },
  { label: 'Pro', aiReaction: 0.82, aiAccuracy: 0.88, aiSpeed: 1.0 },
  { label: 'Legendary', aiReaction: 1.0, aiAccuracy: 1.02, aiSpeed: 1.06 },
];

export function createMatch(config) {
  const rng = makeRng(config.seed || 1);
  const match = {
    rng,
    seed: config.seed || 1,
    difficulty: config.difficulty ?? 1,
    realMinutes: config.realMinutes || 4,
    cupMatch: Boolean(config.cupMatch),
    humanTeamIndex: config.humanTeamIndex === undefined ? 0 : config.humanTeamIndex,
    teams: [],
    ball: createBall(),
    clock: 0,
    half: 1,
    phase: 'kickoff-wait',
    phaseTimer: 1.4,
    stoppage: 1,
    setpiece: null,
    events: [],
    lastEvent: null,
    pendingPass: null,
    lastPasserId: null,
    carrierDecisionTimer: 0,
    controlledPlayerId: null,
    shotCharge: 0,
    chargingShot: false,
    momentum: 0,
    momentumHistory: [],
    possessionTicks: [0, 0],
    penaltyShootout: null,
    extraTime: false,
    winnerIndex: null,
    kickoffTeamIndex: 0,
    crowdExcitement: 0,
    slowMotion: 1,
  };
  for (let i = 0; i < 2; i++) {
    const club = CLUBS[i];
    const formation = (config.formations && config.formations[i]) || '4-4-2';
    const mentality = (config.mentalities && config.mentalities[i]) || 'balanced';
    const { eleven, bench } = pickStartingEleven(club.id, formation);
    const team = {
      index: i,
      club,
      formation,
      mentality,
      sign: i === 0 ? 1 : -1,
      players: [],
      bench,
      score: 0,
      subsUsed: 0,
      stats: freshStats(),
    };
    const slots = FORMATIONS[formation];
    eleven.forEach((spec, slotIndex) => {
      const home = formationHomeSpot(slots[slotIndex], team.sign, mentality);
      team.players.push(createPlayer(spec, i, slots[slotIndex][0], home));
    });
    match.teams.push(team);
  }
  resetForKickoff(match, 0);
  return match;
}

function freshStats() {
  return { shots: 0, onTarget: 0, passes: 0, passesCompleted: 0, corners: 0, fouls: 0, xg: 0, tackles: 0, saves: 0 };
}

export function allPlayers(match) {
  return [...match.teams[0].players, ...match.teams[1].players];
}

export function playerById(match, id) {
  return allPlayers(match).find((p) => p.id === id) || null;
}

export function ballCarrier(match) {
  return match.ball.ownerId ? playerById(match, match.ball.ownerId) : null;
}

export function resetForKickoff(match, kickoffTeamIndex) {
  match.kickoffTeamIndex = kickoffTeamIndex;
  for (const team of match.teams) {
    const slots = FORMATIONS[team.formation];
    team.players.forEach((player, index) => {
      if (player.sentOff || player.substituted) return;
      const home = formationHomeSpot(slots[index], team.sign, team.mentality);
      player.homeX = home.x;
      player.homeY = home.y;
      player.x = home.x;
      player.y = home.y;
      player.targetX = home.x;
      player.targetY = home.y;
      player.vx = 0;
      player.vy = 0;
      player.hasBall = false;
      player.sprinting = false;
    });
  }
  const taker = match.teams[kickoffTeamIndex].players.find((p) => p.slotRole === 'ST' && !p.sentOff)
    || match.teams[kickoffTeamIndex].players[9];
  taker.x = -match.teams[kickoffTeamIndex].sign * 0.6;
  taker.y = 0.4;
  taker.targetX = taker.x;
  taker.targetY = taker.y;
  match.ball = createBall();
  match.ball.x = 0;
  match.ball.y = 0;
  givePossession(match, taker);
  match.pendingPass = null;
  match.phase = 'kickoff-wait';
  match.phaseTimer = 1.5;
  match.setpiece = null;
  match.kickoffRoutine = true;
  pushEvent(match, { type: 'kickoff', teamIndex: kickoffTeamIndex });
}

function givePossession(match, player) {
  for (const p of allPlayers(match)) p.hasBall = false;
  player.hasBall = true;
  match.ball.ownerId = player.id;
  match.ball.lastTouchTeam = player.teamIndex;
  match.ball.lastTouchPlayerId = player.id;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.z = 0;
  match.ball.spin = 0;
  match.ball.dead = false;
  match.carrierDecisionTimer = match.rng.nextRange(0.2, 0.5);
  if (player.teamIndex === match.humanTeamIndex) match.controlledPlayerId = player.id;
}

function pushEvent(match, event) {
  event.minute = Math.floor(match.clock) + 1;
  match.events.push(event);
  match.lastEvent = event;
  if (match.events.length > 240) match.events.shift();
}

export function clockLabel(match) {
  const totalSeconds = Math.floor(match.clock * 60);
  const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function stepMatch(match, dt, input) {
  const scaledDt = dt * match.slowMotion;
  match.slowMotion += (1 - match.slowMotion) * Math.min(1, dt * 2.2);
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.25);
  switch (match.phase) {
    case 'kickoff-wait':
      stepPlayersOnly(match, scaledDt);
      match.phaseTimer -= dt;
      if (match.phaseTimer <= 0) {
        match.phase = 'play';
        pushEvent(match, { type: 'whistle' });
      }
      break;
    case 'play':
      stepOpenPlay(match, scaledDt, input);
      break;
    case 'goal-celebration':
      stepPlayersOnly(match, scaledDt);
      match.phaseTimer -= dt;
      if (match.phaseTimer <= 0) resetForKickoff(match, match.concededTeamIndex);
      break;
    case 'setpiece':
      stepSetpiece(match, scaledDt, input);
      break;
    case 'halftime':
      match.phaseTimer -= dt;
      if (match.phaseTimer <= 0) beginSecondHalf(match);
      break;
    case 'penalties':
      stepPenaltyShootout(match, dt);
      break;
    case 'fulltime':
      break;
    default:
      break;
  }
  for (const team of match.teams) {
    if (team.players.some((p) => p.hasBall)) match.possessionTicks[team.index]++;
  }
  updateMomentum(match, dt);
}

function stepPlayersOnly(match, dt) {
  for (const player of allPlayers(match)) stepPlayer(player, dt);
  separatePlayers(allPlayers(match));
  glueBallToCarrier(match);
}

function glueBallToCarrier(match) {
  const carrier = ballCarrier(match);
  if (!carrier) return;
  const lead = 0.55;
  match.ball.x = carrier.x + Math.cos(carrier.facing) * lead;
  match.ball.y = carrier.y + Math.sin(carrier.facing) * lead;
  match.ball.z = 0;
}

function beginSecondHalf(match) {
  match.half = 2;
  match.clock = 45;
  match.stoppage = match.rng.nextInt(1, 3);
  for (const team of match.teams) team.sign = -team.sign;
  resetForKickoff(match, 1);
  pushEvent(match, { type: 'second-half' });
}

function endOfHalfReached(match) {
  if (match.extraTime) {
    if (match.half === 3) return match.clock >= 105;
    return match.clock >= 120;
  }
  if (match.half === 1) return match.clock >= 45 + match.stoppage;
  return match.clock >= 90 + match.stoppage;
}

function stepOpenPlay(match, dt, input) {
  match.clock += dt * (90 / (match.realMinutes * 60));
  if (Math.floor(match.clock) !== Math.floor(match.clock - dt * (90 / (match.realMinutes * 60))) && Math.floor(match.clock) % 10 === 0) {
    autoSubstituteTiredPlayers(match);
  }
  if (endOfHalfReached(match)) {
    finishHalf(match);
    return;
  }
  const carrier = ballCarrier(match);
  updateHumanControl(match, dt, input);
  updateTeamBrains(match, dt);
  updateCarrierActions(match, dt, input);
  attemptTackles(match, dt, input);
  const previousBallX = match.ball.x;
  if (carrier && match.ball.ownerId === carrier.id) {
    glueBallToCarrier(match);
  } else {
    stepBall(match.ball, dt);
    handlePostCollision(match, previousBallX);
    handleKeeperSave(match);
    handleBallReception(match);
    if (match.phase !== 'play') return;
    handleOutOfPlay(match);
    if (match.phase !== 'play') return;
  }
  for (const player of allPlayers(match)) stepPlayer(player, dt);
  separatePlayers(allPlayers(match));
  clampPlayersToPitch(match);
  if (match.ball.ownerId) glueBallToCarrier(match);
}

function clampPlayersToPitch(match) {
  for (const player of allPlayers(match)) {
    player.x = clamp(player.x, -HALF_LENGTH - 2, HALF_LENGTH + 2);
    player.y = clamp(player.y, -HALF_WIDTH - 1.5, HALF_WIDTH + 1.5);
  }
}

function updateHumanControl(match, dt, input) {
  if (match.humanTeamIndex === null || !input) return;
  const team = match.teams[match.humanTeamIndex];
  let controlled = playerById(match, match.controlledPlayerId);
  if (!controlled || controlled.teamIndex !== match.humanTeamIndex || controlled.sentOff) {
    controlled = nearestToBall(team, match.ball);
    match.controlledPlayerId = controlled ? controlled.id : null;
  }
  if (!controlled) return;
  controlled.isHumanControlled = true;
  const moveMagnitude = Math.sqrt(input.moveX * input.moveX + input.moveY * input.moveY);
  if (moveMagnitude > 0.1) {
    controlled.targetX = controlled.x + input.moveX * 7;
    controlled.targetY = controlled.y + input.moveY * 7;
    controlled.facing = Math.atan2(input.moveY, input.moveX);
  } else {
    controlled.targetX = controlled.x;
    controlled.targetY = controlled.y;
  }
  controlled.sprinting = Boolean(input.sprint) && controlled.stamina > 3;
  if (input.switchPressed) {
    const next = nearestToBall(team, match.ball, controlled);
    if (next) {
      controlled.isHumanControlled = false;
      match.controlledPlayerId = next.id;
    }
  }
}

function nearestToBall(team, ball, exclude) {
  const candidates = team.players.filter((p) => !p.isGoalkeeper && !p.sentOff && !p.substituted && p !== exclude);
  candidates.sort((a, b) => distanceBetween(a, ball) - distanceBetween(b, ball));
  return candidates[0] || null;
}

function updateTeamBrains(match, dt) {
  const carrier = ballCarrier(match);
  for (const team of match.teams) {
    const opponents = match.teams[1 - team.index].players;
    const hasPossession = carrier && carrier.teamIndex === team.index;
    shiftShapeTowardBall(team, match.ball, team.sign, hasPossession);
    if (hasPossession) {
      makeSupportRuns(team, match.ball, team.sign);
    } else if (carrier) {
      assignPressing(team, match.ball, carrier, team.mentality);
    } else {
      const chaser = nearestToBall(team, match.ball);
      if (chaser) {
        chaser.targetX = match.ball.x + match.ball.vx * 0.25;
        chaser.targetY = match.ball.y + match.ball.vy * 0.25;
        chaser.aiState = 'chase-loose-ball';
        chaser.sprinting = chaser.stamina > 15;
      }
    }
    updateKeeperBrain(match, team, opponents);
    const humanControlled = team.index === match.humanTeamIndex ? playerById(match, match.controlledPlayerId) : null;
    if (humanControlled) {
      for (const player of team.players) {
        if (player !== humanControlled && !player.isGoalkeeper) player.isHumanControlled = false;
      }
    }
    if (carrier && carrier.teamIndex === team.index && carrier.id !== match.controlledPlayerId) {
      const dribble = dribbleTarget(carrier, opponents, team.sign, match.rng);
      carrier.targetX = dribble.x;
      carrier.targetY = dribble.y;
      const nearestOpponent = Math.min(...opponents.filter((o) => !o.sentOff).map((o) => distanceBetween(o, carrier)));
      carrier.sprinting = carrier.stamina > 25 && nearestOpponent > 3.5;
    }
    if (match.pendingPass) {
      const receiver = playerById(match, match.pendingPass.receiverId);
      if (receiver && receiver.teamIndex === team.index) {
        receiver.targetX = match.ball.x + match.ball.vx * 0.3;
        receiver.targetY = match.ball.y + match.ball.vy * 0.3;
        receiver.aiState = 'meet-the-pass';
        receiver.sprinting = receiver.stamina > 20;
      }
    }
  }
}

function updateKeeperBrain(match, team, opponents) {
  const keeper = team.players.find((p) => p.isGoalkeeper);
  if (!keeper || keeper.sentOff) return;
  if (keeper.hasBall) {
    keeper.targetX = keeper.x;
    keeper.targetY = keeper.y;
    return;
  }
  const defendSign = -team.sign;
  const home = keeperHomePosition(keeper, match.ball, defendSign);
  const nearestDefender = Math.min(...team.players.filter((p) => !p.isGoalkeeper && !p.sentOff).map((p) => distanceBetween(p, match.ball)));
  if (keeperShouldRush(keeper, match.ball, defendSign, nearestDefender)) {
    keeper.targetX = match.ball.x;
    keeper.targetY = match.ball.y;
    keeper.aiState = 'rush-one-on-one';
    keeper.sprinting = true;
  } else {
    keeper.targetX = home.x;
    keeper.targetY = home.y;
    keeper.aiState = 'bisector';
    keeper.sprinting = false;
  }
  keeper.facing = angleTo(keeper, match.ball);
}

function updateCarrierActions(match, dt, input) {
  const carrier = ballCarrier(match);
  if (!carrier) return;
  const team = match.teams[carrier.teamIndex];
  const opponents = match.teams[1 - carrier.teamIndex].players;
  if (carrier.isGoalkeeper) {
    match.carrierDecisionTimer -= dt;
    if (match.carrierDecisionTimer <= 0) distributeFromKeeper(match, carrier, team);
    return;
  }
  if (carrier.teamIndex === match.humanTeamIndex && input) {
    handleHumanCarrierActions(match, carrier, team, input, dt);
    return;
  }
  match.carrierDecisionTimer -= dt;
  if (match.carrierDecisionTimer > 0) return;
  if (match.kickoffRoutine) {
    match.kickoffRoutine = false;
    const deepMidfielder = team.players
      .filter((p) => ['DM', 'CM'].includes(p.slotRole) && !p.sentOff)
      .sort((a, b) => Math.abs(a.x - carrier.x) - Math.abs(b.x - carrier.x))[0];
    if (deepMidfielder) {
      executePass(match, carrier, deepMidfielder, false);
      return;
    }
  }
  const difficulty = DIFFICULTIES[match.difficulty];
  match.carrierDecisionTimer = match.rng.nextRange(0.3, 0.75) / difficulty.aiReaction;
  const decision = carrierDecision(carrier, {
    ball: match.ball,
    teamSign: team.sign,
    teammates: team.players,
    opponents,
    difficulty: match.difficulty,
    mentalityKey: team.mentality,
  }, match.rng);
  if (!match.decisionCounts) match.decisionCounts = [{}, {}];
  const bucket = match.decisionCounts[carrier.teamIndex];
  bucket[decision.action] = (bucket[decision.action] || 0) + 1;
  bucket.carrierProgSum = (bucket.carrierProgSum || 0) + match.ball.x * team.sign;
  bucket.decisions = (bucket.decisions || 0) + 1;
  if (decision.action === 'dribble') {
    match.carrierDecisionTimer = match.rng.nextRange(0.8, 1.5);
  }
  if (decision.action === 'shoot') {
    shootAtGoal(match, carrier, team, null, null);
  } else if (decision.action === 'pass' && decision.target) {
    executePass(match, carrier, decision.target, false);
  } else if (decision.action === 'through-ball' && decision.target) {
    executePass(match, carrier, decision.target, true);
  }
}

function handleHumanCarrierActions(match, carrier, team, input, dt) {
  if (input.shootHeld) {
    match.chargingShot = true;
    match.shotCharge = clamp(match.shotCharge + dt * 1.5, 0, 1);
  }
  if (input.shootReleased && match.chargingShot) {
    const power = 13 + match.shotCharge * 15;
    const lift = match.shotCharge * match.shotCharge * 7;
    const aim = { x: input.aimX, y: input.aimY };
    shootAtGoal(match, carrier, team, aim, { power, lift, curl: input.curl || 0 });
    match.chargingShot = false;
    match.shotCharge = 0;
    return;
  }
  if (input.passPressed) {
    const target = pickHumanPassTarget(match, carrier, team, input);
    if (target) executePass(match, carrier, target, false);
  } else if (input.throughPressed) {
    const target = pickHumanPassTarget(match, carrier, team, input);
    if (target) executePass(match, carrier, target, true);
  }
}

function pickHumanPassTarget(match, carrier, team, input) {
  const aimAngle = Math.atan2(input.aimY - carrier.y, input.aimX - carrier.x);
  const moveAngle = (Math.abs(input.moveX) + Math.abs(input.moveY)) > 0.1
    ? Math.atan2(input.moveY, input.moveX)
    : aimAngle;
  let best = null;
  let bestScore = Infinity;
  for (const mate of team.players) {
    if (mate === carrier || mate.sentOff || mate.substituted) continue;
    const angle = angleTo(carrier, mate);
    let diff = Math.abs(angle - moveAngle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const dist = distanceBetween(carrier, mate);
    const score = diff * 10 + dist * 0.06;
    if (score < bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function executePass(match, carrier, receiver, throughBall) {
  const team = match.teams[carrier.teamIndex];
  const defendingTeam = match.teams[1 - carrier.teamIndex];
  const offside = isOffsidePosition(receiver, match.ball, defendingTeam, team.sign);
  const leadTime = throughBall ? 0.85 : 0.3;
  const target = {
    x: receiver.x + receiver.vx * leadTime + (throughBall ? team.sign * 4.5 : 0),
    y: receiver.y + receiver.vy * leadTime,
  };
  const dist = distanceBetween(carrier, target);
  const pace = throughBall ? 16.5 : clamp(11 + dist * 0.26, 12, 19);
  const skill = carrier.ratings.passing / 100;
  target.x += match.rng.gaussian(0, (1.15 - skill) * 1.6);
  target.y += match.rng.gaussian(0, (1.15 - skill) * 1.6);
  match.ball.lastTouchTeam = carrier.teamIndex;
  match.ball.lastTouchPlayerId = carrier.id;
  passBallToward(match.ball, target, pace, throughBall ? 0.5 : 0);
  carrier.hasBall = false;
  carrier.kickCooldown = 0.25;
  team.stats.passes++;
  match.pendingPass = { receiverId: receiver.id, passerId: carrier.id, offside, throughBall };
  match.lastPasserId = carrier.id;
  pushEvent(match, { type: throughBall ? 'through-ball' : 'pass', teamIndex: carrier.teamIndex, playerId: carrier.id });
}

function shootAtGoal(match, shooter, team, aimPoint, humanShot) {
  const goalX = team.sign * HALF_LENGTH;
  const keeper = match.teams[1 - team.index].players.find((p) => p.isGoalkeeper);
  let targetY;
  if (aimPoint) {
    targetY = clamp(aimPoint.y, -PITCH.goalWidth / 2 - 2, PITCH.goalWidth / 2 + 2);
  } else {
    const farSide = keeper && keeper.y > 0 ? -1 : 1;
    targetY = farSide * match.rng.nextRange(2.0, 3.3);
  }
  const target = { x: goalX, y: targetY };
  const skill = shooter.ratings.shooting / 100;
  const difficulty = DIFFICULTIES[match.difficulty];
  const accuracy = shooter.teamIndex === match.humanTeamIndex ? 0.95 : difficulty.aiAccuracy;
  const errorScale = (1.25 - skill * accuracy) * 2.4;
  const angle = angleTo(match.ball, target) + match.rng.gaussian(0, errorScale * 0.0065);
  const dist = distanceBetween(match.ball, target);
  const power = humanShot ? humanShot.power : clamp(17 + dist * 0.32, 18, 29);
  const lift = humanShot ? humanShot.lift : clamp((dist - 12) * 0.16, 0.4, 4.6);
  const curl = humanShot ? humanShot.curl : match.rng.nextRange(-0.5, 0.5);
  const bigChance = dist < 13 && Math.abs(shooter.y) < 9;
  const xg = expectedGoalsValue(shooter, team.sign, bigChance);
  team.stats.shots++;
  team.stats.xg += xg;
  match.ball.lastTouchTeam = shooter.teamIndex;
  match.ball.lastTouchPlayerId = shooter.id;
  strikeBall(match.ball, angle, power, lift, curl);
  shooter.hasBall = false;
  shooter.kickCooldown = 0.4;
  match.pendingPass = null;
  match.lastShot = { shooterId: shooter.id, teamIndex: team.index, xg, onTargetLikely: Math.abs(targetY) <= PITCH.goalWidth / 2 };
  pushEvent(match, { type: 'shot', teamIndex: team.index, playerId: shooter.id, xg });
  match.crowdExcitement = clamp(match.crowdExcitement + 0.35, 0, 1);
}

function distributeFromKeeper(match, keeper, team) {
  const choice = keeperDistributionTarget(keeper, team.players, match.rng);
  if (!choice) return;
  const receiver = choice.player;
  const target = { x: receiver.x, y: receiver.y };
  const pace = choice.kind === 'throw' ? 11 : choice.kind === 'short-kick' ? 13 : 19;
  const lift = choice.kind === 'throw' ? 1.2 : choice.kind === 'short-kick' ? 1.8 : 5;
  match.ball.lastTouchTeam = keeper.teamIndex;
  match.ball.lastTouchPlayerId = keeper.id;
  passBallToward(match.ball, target, pace, lift);
  keeper.hasBall = false;
  keeper.kickCooldown = 0.8;
  match.pendingPass = { receiverId: receiver.id, passerId: keeper.id, offside: false, throughBall: false };
  match.lastPasserId = keeper.id;
  pushEvent(match, { type: 'keeper-distribution', teamIndex: team.index, playerId: keeper.id, kind: choice.kind });
}

function attemptTackles(match, dt, input) {
  const carrier = ballCarrier(match);
  if (!carrier || carrier.isGoalkeeper) return;
  const defendingTeam = match.teams[1 - carrier.teamIndex];
  for (const defender of defendingTeam.players) {
    if (defender.isGoalkeeper || defender.sentOff || defender.tackleCooldown > 0) continue;
    const dist = distanceBetween(defender, carrier);
    const tackleRange = defender.aiState === 'press' ? 1.65 : 1.2;
    if (dist > tackleRange) continue;
    const humanTackle = defender.teamIndex === match.humanTeamIndex && input && input.tacklePressed && defender.id === match.controlledPlayerId;
    const aiAttempt = defender.teamIndex !== match.humanTeamIndex && (defender.aiState === 'press' || defender.aiState === 'contain');
    if (!humanTackle && !aiAttempt) continue;
    defender.tackleCooldown = 1.1;
    const tackleSkill = defender.ratings.defending / 100;
    const carrierSkill = (carrier.ratings.pace + carrier.ratings.passing) / 200;
    const successChance = clamp(0.38 + (tackleSkill - carrierSkill) * 0.55, 0.12, 0.78);
    const foulChance = humanTackle ? 0.16 : 0.2;
    if (match.rng.chance(successChance)) {
      defendingTeam.stats.tackles++;
      carrier.stunTimer = 0.35;
      givePossession(match, defender);
      pushEvent(match, { type: 'tackle', teamIndex: defender.teamIndex, playerId: defender.id });
      return;
    }
    if (match.rng.chance(foulChance)) {
      commitFoul(match, defender, carrier);
      return;
    }
    defender.stunTimer = 0.5;
  }
}

function commitFoul(match, defender, victim) {
  const defendingTeam = match.teams[defender.teamIndex];
  const attackingTeam = match.teams[victim.teamIndex];
  defendingTeam.stats.fouls++;
  const spot = { x: victim.x, y: victim.y };
  const inBox = insidePenaltyBox(spot, attackingTeam.sign);
  const reckless = match.rng.chance(0.3);
  if (reckless) {
    defender.yellowCards++;
    if (defender.yellowCards >= 2) {
      defender.sentOff = true;
      pushEvent(match, { type: 'red-card', teamIndex: defender.teamIndex, playerId: defender.id });
    } else {
      pushEvent(match, { type: 'yellow-card', teamIndex: defender.teamIndex, playerId: defender.id });
    }
  }
  pushEvent(match, { type: 'foul', teamIndex: defender.teamIndex, playerId: defender.id, victimId: victim.id });
  match.crowdExcitement = clamp(match.crowdExcitement + 0.2, 0, 1);
  if (inBox) {
    startSetpiece(match, penaltySetup(attackingTeam, attackingTeam.sign), 1.6);
  } else {
    startSetpiece(match, freeKickSetup(match.ball, attackingTeam, defendingTeam, attackingTeam.sign, spot), 1.5);
  }
}

function handlePostCollision(match, previousBallX) {
  const hit = checkPostCollision(match.ball, previousBallX);
  if (!hit) return;
  deflectOffPost(match.ball, hit.sideSign);
  pushEvent(match, { type: hit.kind === 'bar' ? 'bar' : 'post', teamIndex: match.ball.lastTouchTeam });
  match.crowdExcitement = 1;
  if (match.lastShot) match.teams[match.lastShot.teamIndex].stats.onTarget++;
}

function handleKeeperSave(match) {
  if (!match.lastShot || match.lastShot.saveAttempted) return;
  const defendingTeam = match.teams[1 - match.lastShot.teamIndex];
  const keeper = defendingTeam.players.find((p) => p.isGoalkeeper);
  if (!keeper || keeper.sentOff) return;
  const result = attemptSave(keeper, match.ball, -defendingTeam.sign, match.rng);
  if (!result) return;
  match.lastShot.saveAttempted = true;
  if (result.saved) {
    defendingTeam.stats.saves++;
    match.teams[match.lastShot.teamIndex].stats.onTarget++;
    if (result.caught) {
      givePossession(match, keeper);
      match.carrierDecisionTimer = 1.1;
      pushEvent(match, { type: 'save-caught', teamIndex: defendingTeam.index, playerId: keeper.id });
    } else {
      const parryAngle = angleTo(match.ball, { x: keeper.x, y: keeper.y }) + match.rng.nextRange(-0.7, 0.7);
      strikeBall(match.ball, parryAngle + Math.PI, match.rng.nextRange(7, 12), match.rng.nextRange(1, 3), 0);
      match.ball.lastTouchTeam = defendingTeam.index;
      match.ball.lastTouchPlayerId = keeper.id;
      pushEvent(match, { type: 'save-parried', teamIndex: defendingTeam.index, playerId: keeper.id });
    }
    match.lastShot = null;
    match.crowdExcitement = 1;
  }
}

function handleBallReception(match) {
  if (match.ball.ownerId) return;
  const speed = ballSpeed(match.ball);
  let closest = null;
  let closestDist = Infinity;
  for (const player of allPlayers(match)) {
    if (player.sentOff || player.substituted || player.kickCooldown > 0) continue;
    const dist = distanceBetween(player, match.ball);
    const controlRadius = player.isGoalkeeper ? 1.6 : 1.3;
    if (dist < controlRadius && match.ball.z < 1.7 && dist < closestDist) {
      closest = player;
      closestDist = dist;
    }
  }
  if (!closest) return;
  const isShotBlock = match.lastShot && closest.teamIndex !== match.lastShot.teamIndex;
  const isLooseRocket = speed > 17 && (!match.pendingPass || match.pendingPass.receiverId !== closest.id);
  if ((isShotBlock || isLooseRocket) && !closest.isGoalkeeper) {
    const deflectAngle = match.rng.nextRange(0, Math.PI * 2);
    strikeBall(match.ball, deflectAngle, speed * 0.3, 1.1, 0);
    match.ball.lastTouchTeam = closest.teamIndex;
    match.ball.lastTouchPlayerId = closest.id;
    match.pendingPass = null;
    if (isShotBlock) match.lastShot = null;
    pushEvent(match, { type: 'block', teamIndex: closest.teamIndex, playerId: closest.id });
    return;
  }
  if (match.pendingPass && closest.id !== match.pendingPass.receiverId) {
    const receiver = playerById(match, match.pendingPass.receiverId);
    if (receiver && !receiver.sentOff && distanceBetween(receiver, match.ball) < closestDist + 0.45 && distanceBetween(receiver, match.ball) < 2.0) {
      closest = receiver;
      closestDist = distanceBetween(receiver, match.ball);
    }
  }
  if (match.pendingPass && match.pendingPass.offside && closest.id === match.pendingPass.receiverId) {
    const defendingTeam = match.teams[1 - closest.teamIndex];
    pushEvent(match, { type: 'offside', teamIndex: closest.teamIndex, playerId: closest.id });
    const spot = { x: closest.x, y: closest.y };
    startSetpiece(match, freeKickSetup(match.ball, defendingTeam, match.teams[closest.teamIndex], defendingTeam.sign, spot), 1.3);
    return;
  }
  const quality = firstTouchQuality(closest, speed);
  if (speed > 15 && !closest.isGoalkeeper && match.rng.chance(1 - quality)) {
    const deflectAngle = match.rng.nextRange(0, Math.PI * 2);
    strikeBall(match.ball, deflectAngle, speed * 0.35, 0.8, 0);
    match.ball.lastTouchTeam = closest.teamIndex;
    match.ball.lastTouchPlayerId = closest.id;
    match.pendingPass = null;
    return;
  }
  if (match.pendingPass && match.pendingPass.receiverId === closest.id) {
    match.teams[closest.teamIndex].stats.passesCompleted++;
  }
  givePossession(match, closest);
  match.pendingPass = null;
}

function handleOutOfPlay(match) {
  const outcome = ballOutOfPlay(match.ball);
  if (!outcome) return;
  if (outcome === 'goal') {
    const sideSign = Math.sign(match.ball.x);
    const scoringTeam = match.teams.find((t) => t.sign === sideSign);
    registerGoal(match, scoringTeam, sideSign);
    return;
  }
  const lastTouchTeam = match.ball.lastTouchTeam ?? 0;
  if (outcome === 'throw-in') {
    const throwTeam = match.teams[1 - lastTouchTeam];
    startSetpiece(match, throwInSetup(match.ball, throwTeam, match.teams[lastTouchTeam]), 1.1);
    return;
  }
  if (outcome === 'behind-goal') {
    const sideSign = Math.sign(match.ball.x);
    const defendingTeam = match.teams.find((t) => t.sign !== sideSign);
    const attackingTeam = match.teams[1 - defendingTeam.index];
    if (match.ball.z >= PITCH.barHeight && match.lastShot) {
      match.teams[match.lastShot.teamIndex].stats.onTarget += 0;
    }
    if (lastTouchTeam === defendingTeam.index) {
      attackingTeam.stats.corners++;
      startSetpiece(match, cornerSetup(match.ball, attackingTeam, attackingTeam.sign), 1.5);
    } else {
      startSetpiece(match, goalKickSetup(defendingTeam, -defendingTeam.sign), 1.3);
    }
    match.lastShot = null;
  }
}

function registerGoal(match, scoringTeam, sideSign) {
  scoringTeam.score++;
  scoringTeam.stats.onTarget++;
  settleBallInNet(match.ball, sideSign);
  const scorer = playerById(match, match.ball.lastTouchPlayerId);
  if (scorer) {
    scorer.goals++;
    scorer.celebrateTimer = 2.6;
    if (match.lastPasserId && match.lastPasserId !== scorer.id) {
      const assister = playerById(match, match.lastPasserId);
      if (assister && assister.teamIndex === scoringTeam.index) assister.assists++;
    }
  }
  for (const player of scoringTeam.players) {
    if (!player.isGoalkeeper && !player.sentOff) {
      player.celebrateTimer = 2.2;
      player.targetX = match.ball.x - sideSign * match.rng.nextRange(3, 10);
      player.targetY = match.ball.y + match.rng.nextRange(-6, 6);
    }
  }
  match.concededTeamIndex = 1 - scoringTeam.index;
  match.phase = 'goal-celebration';
  match.phaseTimer = 3.2;
  match.slowMotion = 0.35;
  match.crowdExcitement = 1;
  match.lastShot = null;
  pushEvent(match, {
    type: 'goal',
    teamIndex: scoringTeam.index,
    playerId: scorer ? scorer.id : null,
    scorerName: scorer ? scorer.name : '',
    scoreLine: `${match.teams[0].score}-${match.teams[1].score}`,
  });
}

function startSetpiece(match, setup, waitSeconds) {
  match.setpiece = setup;
  match.phase = 'setpiece';
  match.phaseTimer = waitSeconds;
  match.ball.ownerId = null;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.z = 0;
  match.ball.x = setup.spot.x;
  match.ball.y = setup.spot.y;
  match.ball.dead = false;
  match.pendingPass = null;
  for (const player of allPlayers(match)) player.hasBall = false;
  if (setup.taker) {
    setup.taker.x = setup.spot.x - (setup.kind === 'penalty' ? match.teams[setup.teamIndex].sign * 1.2 : 0.4);
    setup.taker.y = setup.spot.y + 0.3;
    setup.taker.targetX = setup.taker.x;
    setup.taker.targetY = setup.taker.y;
    setup.taker.facing = angleTo(setup.taker, setup.spot);
  }
  if (setup.wall) {
    for (const slot of setup.wall) {
      slot.player.x = slot.x;
      slot.player.y = slot.y;
      slot.player.targetX = slot.x;
      slot.player.targetY = slot.y;
      slot.player.facing = angleTo(slot.player, setup.spot);
    }
  }
  if (setup.kind === 'corner') {
    const team = match.teams[setup.teamIndex];
    const attackSign = team.sign;
    for (const player of team.players) {
      if (player.isGoalkeeper || player.sentOff || player === setup.taker) continue;
      if (['ST', 'CB', 'AM'].includes(player.slotRole)) {
        player.targetX = attackSign * (HALF_LENGTH - match.rng.nextRange(5, 12));
        player.targetY = match.rng.nextRange(-8, 8);
      }
    }
  }
  pushEvent(match, { type: 'setpiece', kind: setup.kind, teamIndex: setup.teamIndex });
}

function stepSetpiece(match, dt, input) {
  match.clock += dt * (90 / (match.realMinutes * 60)) * 0.35;
  for (const player of allPlayers(match)) stepPlayer(player, dt);
  separatePlayers(allPlayers(match));
  match.phaseTimer -= dt;
  const setup = match.setpiece;
  if (!setup) {
    match.phase = 'play';
    return;
  }
  const humanSetpiece = setup.teamIndex === match.humanTeamIndex && input;
  if (humanSetpiece && match.phaseTimer < 0.4) {
    if (setup.kind === 'free-kick' && setup.inShootingRange) {
      if (input.shootHeld) {
        match.chargingShot = true;
        match.shotCharge = clamp(match.shotCharge + dt * 1.4, 0, 1);
      }
      if (input.shootReleased && match.chargingShot) {
        const team = match.teams[setup.teamIndex];
        shootAtGoal(match, setup.taker, team, { x: input.aimX, y: input.aimY }, { power: 15 + match.shotCharge * 13, lift: 2.5 + match.shotCharge * 3.5, curl: input.curl || 0 });
        match.chargingShot = false;
        match.shotCharge = 0;
        match.phase = 'play';
        match.setpiece = null;
      }
      return;
    }
    if (input.passPressed || input.shootReleased) {
      executeSetpiece(match, setup);
      return;
    }
    if (match.phaseTimer < -4) executeSetpiece(match, setup);
    return;
  }
  if (match.phaseTimer <= 0) executeSetpiece(match, setup);
}

function executeSetpiece(match, setup) {
  const team = match.teams[setup.teamIndex];
  match.ball.dead = false;
  if (setup.kind === 'throw-in') {
    takeThrowIn(match.ball, setup, team, match.rng);
  } else if (setup.kind === 'corner') {
    takeCorner(match.ball, setup, team, team.sign, match.rng);
  } else if (setup.kind === 'goal-kick') {
    const keeper = setup.taker;
    givePossession(match, keeper);
    match.carrierDecisionTimer = 0.6;
    match.phase = 'play';
    match.setpiece = null;
    return;
  } else if (setup.kind === 'free-kick') {
    const outcome = takeFreeKick(match.ball, setup, team, team.sign, match.rng);
    if (outcome === 'shot') {
      team.stats.shots++;
      const xg = expectedGoalsValue(setup.spot, team.sign, false);
      team.stats.xg += xg;
      match.lastShot = { shooterId: setup.taker.id, teamIndex: team.index, xg, onTargetLikely: true };
    }
  } else if (setup.kind === 'penalty') {
    const keeper = match.teams[1 - team.index].players.find((p) => p.isGoalkeeper);
    takePenalty(match.ball, setup, keeper, team.sign, match.rng);
    team.stats.shots++;
    team.stats.xg += 0.76;
    match.lastShot = { shooterId: setup.taker.id, teamIndex: team.index, xg: 0.76, onTargetLikely: true };
    match.pendingPenaltySave = true;
  }
  setup.taker.kickCooldown = 0.5;
  match.phase = 'play';
  match.setpiece = null;
  pushEvent(match, { type: 'setpiece-taken', kind: setup.kind, teamIndex: setup.teamIndex });
}

function finishHalf(match) {
  if (match.half === 1) {
    match.phase = 'halftime';
    match.phaseTimer = 2.6;
    pushEvent(match, { type: 'halftime', scoreLine: `${match.teams[0].score}-${match.teams[1].score}` });
    return;
  }
  if (match.extraTime && match.half === 3) {
    match.half = 4;
    match.clock = 105;
    for (const team of match.teams) team.sign = -team.sign;
    resetForKickoff(match, 0);
    pushEvent(match, { type: 'extra-time-second-half' });
    return;
  }
  if (match.cupMatch && match.teams[0].score === match.teams[1].score) {
    if (!match.extraTime) {
      match.extraTime = true;
      match.half = 3;
      match.clock = 90;
      match.stoppage = 0;
      for (const team of match.teams) team.sign = -team.sign;
      resetForKickoff(match, 0);
      pushEvent(match, { type: 'extra-time' });
      return;
    }
    startPenaltyShootout(match);
    return;
  }
  finishMatch(match);
}

function finishMatch(match) {
  match.phase = 'fulltime';
  match.winnerIndex = match.teams[0].score > match.teams[1].score ? 0 : match.teams[1].score > match.teams[0].score ? 1 : null;
  pushEvent(match, { type: 'fulltime', scoreLine: `${match.teams[0].score}-${match.teams[1].score}`, winnerIndex: match.winnerIndex });
}

function startPenaltyShootout(match) {
  match.phase = 'penalties';
  match.penaltyShootout = { kicks: [[], []], turn: 0, kickIndex: 0, timer: 1.2, suddenDeath: false };
  pushEvent(match, { type: 'penalty-shootout' });
  placeForShootoutKick(match);
}

function placeForShootoutKick(match) {
  const shootout = match.penaltyShootout;
  const teamIndex = shootout.turn % 2;
  const team = match.teams[teamIndex];
  const setup = penaltySetup(team, team.sign);
  match.ball = createBall();
  match.ball.x = setup.spot.x;
  match.ball.y = setup.spot.y;
  const keeper = match.teams[1 - teamIndex].players.find((p) => p.isGoalkeeper);
  keeper.x = -team.sign * (HALF_LENGTH - 0.5);
  keeper.y = 0;
  keeper.targetX = keeper.x;
  keeper.targetY = keeper.y;
  setup.taker.x = setup.spot.x - team.sign * 2;
  setup.taker.y = 0.5;
  setup.taker.targetX = setup.taker.x;
  setup.taker.targetY = setup.taker.y;
  shootout.currentSetup = setup;
  shootout.timer = 1.1;
  shootout.kickTaken = false;
}

function stepPenaltyShootout(match, dt) {
  const shootout = match.penaltyShootout;
  for (const player of allPlayers(match)) stepPlayer(player, dt);
  shootout.timer -= dt;
  if (!shootout.kickTaken && shootout.timer <= 0) {
    const setup = shootout.currentSetup;
    const team = match.teams[setup.teamIndex];
    const keeper = match.teams[1 - setup.teamIndex].players.find((p) => p.isGoalkeeper);
    takePenalty(match.ball, setup, keeper, team.sign, match.rng);
    shootout.kickTaken = true;
    shootout.timer = 1.3;
    return;
  }
  if (shootout.kickTaken) {
    const previousX = match.ball.x;
    stepBall(match.ball, dt);
    handlePostCollision(match, previousX);
    const setup = shootout.currentSetup;
    const keeper = match.teams[1 - setup.teamIndex].players.find((p) => p.isGoalkeeper);
    const saveResult = attemptSave(keeper, match.ball, -match.teams[setup.teamIndex].sign, match.rng);
    let scored = null;
    if (saveResult && saveResult.saved) scored = false;
    const crossed = Math.abs(match.ball.x) > HALF_LENGTH;
    if (crossed && Math.abs(match.ball.y) <= PITCH.goalWidth / 2 && match.ball.z < PITCH.barHeight) scored = true;
    if (crossed && scored === null) scored = false;
    if (scored !== null || shootout.timer <= 0) {
      if (scored === null) scored = false;
      shootout.kicks[setup.teamIndex].push(scored);
      pushEvent(match, { type: 'shootout-kick', teamIndex: setup.teamIndex, scored });
      shootout.turn++;
      const decided = shootoutDecided(shootout);
      if (decided !== null) {
        match.winnerIndex = decided;
        match.phase = 'fulltime';
        pushEvent(match, { type: 'shootout-won', winnerIndex: decided });
        return;
      }
      placeForShootoutKick(match);
    }
  }
}

function shootoutDecided(shootout) {
  const [a, b] = shootout.kicks;
  const scoreA = a.filter(Boolean).length;
  const scoreB = b.filter(Boolean).length;
  const remainingA = Math.max(0, 5 - a.length);
  const remainingB = Math.max(0, 5 - b.length);
  if (a.length >= 5 && b.length >= 5) {
    if (a.length === b.length && scoreA !== scoreB) return scoreA > scoreB ? 0 : 1;
    return null;
  }
  if (scoreA > scoreB + remainingB) return 0;
  if (scoreB > scoreA + remainingA) return 1;
  return null;
}

function updateMomentum(match, dt) {
  const carrier = ballCarrier(match);
  let pressure = 0;
  if (carrier) {
    const territory = (match.ball.x * match.teams[carrier.teamIndex].sign) / HALF_LENGTH;
    pressure = (carrier.teamIndex === 0 ? 1 : -1) * (0.35 + Math.max(0, territory) * 0.65);
  }
  match.momentum += (pressure - match.momentum) * Math.min(1, dt * 0.55);
  match.momentumHistory.push(match.momentum);
  if (match.momentumHistory.length > 900) match.momentumHistory.shift();
}

export function possessionShare(match) {
  const total = match.possessionTicks[0] + match.possessionTicks[1];
  if (total === 0) return [50, 50];
  const share0 = Math.round((match.possessionTicks[0] / total) * 100);
  return [share0, 100 - share0];
}

export function makeSubstitution(match, teamIndex, outgoingId) {
  const team = match.teams[teamIndex];
  if (team.subsUsed >= 5) return null;
  const outgoing = team.players.find((p) => p.id === outgoingId);
  if (!outgoing || outgoing.isGoalkeeper || outgoing.sentOff || outgoing.substituted) return null;
  const incomingSpec = team.bench.find((spec) => spec.position !== 'GK');
  if (!incomingSpec) return null;
  team.bench = team.bench.filter((spec) => spec !== incomingSpec);
  const incoming = createPlayer(incomingSpec, teamIndex, outgoing.slotRole, { x: outgoing.homeX, y: outgoing.homeY });
  incoming.x = outgoing.x;
  incoming.y = outgoing.y;
  incoming.homeX = outgoing.homeX;
  incoming.homeY = outgoing.homeY;
  const slotIndex = team.players.indexOf(outgoing);
  outgoing.substituted = true;
  team.players[slotIndex] = incoming;
  team.subsUsed++;
  if (outgoing.hasBall) givePossession(match, incoming);
  if (match.controlledPlayerId === outgoingId) match.controlledPlayerId = incoming.id;
  pushEvent(match, { type: 'substitution', teamIndex, playerId: incoming.id, outgoingId });
  return incoming;
}

export function autoSubstituteTiredPlayers(match) {
  for (const team of match.teams) {
    if (team.index === match.humanTeamIndex) continue;
    const tired = team.players.filter((p) => !p.isGoalkeeper && !p.sentOff && p.stamina < 22);
    for (const player of tired) makeSubstitution(match, team.index, player.id);
  }
}
