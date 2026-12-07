// players.js — footballer state and the stamina model: sprint drains the tank,
// jogging refills it slowly, and a tired player's top speed and first touch
// fade. Shaping a move with fresh legs beats chasing the ball all match.

import { clamp, distanceBetween } from './pitch.js';

export const PLAYER_RADIUS = 0.45;

export function createPlayer(spec, teamIndex, slotRole, homeSpot) {
  return {
    id: `${teamIndex}-${spec.shirt}`,
    teamIndex,
    name: spec.name,
    shirt: spec.shirt,
    position: spec.position,
    slotRole,
    ratings: spec,
    x: homeSpot.x,
    y: homeSpot.y,
    vx: 0,
    vy: 0,
    facing: teamIndex === 0 ? 0 : Math.PI,
    homeX: homeSpot.x,
    homeY: homeSpot.y,
    targetX: homeSpot.x,
    targetY: homeSpot.y,
    stamina: 100,
    sprinting: false,
    runPhase: 0,
    hasBall: false,
    tackleCooldown: 0,
    kickCooldown: 0,
    stunTimer: 0,
    diveTimer: 0,
    diveDirection: 0,
    celebrateTimer: 0,
    yellowCards: 0,
    sentOff: false,
    goals: 0,
    assists: 0,
    distanceCovered: 0,
    aiState: 'shape',
    markTargetId: null,
    isGoalkeeper: slotRole === 'GK',
    isHumanControlled: false,
    substituted: false,
  };
}

export function topSpeedOf(player) {
  const paceSpeed = 5.4 + (player.ratings.pace - 60) * 0.055;
  const staminaFactor = 0.72 + 0.28 * (player.stamina / 100);
  const sprintBonus = player.sprinting && player.stamina > 4 ? 1.32 : 1.0;
  return paceSpeed * staminaFactor * sprintBonus;
}

export function accelerationOf(player) {
  return 14 + (player.ratings.pace - 60) * 0.12;
}

export function stepPlayer(player, dt) {
  if (player.sentOff || player.substituted) return;
  const dx = player.targetX - player.x;
  const dy = player.targetY - player.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const topSpeed = topSpeedOf(player);
  let desiredVx = 0;
  let desiredVy = 0;
  if (dist > 0.12 && player.stunTimer <= 0) {
    const arriveSpeed = Math.min(topSpeed, dist * 2.6);
    desiredVx = (dx / dist) * arriveSpeed;
    desiredVy = (dy / dist) * arriveSpeed;
  }
  const accel = accelerationOf(player);
  player.vx += clamp(desiredVx - player.vx, -accel * dt, accel * dt);
  player.vy += clamp(desiredVy - player.vy, -accel * dt, accel * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const speedNow = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
  player.distanceCovered += speedNow * dt;
  if (speedNow > 0.4) {
    player.facing = Math.atan2(player.vy, player.vx);
    player.runPhase += dt * speedNow * 2.1;
  }
  updateStamina(player, speedNow, dt);
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.stunTimer = Math.max(0, player.stunTimer - dt);
  player.diveTimer = Math.max(0, player.diveTimer - dt);
  player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
}

export function updateStamina(player, speedNow, dt) {
  if (player.sprinting && speedNow > 4.5) {
    player.stamina -= dt * 7.5;
  } else if (speedNow > 3.2) {
    player.stamina -= dt * 1.6;
  } else if (speedNow < 1.2) {
    player.stamina += dt * 2.2;
  } else {
    player.stamina += dt * 0.5;
  }
  player.stamina = clamp(player.stamina, 0, 100);
}

export function firstTouchQuality(player, ballSpeedValue) {
  const control = player.ratings.passing / 100;
  const tired = player.stamina < 30 ? 0.12 : 0;
  const pacePenalty = clamp((ballSpeedValue - 9) * 0.02, 0, 0.3);
  return clamp(0.45 + control * 0.55 - tired - pacePenalty, 0.08, 1);
}

export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      if (a.sentOff || b.sentOff || a.substituted || b.substituted) continue;
      const dist = distanceBetween(a, b);
      const minimum = PLAYER_RADIUS * 2;
      if (dist > 0.001 && dist < minimum) {
        const push = (minimum - dist) / 2;
        const nx = (b.x - a.x) / dist;
        const ny = (b.y - a.y) / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function staminaLabel(player) {
  if (player.stamina > 70) return 'Fresh';
  if (player.stamina > 45) return 'Working';
  if (player.stamina > 25) return 'Tiring';
  return 'Running on empty';
}
