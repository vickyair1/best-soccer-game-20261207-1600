// Kestrel Derby — footballers: creation, formation anchors, movement
// and stamina. The AI and the human both steer players through here.

import { CLUBS, FORMATION, PITCH, PITCH_W, PITCH_H, TUNING } from './config.js';
import { clamp, dist } from './rng.js';

export function createPlayer(clubIndex, slot, rng) {
  const club = CLUBS[clubIndex];
  const shape = FORMATION[slot];
  return {
    club: clubIndex,
    slot,
    role: shape.role,
    number: slot === 0 ? 1 : [4, 2, 8, 6, 11, 9][slot - 1],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: clubIndex === 0 ? 0 : Math.PI,
    pace: shape.pace,
    skin: club.skinTones[slot % club.skinTones.length],
    hair: rng.pick(['#241a12', '#3a2415', '#5a3a1a', '#0d0d0d', '#7a4a21', '#c9a227']),
    stamina: 1,
    sprinting: false,
    kickCooldown: 0,
    tackleCooldown: 0,
    celebrate: 0,
    runPhase: rng.range(0, Math.PI * 2),
    targetX: 0,
    targetY: 0,
  };
}

// Where a player's formation anchor sits right now. dir is +1 when the
// team attacks the right goal, -1 for the left. The whole block slides
// toward the ball so a team keeps its shape instead of chasing.
export function anchorPoint(player, dir, ball, teamHasBall) {
  const shape = FORMATION[player.slot];
  const fx = dir > 0 ? shape.x : 1 - shape.x;
  let x = PITCH.left + fx * PITCH_W;
  let y = PITCH.top + shape.y * PITCH_H;
  const ballFx = (ball.x - PITCH.left) / PITCH_W;
  const slide = teamHasBall ? 0.34 : 0.26;
  x += (ballFx - 0.5) * PITCH_W * slide * (player.role === 'GK' ? 0.25 : 1);
  y += ((ball.y - PITCH.top) / PITCH_H - 0.5) * PITCH_H * 0.16;
  if (teamHasBall && (player.role === 'LW' || player.role === 'ST')) {
    x += dir * 46; // forwards stretch the pitch when their team has it
  }
  if (!teamHasBall && player.role === 'ST') {
    x -= dir * 30; // the striker drops to screen the first pass
  }
  return {
    x: clamp(x, PITCH.left + 14, PITCH.right - 14),
    y: clamp(y, PITCH.top + 14, PITCH.bottom - 14),
  };
}

export function placeAtKickoff(players, dir, kickingOff) {
  for (const p of players) {
    const shape = FORMATION[p.slot];
    const fx = dir > 0 ? shape.x : 1 - shape.x;
    p.x = PITCH.left + fx * PITCH_W;
    p.y = PITCH.top + shape.y * PITCH_H;
    p.vx = 0;
    p.vy = 0;
    p.facing = dir > 0 ? 0 : Math.PI;
    p.sprinting = false;
  }
  if (kickingOff) {
    // The striker and a midfielder stand over the ball at the centre.
    const st = players.find((p) => p.role === 'ST');
    const cm = players.find((p) => p.slot === 3);
    st.x = (PITCH.left + PITCH.right) / 2 - dir * 12;
    st.y = (PITCH.top + PITCH.bottom) / 2 - 10;
    cm.x = (PITCH.left + PITCH.right) / 2 - dir * 26;
    cm.y = (PITCH.top + PITCH.bottom) / 2 + 16;
  }
}

// Steer one player toward (tx, ty). wantSprint only bites when the run
// is long and the legs allow it; stamina drains and refills here.
export function movePlayerToward(player, tx, ty, dt, wantSprint, speedScale) {
  const d = dist(player.x, player.y, tx, ty);
  const canSprint = wantSprint && player.stamina > 0.08 && d > 26;
  player.sprinting = canSprint;
  if (canSprint) player.stamina = clamp(player.stamina - TUNING.staminaDrain * dt, 0, 1);
  else player.stamina = clamp(player.stamina + TUNING.staminaRegen * dt, 0, 1);
  if (d < 3) {
    player.vx = 0;
    player.vy = 0;
    return d;
  }
  const speed = TUNING.playerSpeed * player.pace * speedScale * (canSprint ? TUNING.sprintBonus : 1);
  const step = Math.min(d, speed * dt);
  const ux = (tx - player.x) / d;
  const uy = (ty - player.y) / d;
  player.x += ux * step;
  player.y += uy * step;
  player.vx = ux * speed;
  player.vy = uy * speed;
  player.facing = Math.atan2(uy, ux);
  player.runPhase += dt * (canSprint ? 13 : 9);
  player.x = clamp(player.x, PITCH.left - 26, PITCH.right + 26);
  player.y = clamp(player.y, PITCH.top - 10, PITCH.bottom + 10);
  return d;
}

export function nearestPlayer(players, x, y, skip) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p === skip) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, distance: bestD };
}
