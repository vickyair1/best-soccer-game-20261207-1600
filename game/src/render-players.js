// render-players.js — little footballers you can read at a glance: striped and
// sashed kits with shirt numbers, animated running legs, long floodlit shadows,
// a keeper stretched full-length in a dive, arms aloft in celebration, and a
// ball that reads at speed with its trail and height shadow.

import { worldToPixel, SCALE_X } from './render-pitch.js';
import { BALL_RADIUS } from './ball.js';

const HAIR_COLOURS = ['#2b1a10', '#5a3a1a', '#141414', '#8a6a3a', '#3a3a3a', '#6e2a1a'];

function hairColourFor(player) {
  let hash = 0;
  for (const ch of player.name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return HAIR_COLOURS[hash % HAIR_COLOURS.length];
}

function skinToneFor(player) {
  let hash = 7;
  for (const ch of player.name) hash = (hash * 17 + ch.charCodeAt(0)) >>> 0;
  return ['#f2c79b', '#d9a06b', '#a96b3f', '#7a4a28'][hash % 4];
}

export function drawPlayerShadow(ctx, player) {
  const p = worldToPixel(player.x, player.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x + 5, p.y + 9, 10, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFootballer(ctx, player, kit, options) {
  const p = worldToPixel(player.x, player.y);
  const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
  const running = speed > 0.6;
  const lean = running ? Math.min(0.28, speed * 0.03) : 0;
  const bob = running ? Math.abs(Math.sin(player.runPhase)) * 1.6 : Math.sin(player.runPhase * 0.3) * 0.4;
  const diving = player.diveTimer > 0.12;
  const celebrating = player.celebrateTimer > 0;
  const shirt = player.isGoalkeeper ? kit.keeper : kit.shirt;
  ctx.save();
  ctx.translate(p.x, p.y - bob);
  if (diving) {
    ctx.rotate(player.diveDirection * 1.25);
    ctx.translate(0, 4);
  } else {
    ctx.rotate(Math.cos(player.facing) * lean * 0.5);
  }
  const legSwing = running ? Math.sin(player.runPhase) * 6 : 0;
  const legSwingB = running ? Math.sin(player.runPhase + Math.PI) * 6 : 0;
  ctx.strokeStyle = skinToneFor(player);
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.6, 6);
  ctx.lineTo(-2.6 + legSwing * 0.5, 13);
  ctx.moveTo(2.6, 6);
  ctx.lineTo(2.6 + legSwingB * 0.5, 13);
  ctx.stroke();
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(-5.2, 2.5, 10.4, 5.5);
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(-6, -8, 12, 11.5, 3);
  ctx.fill();
  if (!player.isGoalkeeper && kit.pattern === 'sash') {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-6, -8, 12, 11.5, 3);
    ctx.clip();
    ctx.strokeStyle = kit.trim;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.lineTo(7, 4);
    ctx.stroke();
    ctx.restore();
  }
  if (!player.isGoalkeeper && kit.pattern === 'hoops') {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-6, -8, 12, 11.5, 3);
    ctx.clip();
    ctx.fillStyle = kit.trim;
    ctx.fillRect(-6, -5.4, 12, 2.4);
    ctx.fillRect(-6, -0.6, 12, 2.4);
    ctx.restore();
  }
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (celebrating) {
    ctx.moveTo(-5.5, -6);
    ctx.lineTo(-9, -13);
    ctx.moveTo(5.5, -6);
    ctx.lineTo(9, -13);
  } else if (diving) {
    ctx.moveTo(-5.5, -6);
    ctx.lineTo(-4, -15);
    ctx.moveTo(5.5, -6);
    ctx.lineTo(4, -15);
  } else {
    ctx.moveTo(-5.5, -6);
    ctx.lineTo(-8, -1 + (running ? legSwingB * 0.35 : 0));
    ctx.moveTo(5.5, -6);
    ctx.lineTo(8, -1 + (running ? legSwing * 0.35 : 0));
  }
  ctx.stroke();
  ctx.fillStyle = skinToneFor(player);
  ctx.beginPath();
  ctx.arc(0, -11.5, 4.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hairColourFor(player);
  ctx.beginPath();
  ctx.arc(0, -12.8, 4.3, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.fillStyle = player.isGoalkeeper ? '#10203a' : kit.trim;
  ctx.font = 'bold 6.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.shirt), 0, 1.6);
  ctx.restore();
  if (options && options.controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 11, 4.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 24);
    ctx.lineTo(p.x - 5, p.y - 30);
    ctx.lineTo(p.x + 5, p.y - 30);
    ctx.closePath();
    ctx.fill();
  }
  if (options && options.label) {
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const text = options.label;
    const width = ctx.measureText(text).width + 10;
    ctx.fillStyle = 'rgba(8,14,34,0.82)';
    ctx.beginPath();
    ctx.roundRect(p.x - width / 2, p.y - 42, width, 15, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, p.x, p.y - 31);
  }
}

export function drawBall(ctx, ball) {
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const p = worldToPixel(point.x, point.y);
    const fade = (i + 1) / ball.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${fade * 0.34})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - point.z * 11, 2.4 + fade * 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const ground = worldToPixel(ball.x, ball.y);
  const heightPx = ball.z * 11;
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.34 - ball.z * 0.05)})`;
  ctx.beginPath();
  ctx.ellipse(ground.x + ball.z * 2.4, ground.y + 3, 6.5 - Math.min(2.5, ball.z * 0.4), 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const radius = Math.max(6.4, BALL_RADIUS * SCALE_X * 1.45 * (1 + ball.z * 0.05));
  const centreY = ground.y - heightPx - radius * 0.4;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ground.x, centreY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,60,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#17233f';
  const patches = [[0, 0], [-0.62, -0.35], [0.62, -0.3], [-0.4, 0.55], [0.45, 0.5]];
  for (const [ox, oy] of patches) {
    ctx.beginPath();
    ctx.arc(ground.x + ox * radius, centreY + oy * radius, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawParticles(ctx, field) {
  for (const particle of field.particles) {
    const p = worldToPixel(particle.x, particle.y);
    const fade = 1 - particle.age / particle.life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(p.x, p.y - particle.z * 9);
    ctx.rotate(particle.angle);
    ctx.fillStyle = particle.colour;
    if (particle.kind === 'confetti') ctx.fillRect(-3, -1.6, 6, 3.2);
    else ctx.fillRect(-1.6, -1.6, 3.2, 3.2);
    ctx.restore();
  }
}

export function drawAimGuide(ctx, fromWorld, toWorld, charge) {
  const from = worldToPixel(fromWorld.x, fromWorld.y);
  const to = worldToPixel(toWorld.x, toWorld.y);
  ctx.strokeStyle = `rgba(255,210,63,${0.35 + charge * 0.5})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(to.x, to.y, 7 + charge * 5, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawFreeKickArc(ctx, ballWorld, goalWorld, curl) {
  const from = worldToPixel(ballWorld.x, ballWorld.y);
  const to = worldToPixel(goalWorld.x, goalWorld.y);
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2 - 34 - Math.abs(curl) * 16;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(midX + curl * 26, midY, to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
}
