// Kestrel Derby — the match itself: kickoff, open play, goals and
// celebrations, throw-ins, corners, goal kicks, fouls and free kicks,
// half-time with sides swapped, and the full-time whistle. DOM-free,
// so the same code plays in the browser and in the headless test.

import { CLUBS, DIFFICULTIES, PITCH, TUNING } from './config.js';
import { createPlayer, placeAtKickoff, movePlayerToward, nearestPlayer } from './players.js';
import { createBall, strikeBall, stepFreeBall, glueBallToOwner, canTrap, ballSpeed, goalMouthAt } from './ball.js';
import { planTeamShape, decideCarrierAction, choosePassTarget, keeperDistribution, attackGoalX } from './ai.js';
import { makeRng, clamp, dist } from './rng.js';

export function createMatch(options) {
  const rng = makeRng(options.seed ?? 7);
  const state = {
    rng,
    difficulty: DIFFICULTIES[options.difficulty ?? 'pro'],
    difficultyKey: options.difficulty ?? 'pro',
    matchSeconds: options.matchSeconds ?? 240,
    aiControlsBoth: options.aiControlsBoth ?? false,
    humanClub: 0,
    teams: [0, 1].map((club) => Array.from({ length: 7 }, (_, slot) => createPlayer(club, slot, rng))),
    ball: createBall(),
    dir: [1, -1], // club 0 attacks right in the first half
    phase: 'kickoff',
    phaseTime: 0,
    clock: 0, // game minutes played, 0..90
    half: 1,
    score: [0, 0],
    stats: [0, 1].map(() => ({ shots: 0, onTarget: 0, passes: 0, fouls: 0, corners: 0, possession: 0 })),
    controlled: null,
    charge: 0,
    restart: null, // { kind, club, x, y, taker }
    banner: null, // { text, sub, ttl }
    events: [],
    crowdExcite: 0.25,
    confetti: [],
    lastScorer: null,
    kickoffClub: 0,
    aiThink: [0, 0],
    carrierPlan: [null, null],
    time: 0,
  };
  startKickoff(state, 0);
  return state;
}

function emit(state, type, data) {
  state.events.push({ type, ...(data ?? {}) });
}

function showBanner(state, text, sub, ttl) {
  state.banner = { text, sub: sub ?? '', ttl };
}

export function startKickoff(state, club) {
  state.kickoffClub = club;
  placeAtKickoff(state.teams[0], state.dir[0], club === 0);
  placeAtKickoff(state.teams[1], state.dir[1], club === 1);
  state.ball.x = (PITCH.left + PITCH.right) / 2;
  state.ball.y = (PITCH.top + PITCH.bottom) / 2;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.owner = state.teams[club].find((p) => p.role === 'ST');
  state.ball.lastTouch = club;
  state.phase = 'kickoff';
  state.phaseTime = 0;
  state.controlled = state.ball.owner.club === state.humanClub ? state.ball.owner : nearestPlayer(state.teams[state.humanClub], state.ball.x, state.ball.y, null).player;
  showBanner(state, state.half === 1 && state.clock === 0 ? 'KICKOFF' : 'KICKOFF', `${CLUBS[club].name} to restart`, 1.6);
}

function startRestart(state, kind, club, x, y) {
  const taker = kind === 'goalkick'
    ? state.teams[club].find((p) => p.role === 'GK')
    : nearestPlayer(state.teams[club].filter((p) => p.role !== 'GK'), x, y, null).player;
  state.restart = { kind, club, x, y, taker };
  state.ball.owner = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.z = 0;
  state.ball.x = x;
  state.ball.y = y;
  state.ball.lastTouch = club;
  state.phase = 'restart';
  state.phaseTime = 0;
  const labels = {
    throwin: `THROW-IN · ${CLUBS[club].short}`,
    corner: `CORNER · ${CLUBS[club].short}`,
    goalkick: `GOAL KICK · ${CLUBS[club].short}`,
    freekick: `FREE KICK · ${CLUBS[club].short}`,
  };
  if (kind === 'corner') state.stats[club].corners += 1;
  showBanner(state, labels[kind], '', 1.5);
  emit(state, 'whistle', { short: true });
}

function executeRestart(state) {
  const r = state.restart;
  const dir = state.dir[r.club];
  const taker = r.taker;
  taker.x = r.x;
  taker.y = r.y;
  taker.facing = dir > 0 ? 0 : Math.PI;
  if (r.kind === 'throwin') {
    const pass = choosePassTarget(state, taker, dir, false, state.rng, 0.04);
    if (pass) strikeBall(state.ball, taker, pass.tx, pass.ty, TUNING.passSpeed * 0.72, 60);
    emit(state, 'kick', { soft: true });
  } else if (r.kind === 'corner') {
    const goalX = attackGoalX(dir);
    const cy = (PITCH.top + PITCH.bottom) / 2;
    strikeBall(state.ball, taker, goalX - dir * 64, cy + state.rng.range(-40, 40), 470, 190);
    emit(state, 'kick', {});
  } else if (r.kind === 'goalkick') {
    const dist2 = keeperDistribution(state, taker, dir, state.rng);
    strikeBall(state.ball, taker, dist2.tx, dist2.ty, dist2.speed, dist2.lift);
    emit(state, 'kick', {});
  } else if (r.kind === 'freekick') {
    const toGoal = dist(r.x, r.y, attackGoalX(dir), (PITCH.top + PITCH.bottom) / 2);
    if (toGoal < 300) {
      shootAtGoal(state, taker, dir, 0.8, 150);
    } else {
      const pass = choosePassTarget(state, taker, dir, true, state.rng, 0.04);
      if (pass) strikeBall(state.ball, taker, pass.tx, pass.ty, TUNING.throughSpeed, 40);
      emit(state, 'kick', {});
    }
  }
  state.restart = null;
  state.phase = 'play';
  state.phaseTime = 0;
}

export function shootAtGoal(state, shooter, dir, power, lift, aimY) {
  const goalX = attackGoalX(dir);
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const keeper = state.teams[1 - shooter.club].find((p) => p.role === 'GK');
  const targetY = aimY ?? (keeper.y < cy ? cy + PITCH.goalMouth / 2 - 16 : cy - PITCH.goalMouth / 2 + 16);
  const spread = (1 - power) * 6 + power * power * 26; // full power risks the row behind
  const ty = targetY + state.rng.range(-spread, spread);
  const speed = TUNING.shotSpeedMin + (TUNING.shotSpeedMax - TUNING.shotSpeedMin) * power;
  strikeBall(state.ball, shooter, goalX, ty, speed, lift);
  state.stats[shooter.club].shots += 1;
  if (ty > cy - PITCH.goalMouth / 2 && ty < cy + PITCH.goalMouth / 2 && lift < 260) {
    state.stats[shooter.club].onTarget += 1;
  }
  emit(state, 'kick', { hard: true });
}

function passBall(state, carrier, dir, through, aim) {
  let pass;
  if (aim && aim.active) {
    // Human pass: the teammate nearest the aim direction gets it.
    const mates = state.teams[carrier.club].filter((p) => p !== carrier && p.role !== 'GK');
    let best = null;
    let bestScore = Infinity;
    const aimAngle = Math.atan2(aim.y - carrier.y, aim.x - carrier.x);
    for (const mate of mates) {
      const angle = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
      let diff = Math.abs(angle - aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const score = diff * 2 + dist(carrier.x, carrier.y, mate.x, mate.y) / 900;
      if (score < bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best) {
      const lead = through ? 70 : 12;
      pass = { mate: best, tx: best.x + dir * lead, ty: best.y };
    }
  } else {
    pass = choosePassTarget(state, carrier, dir, through, state.rng, 0.03);
  }
  if (!pass) return false;
  const d = dist(carrier.x, carrier.y, pass.tx, pass.ty);
  const speed = clamp(d * 1.9, 300, through ? TUNING.throughSpeed : TUNING.passSpeed);
  strikeBall(state.ball, carrier, pass.tx, pass.ty, speed, through ? 26 : 8);
  state.stats[carrier.club].passes += 1;
  emit(state, 'kick', { soft: true });
  return true;
}

// A tackle from the front wins the ball cleanly; from behind it is a
// foul more often than not, and the referee gives the free kick.
export function resolveTackle(state, tackler, carrier) {
  const dir = state.dir[carrier.club];
  const behind = Math.cos(carrier.facing) * dir < 0.2 && (carrier.x - tackler.x) * dir > 4;
  const d = dist(tackler.x, tackler.y, carrier.x, carrier.y);
  tackler.tackleCooldown = 1.1;
  if (d > TUNING.tackleRange + 8) return 'missed';
  const foulChance = behind ? 0.62 : 0.12;
  if (state.rng.chance(foulChance)) {
    state.stats[tackler.club].fouls += 1;
    emit(state, 'foul', {});
    emit(state, 'whistle', {});
    startRestart(state, 'freekick', carrier.club, carrier.x, carrier.y);
    return 'foul';
  }
  // Won: the ball squirts loose toward the tackler's feet.
  state.ball.owner = null;
  state.ball.vx = (tackler.x - carrier.x) * 4 + state.rng.range(-40, 40);
  state.ball.vy = (tackler.y - carrier.y) * 4 + state.rng.range(-40, 40);
  state.ball.lastTouch = tackler.club;
  carrier.kickCooldown = 0.4;
  emit(state, 'tackle', {});
  return 'won';
}

function onGoal(state, side) {
  const scoringClub = side < 0 ? (state.dir[0] < 0 ? 0 : 1) : state.dir[0] > 0 ? 0 : 1;
  state.score[scoringClub] += 1;
  state.lastScorer = state.ball.lastTouch === scoringClub
    ? nearestPlayer(state.teams[scoringClub], state.ball.x, state.ball.y, null).player
    : null;
  const scorer = state.lastScorer ?? state.teams[scoringClub].find((p) => p.role === 'ST');
  scorer.celebrate = 2.4;
  for (const p of state.teams[scoringClub]) if (p !== scorer) p.celebrate = 1.6;
  state.crowdExcite = 1;
  spawnConfetti(state, scoringClub);
  state.phase = 'goal';
  state.phaseTime = 0;
  showBanner(state, 'GOAL!', `${CLUBS[scoringClub].name} · ${state.score[0]}–${state.score[1]}`, 2.6);
  emit(state, 'goal', { club: scoringClub });
  emit(state, 'whistle', { short: true });
}

function spawnConfetti(state, club) {
  const colors = [CLUBS[club].shirt, CLUBS[club].trim, '#ffffff', '#ffd94d'];
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: state.rng.range(PITCH.left, PITCH.right),
      y: state.rng.range(PITCH.top - 30, PITCH.top + 60),
      vx: state.rng.range(-30, 30),
      vy: state.rng.range(30, 110),
      life: state.rng.range(1.6, 3),
      color: colors[i % colors.length],
      size: state.rng.range(3, 6),
      spin: state.rng.range(0, Math.PI * 2),
    });
  }
}

function onBallOut(state, event) {
  const ball = state.ball;
  const last = ball.lastTouch ?? 0;
  if (event === 'out-side') {
    const club = 1 - last;
    startRestart(state, 'throwin', club, clamp(ball.x, PITCH.left + 20, PITCH.right - 20), ball.y < (PITCH.top + PITCH.bottom) / 2 ? PITCH.top + 6 : PITCH.bottom - 6);
    return;
  }
  const side = event === 'out-left' ? -1 : 1;
  const defendingClub = state.dir[0] === side ? 1 : 0; // club whose goal that is... dir[club] attacks away from own goal
  const goalOwner = state.dir[0] > 0 ? (side < 0 ? 0 : 1) : side < 0 ? 1 : 0;
  void defendingClub;
  if (last === goalOwner) {
    // Defenders put it behind: corner to the attackers.
    const club = 1 - goalOwner;
    const cx = side < 0 ? PITCH.left + 8 : PITCH.right - 8;
    const cy = ball.y < (PITCH.top + PITCH.bottom) / 2 ? PITCH.top + 8 : PITCH.bottom - 8;
    startRestart(state, 'corner', club, cx, cy);
  } else {
    const mouth = goalMouthAt(side);
    startRestart(state, 'goalkick', goalOwner, mouth.x + (side < 0 ? 44 : -44), mouth.centreY);
  }
}

function switchControlled(state) {
  const team = state.teams[state.humanClub];
  const sorted = [...team].filter((p) => p.role !== 'GK').sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  const idx = sorted.indexOf(state.controlled);
  state.controlled = sorted[(idx + 1) % Math.min(3, sorted.length)] ?? sorted[0];
}

function stepPlay(state, dt, humanInput) {
  const ball = state.ball;
  state.clock += (dt / state.matchSeconds) * 90;
  if (ball.owner) state.stats[ball.owner.club].possession += dt;

  // --- decisions -----------------------------------------------------
  for (const club of [0, 1]) {
    const dir = state.dir[club];
    const isHuman = club === state.humanClub && !state.aiControlsBoth;
    const diff = isHuman ? DIFFICULTIES.pro : state.difficulty;
    state.aiThink[club] -= dt;
    if (ball.owner && ball.owner.club === club) {
      if (isHuman) {
        state.carrierPlan[club] = null;
      } else if (state.aiThink[club] <= 0) {
        state.aiThink[club] = diff.aiReact;
        state.carrierPlan[club] = decideCarrierAction(state, ball.owner, dir, diff, state.rng);
      }
    }
  }

  // --- carrier actions ----------------------------------------------
  if (ball.owner) {
    const carrier = ball.owner;
    const dir = state.dir[carrier.club];
    const isHuman = carrier.club === state.humanClub && !state.aiControlsBoth;
    if (isHuman && humanInput) {
      if (carrier.role === 'GK') {
        if (humanInput.passPressed || humanInput.shootReleased) {
          const d = keeperDistribution(state, carrier, dir, state.rng);
          strikeBall(ball, carrier, d.tx, d.ty, d.speed, d.lift);
          emit(state, 'kick', {});
        }
      } else if (humanInput.passPressed) {
        passBall(state, carrier, dir, false, humanInput.aim);
      } else if (humanInput.throughPressed) {
        passBall(state, carrier, dir, true, humanInput.aim);
      } else if (humanInput.shootHeld) {
        state.charge = clamp(state.charge + dt * 1.5, 0, 1);
      } else if (humanInput.shootReleased) {
        const power = 0.35 + state.charge * 0.65;
        const lift = 40 + state.charge * 190;
        const aimY = humanInput.aim && humanInput.aim.active ? clamp(humanInput.aim.y, PITCH.top, PITCH.bottom) : undefined;
        shootAtGoal(state, carrier, dir, power, lift, aimY);
        state.charge = 0;
      }
    } else if (!isHuman) {
      const plan = state.carrierPlan[carrier.club];
      if (carrier.role === 'GK') {
        if (state.aiThink[carrier.club] <= 0.05) {
          const d = keeperDistribution(state, carrier, dir, state.rng);
          strikeBall(ball, carrier, d.tx, d.ty, d.speed, d.lift);
          emit(state, 'kick', {});
        }
      } else if (plan) {
        if (plan.kind === 'shoot') {
          shootAtGoal(state, carrier, dir, plan.power, plan.lift, plan.ty);
          state.carrierPlan[carrier.club] = null;
        } else if (plan.kind === 'pass' || plan.kind === 'through') {
          const d = dist(carrier.x, carrier.y, plan.tx, plan.ty);
          strikeBall(ball, carrier, plan.tx, plan.ty, clamp(d * 1.9, 300, TUNING.throughSpeed), plan.kind === 'through' ? 26 : 8);
          state.stats[carrier.club].passes += 1;
          emit(state, 'kick', { soft: true });
          state.carrierPlan[carrier.club] = null;
        }
      }
    }
  }

  // --- movement ------------------------------------------------------
  for (const club of [0, 1]) {
    const dir = state.dir[club];
    const isHuman = club === state.humanClub && !state.aiControlsBoth;
    const diff = isHuman ? DIFFICULTIES.pro : state.difficulty;
    const shape = planTeamShape(state, club, dir);
    for (const p of state.teams[club]) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.celebrate = Math.max(0, p.celebrate - dt);
      if (ball.owner === p) {
        if (isHuman && humanInput && p.role !== 'GK') {
          const mx = humanInput.moveX;
          const my = humanInput.moveY;
          if (mx !== 0 || my !== 0) {
            movePlayerToward(p, p.x + mx * 120, p.y + my * 120, dt, humanInput.sprint, 1);
          } else {
            p.sprinting = false;
            p.stamina = clamp(p.stamina + TUNING.staminaRegen * dt, 0, 1);
          }
        } else if (!isHuman) {
          const plan = state.carrierPlan[club];
          if (plan && plan.kind === 'dribble') {
            movePlayerToward(p, plan.tx, plan.ty, dt, plan.sprint, diff.aiSpeed);
          } else {
            movePlayerToward(p, p.x + dir * 40, p.y, dt, false, diff.aiSpeed);
          }
        }
        continue;
      }
      if (isHuman && p === state.controlled && humanInput) {
        const mx = humanInput.moveX;
        const my = humanInput.moveY;
        if (mx !== 0 || my !== 0) movePlayerToward(p, p.x + mx * 120, p.y + my * 120, dt, humanInput.sprint, 1);
        else {
          p.sprinting = false;
          p.stamina = clamp(p.stamina + TUNING.staminaRegen * dt, 0, 1);
        }
        if (humanInput.tacklePressed && ball.owner && ball.owner.club !== club && p.tackleCooldown <= 0) {
          resolveTackle(state, p, ball.owner);
          if (state.phase !== 'play') return;
        }
        continue;
      }
      const target = shape.get(p);
      if (target) movePlayerToward(p, target.tx, target.ty, dt, target.sprint, diff.aiSpeed);
      // AI pressing tackle: the nearest defender steps in when close.
      if (!isHuman && ball.owner && ball.owner.club !== club && p.role !== 'GK' && p.tackleCooldown <= 0) {
        const d = dist(p.x, p.y, ball.owner.x, ball.owner.y);
        if (d < TUNING.tackleRange && state.rng.chance(0.5)) {
          resolveTackle(state, p, ball.owner);
          if (state.phase !== 'play') return;
        }
      }
    }
  }

  if (humanInput && humanInput.switchPressed && !state.aiControlsBoth) switchControlled(state);

  // --- ball ----------------------------------------------------------
  if (ball.owner) {
    glueBallToOwner(ball, ball.owner);
    if (ball.owner.club === state.humanClub && !state.aiControlsBoth) state.controlled = ball.owner;
  } else {
    const event = stepFreeBall(ball, dt);
    if (event === 'goal-left') return onGoal(state, -1);
    if (event === 'goal-right') return onGoal(state, 1);
    if (event === 'post') {
      state.crowdExcite = Math.max(state.crowdExcite, 0.7);
      emit(state, 'post', {});
    } else if (event) {
      return onBallOut(state, event);
    }
    // Traps, interceptions and keeper claims.
    for (const club of [0, 1]) {
      const reach = state.difficulty.keeperReach;
      for (const p of state.teams[club]) {
        if (p.kickCooldown > 0) continue;
        if (canTrap(ball, p, reach)) {
          ball.owner = p;
          ball.lastTouch = club;
          ball.vx = 0;
          ball.vy = 0;
          ball.z = 0;
          state.aiThink[club] = 0.12;
          if (p.role === 'GK') emit(state, 'save', {});
          break;
        }
        // A keeper who cannot hold a fierce shot parries it wide.
        if (p.role === 'GK' && dist(p.x, p.y, ball.x, ball.y) < 30 && ball.z < 30 && ballSpeed(ball) >= 640) {
          ball.vx = -ball.vx * 0.32 + state.dir[club] * 160;
          ball.vy = (ball.y < (PITCH.top + PITCH.bottom) / 2 ? -1 : 1) * 240;
          ball.lastTouch = club;
          state.stats[1 - club].onTarget += 0; // already counted at the strike
          state.crowdExcite = Math.max(state.crowdExcite, 0.75);
          emit(state, 'save', { parry: true });
          break;
        }
      }
      if (ball.owner) break;
    }
    if (!ball.owner && ballSpeed(ball) < 12 && ball.z === 0) {
      // A dead ball is gathered by whoever reaches it first next steps;
      // nothing to rule on here.
    }
  }

  // Controlled player when defending: nearest outfield teammate.
  if (!state.aiControlsBoth && (!ball.owner || ball.owner.club !== state.humanClub)) {
    if (!state.controlled || state.controlled.role === 'GK') {
      state.controlled = nearestPlayer(state.teams[state.humanClub].filter((p) => p.role !== 'GK'), ball.x, ball.y, null).player;
    }
  }

  if (state.half === 1 && state.clock >= 45) {
    state.phase = 'halftime';
    state.phaseTime = 0;
    showBanner(state, 'HALF-TIME', `${CLUBS[0].short} ${state.score[0]}–${state.score[1]} ${CLUBS[1].short} · sides swap`, 3);
    emit(state, 'whistle', {});
    emit(state, 'halftime', {});
    return;
  }
  if (state.clock >= 90) {
    state.clock = 90;
    state.phase = 'fulltime';
    state.phaseTime = 0;
    showBanner(state, 'FULL-TIME', `${CLUBS[0].name} ${state.score[0]}–${state.score[1]} ${CLUBS[1].name}`, 999);
    emit(state, 'whistle', { long: true });
    emit(state, 'fulltime', {});
  }
}

export function stepMatch(state, dt, humanInput) {
  state.time += dt;
  state.phaseTime += dt;
  state.crowdExcite = Math.max(0.22, state.crowdExcite - dt * 0.22);
  if (state.banner && state.banner.ttl < 900) {
    state.banner.ttl -= dt;
    if (state.banner.ttl <= 0) state.banner = null;
  }
  for (const c of state.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.life -= dt;
    c.spin += dt * 4;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < PITCH.bottom + 40);

  if (state.phase === 'kickoff') {
    if (state.phaseTime > 1.1) {
      state.phase = 'play';
      state.phaseTime = 0;
      emit(state, 'whistle', { short: true });
    }
    return;
  }
  if (state.phase === 'goal') {
    for (const club of [0, 1]) {
      for (const p of state.teams[club]) {
        p.celebrate = Math.max(0, p.celebrate - dt);
        if (p.celebrate > 0) p.runPhase += dt * 10;
      }
    }
    if (state.ball.vx !== 0) stepFreeBall(state.ball, dt);
    if (state.phaseTime > 2.6) {
      const conceding = state.lastScorer ? 1 - state.lastScorer.club : 1 - state.kickoffClub;
      startKickoff(state, conceding);
    }
    return;
  }
  if (state.phase === 'restart') {
    const r = state.restart;
    const shape = planTeamShape(state, r.club, state.dir[r.club]);
    for (const p of state.teams[r.club]) {
      if (p === r.taker) movePlayerToward(p, r.x, r.y, dt, false, 1.15);
      else {
        const t = shape.get(p);
        if (t) movePlayerToward(p, t.tx, t.ty, dt, false, 0.9);
      }
    }
    const foeShape = planTeamShape(state, 1 - r.club, state.dir[1 - r.club]);
    for (const p of state.teams[1 - r.club]) {
      const t = foeShape.get(p);
      if (t) movePlayerToward(p, t.tx, t.ty, dt, false, 0.9);
    }
    if (state.phaseTime > 1.35) executeRestart(state);
    return;
  }
  if (state.phase === 'halftime') {
    if (state.phaseTime > 3) {
      state.half = 2;
      state.dir = [state.dir[0] * -1, state.dir[1] * -1];
      for (const club of [0, 1]) for (const p of state.teams[club]) p.stamina = clamp(p.stamina + 0.35, 0, 1);
      startKickoff(state, 1 - state.kickoffClub);
    }
    return;
  }
  if (state.phase === 'fulltime') return;
  stepPlay(state, dt, humanInput);
}

// Deterministic scenes for the screenshots: real match states, arranged
// so each frame shows the game at its most complete.
export function arrangeShotScene(state, kind) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  if (kind === 'kickoff') {
    startKickoff(state, 0);
    state.phase = 'kickoff';
    state.phaseTime = 0.4;
    state.clock = 0;
    state.banner = { text: 'KICKOFF', sub: 'Kestrel Athletic to restart', ttl: 5 };
    return;
  }
  // A flowing attack: Kestrel break down the right channel at 2–1.
  state.score = [2, 1];
  state.half = 2;
  state.dir = [-1, 1]; // second half: Kestrel attack the left goal
  state.clock = 67.4;
  placeAtKickoff(state.teams[0], -1, false);
  placeAtKickoff(state.teams[1], 1, false);
  const kestrel = state.teams[0];
  const harbor = state.teams[1];
  const set = (p, x, y, facing) => { p.x = x; p.y = y; p.facing = facing; };
  set(kestrel[6], 330, cy + 30, Math.PI); // ST on the ball, driving in
  set(kestrel[5], 430, PITCH.top + 92, Math.PI); // LW sprinting the channel
  set(kestrel[3], 520, cy - 70, Math.PI);
  set(kestrel[4], 560, cy + 96, Math.PI);
  set(kestrel[1], 760, PITCH.top + 120, Math.PI);
  set(kestrel[2], 790, PITCH.bottom - 130, Math.PI);
  set(kestrel[0], PITCH.right - 40, cy + 18, Math.PI);
  set(harbor[1], 300, cy - 66, 0);
  set(harbor[2], 286, cy + 88, 0);
  set(harbor[3], 470, cy + 10, 0);
  set(harbor[4], 610, cy - 110, 0);
  set(harbor[5], 700, PITCH.top + 110, 0);
  set(harbor[6], 660, cy + 130, 0);
  set(harbor[0], PITCH.left + 34, cy - 22, 0);
  kestrel[5].sprinting = true;
  state.ball.owner = kestrel[6];
  state.ball.lastTouch = 0;
  glueBallToOwner(state.ball, kestrel[6]);
  state.controlled = kestrel[6];
  state.phase = 'play';
  state.crowdExcite = 0.72;
  state.banner = null;
  state.charge = 0.55; // mid-charge: the striker is about to let fly

  if (kind === 'goal') {
    state.score = [3, 1];
    state.clock = 68.1;
    state.ball.owner = null;
    state.ball.x = PITCH.left - 16;
    state.ball.y = cy + 30;
    state.ball.z = 6;
    state.ball.vx = -30;
    state.ball.vy = 8;
    state.ball.lastTouch = 0;
    set(kestrel[6], 250, cy + 44, Math.PI);
    kestrel[6].celebrate = 2.4;
    kestrel[5].celebrate = 1.8;
    kestrel[3].celebrate = 1.5;
    set(harbor[0], PITCH.left + 30, cy - 52, 0);
    state.phase = 'goal';
    state.phaseTime = 0.9;
    state.crowdExcite = 1;
    state.lastScorer = kestrel[6];
    spawnConfetti(state, 0);
    for (const c of state.confetti) c.y += 60;
    state.banner = { text: 'GOAL!', sub: 'Kestrel Athletic · 3–1', ttl: 5 };
    return;
  }
  if (kind === 'fulltime') {
    state.score = [3, 1];
    state.clock = 90;
    state.stats[0] = { shots: 9, onTarget: 5, passes: 41, fouls: 3, corners: 4, possession: 132 };
    state.stats[1] = { shots: 6, onTarget: 2, passes: 33, fouls: 5, corners: 2, possession: 108 };
    state.phase = 'fulltime';
    state.phaseTime = 1;
    state.crowdExcite = 0.9;
    state.banner = { text: 'FULL-TIME', sub: 'Kestrel Athletic 3–1 Harborline Rovers', ttl: 999 };
    state.ball.owner = null;
    state.ball.x = 318;
    state.ball.y = cy + 150;
    state.charge = 0;
    return;
  }
}

// Headless playthrough: both clubs on AI for a whole match. Used by the
// build test to prove goals register and the clock ends the match.
export function simulateMatch(seed, matchSeconds) {
  const state = createMatch({ seed, matchSeconds, aiControlsBoth: true, difficulty: 'pro' });
  const dt = 1 / 30;
  let steps = 0;
  const maxSteps = Math.ceil((matchSeconds + 240) / dt);
  while (state.phase !== 'fulltime' && steps < maxSteps) {
    stepMatch(state, dt, null);
    state.events.length = 0;
    steps += 1;
  }
  return {
    finished: state.phase === 'fulltime',
    score: [...state.score],
    clock: state.clock,
    steps,
    stats: state.stats.map((s) => ({ ...s })),
  };
}
