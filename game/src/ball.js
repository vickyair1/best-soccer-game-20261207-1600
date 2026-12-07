// Kestrel Derby — ball physics: rolling and rising shots, posts, the
// crossbar, trapping a pass and striking the ball cleanly.

import { PITCH, TUNING } from './config.js';
import { clamp, dist } from './rng.js';

export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    z: 0, // height above the grass; a struck shot rises, then falls
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it travels
    lastTouch: null, // club index of the last player to touch it
    spin: 0,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function goalMouthAt(side) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  return {
    x: side < 0 ? PITCH.left : PITCH.right,
    top: cy - PITCH.goalMouth / 2,
    bottom: cy + PITCH.goalMouth / 2,
    centreY: cy,
  };
}

// Strike the ball toward a point. lift > 0 sends it rising; a shot
// struck with lift can clear the bar, which the goal check honours.
export function strikeBall(ball, from, tx, ty, speed, lift) {
  const d = Math.max(1, dist(from.x, from.y, tx, ty));
  ball.vx = ((tx - from.x) / d) * speed;
  ball.vy = ((ty - from.y) / d) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, lift > 0 ? 1 : 0);
  ball.owner = null;
  ball.lastTouch = from.club;
  ball.x = from.x + Math.cos(from.facing) * 10;
  ball.y = from.y + Math.sin(from.facing) * 10;
  from.kickCooldown = 0.32;
}

// Advance a free ball. Returns an event string when something the match
// must rule on happens: 'goal-left', 'goal-right', 'post', 'out-side',
// 'out-left', 'out-right', or null while play simply continues.
export function stepFreeBall(ball, dt) {
  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= TUNING.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -160 ? -ball.vz * 0.34 : 0; // a small bounce
    }
  }
  const friction = ball.z > 2 ? TUNING.ballAirFriction : TUNING.ballFriction;
  const keep = Math.pow(friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  ball.spin += ballSpeed(ball) * dt * 0.05;

  // Posts: two small circles at each mouth. A ball clipping one pings off.
  for (const side of [-1, 1]) {
    const mouth = goalMouthAt(side);
    for (const py of [mouth.top, mouth.bottom]) {
      if (dist(ball.x, ball.y, mouth.x, py) < 9 && ball.z < PITCH.barHeight + 6) {
        ball.vx = -ball.vx * 0.55;
        ball.x = mouth.x + (side < 0 ? 10 : -10);
        return 'post';
      }
    }
    // Goal: the whole ball past the line, inside the mouth, under the bar.
    const crossed = side < 0 ? prevX > PITCH.left && ball.x <= PITCH.left : prevX < PITCH.right && ball.x >= PITCH.right;
    if (crossed && ball.y > mouth.top + 4 && ball.y < mouth.bottom - 4) {
      if (ball.z < PITCH.barHeight) {
        ball.x = mouth.x + (side < 0 ? -PITCH.goalDepth + 8 : PITCH.goalDepth - 8);
        ball.vx *= 0.18;
        ball.vy *= 0.18;
        ball.z = 0;
        return side < 0 ? 'goal-left' : 'goal-right';
      }
      // Over the bar: it flies on and the goal-line ruling below applies.
    }
    // The net box catches a ball that is already in; side netting stops it.
    const inNetX = side < 0 ? ball.x < PITCH.left && ball.x > PITCH.left - PITCH.goalDepth : ball.x > PITCH.right && ball.x < PITCH.right + PITCH.goalDepth;
    if (inNetX && (ball.y <= mouth.top + 4 || ball.y >= mouth.bottom - 4) && ball.z < PITCH.barHeight) {
      ball.vx *= 0.3;
      ball.y = clamp(ball.y, mouth.top + 6, mouth.bottom - 6);
    }
  }

  if (ball.y < PITCH.top - 4 || ball.y > PITCH.bottom + 4) return 'out-side';
  if (ball.x < PITCH.left - 6) return 'out-left';
  if (ball.x > PITCH.right + 6) return 'out-right';
  return null;
}

// While a player dribbles, the ball sits a stride ahead of their boots;
// sprinting knocks it further ahead, which is when a tackler can pounce.
export function glueBallToOwner(ball, owner) {
  const knock = owner.sprinting ? TUNING.dribbleOffset + 12 : TUNING.dribbleOffset;
  ball.x = owner.x + Math.cos(owner.facing) * knock;
  ball.y = owner.y + Math.sin(owner.facing) * knock;
  ball.z = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
}

// Can this player trap the travelling ball? A fast, high ball is harder
// to kill; a keeper may claim a slower one with both hands.
export function canTrap(ball, player, keeperReach) {
  const d = dist(player.x, player.y, ball.x, ball.y);
  const reach = player.role === 'GK' ? TUNING.trapRadius * 1.5 * keeperReach : TUNING.trapRadius;
  if (d > reach) return false;
  if (ball.z > 26) return false;
  const speed = ballSpeed(ball);
  if (player.role === 'GK') return speed < 640;
  return speed < 470;
}
