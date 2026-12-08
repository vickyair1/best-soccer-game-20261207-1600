// render-players.js — footballers at broadcast scale: tall side-on athletes
// with faces, hair, patterned kits and big shirt numbers, animated sprint
// cycles, keeper dives at full stretch, knee-slide celebrations, and a ball
// with a readable trail and a height shadow that sells a rising shot.

import { project } from './camera.js';
import { BALL_RADIUS } from './ball.js';

const HAIR_STYLES = ['#241407', '#54331a', '#0f0f12', '#8a6a3a', '#3a3a3a', '#6e2a1a', '#c9a86a'];
const SKIN_TONES = ['#f2c79b', '#d9a06b', '#a96b3f', '#7a4a28', '#f7dcbc'];

function pickFor(name, salt, list) {
  let hash = salt;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return list[hash % list.length];
}

export function playerScreenHeight(player) {
  return 62 * project(player.x, player.y, 0).scale;
}

export function drawPlayerShadow(ctx, player) {
  const p = project(player.x, player.y, 0);
  const w = 26 * p.scale;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(p.x + 7 * p.scale, p.groundY + 3 * p.scale, w, w * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLegs(ctx, s, runPhase, running, skin, socks, kneeling) {
  const swing = running ? Math.sin(runPhase) : 0;
  const swingB = running ? Math.sin(runPhase + Math.PI) : 0;
  ctx.lineCap = 'round';
  if (kneeling) {
    ctx.strokeStyle = skin;
    ctx.lineWidth = 6.4 * s;
    ctx.beginPath();
    ctx.moveTo(-3 * s, 0);
    ctx.lineTo(-9 * s, 10 * s);
    ctx.lineTo(-15 * s, 12 * s);
    ctx.moveTo(3 * s, 0);
    ctx.lineTo(4 * s, 11 * s);
    ctx.stroke();
    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.ellipse(-16 * s, 12.5 * s, 4.6 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(5 * s, 12.5 * s, 4.6 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const hipY = 0;
  const kneeA = { x: (-3 + swing * 7) * s, y: (hipY + 11) * s };
  const footA = { x: (-3 + swing * 11) * s, y: (hipY + 21 - Math.max(0, swing) * 4) * s };
  const kneeB = { x: (3 + swingB * 7) * s, y: (hipY + 11) * s };
  const footB = { x: (3 + swingB * 11) * s, y: (hipY + 21 - Math.max(0, swingB) * 4) * s };
  ctx.strokeStyle = skin;
  ctx.lineWidth = 5.6 * s;
  ctx.beginPath();
  ctx.moveTo(-3 * s, hipY * s);
  ctx.lineTo(kneeA.x, kneeA.y);
  ctx.lineTo(footA.x, footA.y);
  ctx.moveTo(3 * s, hipY * s);
  ctx.lineTo(kneeB.x, kneeB.y);
  ctx.lineTo(footB.x, footB.y);
  ctx.stroke();
  ctx.strokeStyle = socks;
  ctx.lineWidth = 5.9 * s;
  ctx.beginPath();
  ctx.moveTo(kneeA.x, kneeA.y);
  ctx.lineTo(footA.x, footA.y - 1.6 * s);
  ctx.moveTo(kneeB.x, kneeB.y);
  ctx.lineTo(footB.x, footB.y - 1.6 * s);
  ctx.stroke();
  ctx.fillStyle = '#141414';
  for (const foot of [footA, footB]) {
    ctx.beginPath();
    ctx.ellipse(foot.x + 1.6 * s, foot.y + 0.8 * s, 4.4 * s, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawFootballer(ctx, player, kit, options) {
  const p = project(player.x, player.y, 0);
  if (p.x < -90 || p.x > 1370) return;
  const s = p.scale;
  const height = 62 * s;
  const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
  const running = speed > 0.7;
  const diving = player.diveTimer > 0.1;
  const celebrating = player.celebrateTimer > 0;
  const kneeling = Boolean(options && options.kneel);
  const shirt = player.isGoalkeeper ? kit.keeper : kit.shirt;
  const skin = pickFor(player.name, 7, SKIN_TONES);
  const hair = pickFor(player.name, 13, HAIR_STYLES);
  const facingDir = Math.cos(player.facing) >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(p.x, p.groundY - (kneeling ? 6 * s : 0));
  ctx.scale(facingDir, 1);
  if (diving) {
    ctx.rotate(player.diveDirection * 1.32);
    ctx.translate(0, -height * 0.18);
  } else if (running) {
    ctx.rotate(0.1);
  }
  const hipY = -height * 0.36;
  ctx.translate(0, hipY);
  drawLegs(ctx, s, player.runPhase, running && !diving, skin, kit.shorts, kneeling);
  const torsoW = 17 * s;
  const torsoH = 24 * s;
  ctx.fillStyle = kit.shorts;
  ctx.beginPath();
  ctx.roundRect(-torsoW * 0.52, -3.4 * s, torsoW * 1.04, 7.6 * s, 2.4 * s);
  ctx.fill();
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(-torsoW / 2, -torsoH - 2 * s, torsoW, torsoH, 4.4 * s);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-torsoW / 2, -torsoH - 2 * s, torsoW, torsoH, 4.4 * s);
  ctx.clip();
  if (!player.isGoalkeeper && kit.pattern === 'sash') {
    ctx.strokeStyle = kit.trim;
    ctx.lineWidth = 5.4 * s;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.62, -torsoH - 1 * s);
    ctx.lineTo(torsoW * 0.62, -3 * s);
    ctx.stroke();
  }
  if (!player.isGoalkeeper && kit.pattern === 'hoops') {
    ctx.fillStyle = kit.trim;
    ctx.fillRect(-torsoW / 2, -torsoH + 3.4 * s, torsoW, 4 * s);
    ctx.fillRect(-torsoW / 2, -torsoH + 12 * s, torsoW, 4 * s);
  }
  if (player.isGoalkeeper) {
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(-torsoW / 2, -torsoH + 8 * s, torsoW, 3.4 * s);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(torsoW * 0.18, -torsoH - 2 * s, torsoW * 0.32, torsoH);
  ctx.restore();
  ctx.fillStyle = player.isGoalkeeper ? '#0c1a30' : '#ffffff';
  ctx.font = `bold ${13.5 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(player.shirt), 0, -torsoH * 0.34);
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 5.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (celebrating || kneeling) {
    ctx.moveTo(-torsoW * 0.44, -torsoH + 4 * s);
    ctx.lineTo(-torsoW * 0.86, -torsoH - 8 * s);
    ctx.moveTo(torsoW * 0.44, -torsoH + 4 * s);
    ctx.lineTo(torsoW * 0.86, -torsoH - 8 * s);
  } else if (diving) {
    ctx.moveTo(-torsoW * 0.44, -torsoH + 4 * s);
    ctx.lineTo(-torsoW * 0.2, -torsoH - 11 * s);
    ctx.moveTo(torsoW * 0.44, -torsoH + 4 * s);
    ctx.lineTo(torsoW * 0.2, -torsoH - 11 * s);
  } else {
    const armSwing = running ? Math.sin(player.runPhase + Math.PI) * 5 * s : 0;
    ctx.moveTo(-torsoW * 0.44, -torsoH + 4 * s);
    ctx.lineTo(-torsoW * 0.62, -torsoH + 15 * s + armSwing);
    ctx.moveTo(torsoW * 0.44, -torsoH + 4 * s);
    ctx.lineTo(torsoW * 0.62, -torsoH + 15 * s - armSwing);
  }
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 4.4 * s;
  ctx.beginPath();
  if (celebrating || kneeling) {
    ctx.moveTo(-torsoW * 0.86, -torsoH - 8 * s);
    ctx.lineTo(-torsoW * 0.95, -torsoH - 12 * s);
    ctx.moveTo(torsoW * 0.86, -torsoH - 8 * s);
    ctx.lineTo(torsoW * 0.95, -torsoH - 12 * s);
  } else if (diving && player.isGoalkeeper) {
    ctx.moveTo(-torsoW * 0.2, -torsoH - 11 * s);
    ctx.lineTo(-torsoW * 0.14, -torsoH - 16 * s);
    ctx.moveTo(torsoW * 0.2, -torsoH - 11 * s);
    ctx.lineTo(torsoW * 0.14, -torsoH - 16 * s);
  }
  ctx.stroke();
  const headR = 7.6 * s;
  const headY = -torsoH - 2 * s - headR * 0.86;
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, headY - headR * 0.22, headR, Math.PI * 0.98, Math.PI * 2.02);
  ctx.fill();
  ctx.fillRect(-headR, headY - headR * 0.3, headR * 0.4, headR * 0.7);
  ctx.fillStyle = 'rgba(20,16,12,0.85)';
  ctx.beginPath();
  ctx.arc(headR * 0.34, headY + headR * 0.06, Math.max(0.9, headR * 0.11), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (options && options.controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.groundY + 3 * s, 20 * s, 6.4 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.groundY - height - 10 * s);
    ctx.lineTo(p.x - 7 * s, p.groundY - height - 19 * s);
    ctx.lineTo(p.x + 7 * s, p.groundY - height - 19 * s);
    ctx.closePath();
    ctx.fill();
  }
  if (options && options.label) {
    ctx.font = `bold ${Math.max(11, 13 * s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const text = options.label;
    const width = ctx.measureText(text).width + 16;
    const ly = p.groundY - height - 34 * s;
    ctx.fillStyle = 'rgba(6,10,28,0.88)';
    ctx.beginPath();
    ctx.roundRect(p.x - width / 2, ly, width, 21, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,63,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, p.x, ly + 15);
  }
}

export function drawBall(ctx, ball) {
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const p = project(point.x, point.y, point.z);
    const fade = (i + 1) / ball.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${fade * 0.4})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (2.6 + fade * 6) * p.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  const ground = project(ball.x, ball.y, 0);
  const air = project(ball.x, ball.y, ball.z);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.1, 0.36 - ball.z * 0.05)})`;
  ctx.beginPath();
  ctx.ellipse(ground.x + ball.z * 3 * ground.scale, ground.groundY + 3, (10 - Math.min(4, ball.z * 0.7)) * ground.scale, 3.4 * ground.scale, 0, 0, Math.PI * 2);
  ctx.fill();
  const radius = Math.max(8, BALL_RADIUS * 46 * ground.scale * (1 + ball.z * 0.04));
  const centreY = air.y - radius * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(air.x, centreY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,60,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#17233f';
  const patches = [[0, 0], [-0.62, -0.35], [0.62, -0.3], [-0.4, 0.55], [0.45, 0.5], [0.05, -0.68]];
  for (const [ox, oy] of patches) {
    ctx.beginPath();
    ctx.arc(air.x + ox * radius, centreY + oy * radius, radius * 0.23, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(air.x - radius * 0.34, centreY - radius * 0.38, radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawParticles(ctx, field) {
  for (const particle of field.particles) {
    const p = project(particle.x, particle.y, particle.z);
    const fade = 1 - particle.age / particle.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(p.x, p.y);
    ctx.rotate(particle.angle);
    ctx.fillStyle = particle.colour;
    if (particle.kind === 'confetti') ctx.fillRect(-4 * p.scale, -2 * p.scale, 8 * p.scale, 4 * p.scale);
    else ctx.fillRect(-2 * p.scale, -2 * p.scale, 4 * p.scale, 4 * p.scale);
    ctx.restore();
  }
}

export function drawAimGuide(ctx, fromWorld, toWorld, charge) {
  const from = project(fromWorld.x, fromWorld.y, 0.2);
  const to = project(toWorld.x, toWorld.y, 0.6);
  ctx.strokeStyle = `rgba(255,210,63,${0.4 + charge * 0.5})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 8);
  ctx.lineTo(to.x, to.y - 10);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(to.x, to.y - 10, 10 + charge * 7, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawFreeKickArc(ctx, ballWorld, goalWorld, curl) {
  const from = project(ballWorld.x, ballWorld.y, 0.2);
  const to = project(goalWorld.x, goalWorld.y, 1.1);
  const midX = (from.x + to.x) / 2 + curl * 34;
  const midY = Math.min(from.y, to.y) - 70 - Math.abs(curl) * 22;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 6);
  ctx.quadraticCurveTo(midX, midY, to.x, to.y - 12);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawPenaltyAim(ctx, spotWorld, targetWorld) {
  const from = project(spotWorld.x, spotWorld.y, 0.2);
  const to = project(targetWorld.x, targetWorld.y, 1.2);
  ctx.strokeStyle = 'rgba(255,210,63,0.85)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 6);
  ctx.lineTo(to.x, to.y - 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(to.x, to.y - 8, 13, 0, Math.PI * 2);
  ctx.stroke();
}
