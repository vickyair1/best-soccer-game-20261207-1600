// ball.js — ball flight and rolling physics: ground friction, height with
// gravity and bounce, curl from spin, and post/bar collision geometry.

import { PITCH, HALF_LENGTH, HALF_WIDTH, clamp } from './pitch.js';

export const BALL_RADIUS = 0.22;
const GROUND_FRICTION = 0.62;
const AIR_DRAG = 0.12;
const GRAVITY = 9.81;
const BOUNCE_KEEP = 0.55;

export function createBall() {
  return {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    spin: 0,
    ownerId: null,
    lastTouchTeam: null,
    lastTouchPlayerId: null,
    trail: [],
    dead: false,
  };
}

export function ballSpeed(ball) {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}

export function strikeBall(ball, angle, power, lift, curl) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift;
  ball.spin = curl || 0;
  ball.ownerId = null;
  ball.dead = false;
}

export function passBallToward(ball, target, pace, lift) {
  const dx = target.x - ball.x;
  const dy = target.y - ball.y;
  const dist = Math.max(0.5, Math.sqrt(dx * dx + dy * dy));
  const travelTime = clamp(dist / pace, 0.15, 2.2);
  const neededSpeed = dist / travelTime + GROUND_FRICTION * travelTime * 0.5;
  strikeBall(ball, Math.atan2(dy, dx), neededSpeed, lift || 0, 0);
  return travelTime;
}

export function stepBall(ball, dt) {
  if (ball.dead) return;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= GRAVITY * dt;
    ball.z += ball.vz * dt;
    const drag = Math.max(0, 1 - AIR_DRAG * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 1.2) {
        ball.vz = -ball.vz * BOUNCE_KEEP;
        ball.vx *= 0.82;
        ball.vy *= 0.82;
      } else {
        ball.vz = 0;
      }
    }
  } else {
    const speed = ballSpeed(ball);
    if (speed > 0) {
      const slowed = Math.max(0, speed - GROUND_FRICTION * 9.81 * 0.16 * dt * 6);
      const scale = slowed / speed;
      ball.vx *= scale;
      ball.vy *= scale;
      if (slowed < 0.08) {
        ball.vx = 0;
        ball.vy = 0;
      }
    }
  }
  if (ball.spin !== 0) {
    const speed = ballSpeed(ball);
    if (speed > 1) {
      const curlAccel = ball.spin * 2.4;
      ball.vx += (-ball.vy / speed) * curlAccel * dt;
      ball.vy += (ball.vx / speed) * curlAccel * dt;
      ball.spin *= Math.max(0, 1 - dt * 0.7);
    }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();
}

export function checkPostCollision(ball, previousX) {
  for (const sideSign of [-1, 1]) {
    const goalX = sideSign * HALF_LENGTH;
    const crossedPlane = (previousX - goalX) * (ball.x - goalX) <= 0 && previousX !== ball.x;
    if (!crossedPlane) continue;
    const travel = Math.abs(ball.x - previousX);
    const fraction = travel > 0 ? Math.abs(goalX - previousX) / travel : 0;
    const yAtPlane = ball.y - ball.vy * 0;
    const zAtPlane = ball.z;
    const nearPostY = Math.abs(Math.abs(yAtPlane) - PITCH.goalWidth / 2) < BALL_RADIUS + 0.06;
    const underBar = zAtPlane < PITCH.barHeight;
    const hitsBar = Math.abs(yAtPlane) <= PITCH.goalWidth / 2 && Math.abs(zAtPlane - PITCH.barHeight) < BALL_RADIUS + 0.06;
    if ((nearPostY && underBar) || hitsBar) {
      return { sideSign, kind: hitsBar ? 'bar' : 'post', fraction };
    }
  }
  return null;
}

export function deflectOffPost(ball, sideSign) {
  ball.x = sideSign * HALF_LENGTH - sideSign * (BALL_RADIUS + 0.05);
  ball.vx = -ball.vx * 0.62;
  ball.vy = ball.vy * 0.7 + (ball.y > 0 ? 1.4 : -1.4);
  ball.vz = Math.max(ball.vz, 0.6);
  ball.spin = 0;
}

export function ballCrossedGoalLine(ball) {
  if (Math.abs(ball.x) <= HALF_LENGTH) return null;
  const sideSign = Math.sign(ball.x);
  const insideMouth = Math.abs(ball.y) <= PITCH.goalWidth / 2 - 0.05 && ball.z < PITCH.barHeight;
  return { sideSign, goal: insideMouth };
}

export function ballOutOfPlay(ball) {
  if (Math.abs(ball.y) > HALF_WIDTH) return 'throw-in';
  const crossed = ballCrossedGoalLine(ball);
  if (crossed) return crossed.goal ? 'goal' : 'behind-goal';
  return null;
}

export function settleBallInNet(ball, sideSign) {
  ball.x = sideSign * (HALF_LENGTH + PITCH.goalDepth * 0.55);
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.spin = 0;
  ball.dead = true;
}
