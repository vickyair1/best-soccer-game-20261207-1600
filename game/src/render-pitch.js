// render-pitch.js — the televised stadium: a floodlit bowl behind the far
// touchline, tiered crowd with banners and flags, LED boards in perspective,
// striped grass falling away to the horizon, crisp projected markings and
// three-dimensional goals with nets that ripple.

import { PITCH, HALF_LENGTH, HALF_WIDTH } from './pitch.js';
import { crowdWaveHeight } from './particles.js';
import { project, SCREEN, goalScreenGeometry, depthScale, unproject } from './camera.js';

export const VIEW = { width: SCREEN.width, height: SCREEN.height };

export function worldToPixel(x, y) {
  const p = project(x, y, 0);
  return { x: p.x, y: p.y };
}

export function pixelToWorld(px, py) {
  return unproject(px, py);
}

export const SCALE_X = 18;
export const SCALE_Y = 12;

export function buildCrowd(rng, clubs) {
  const people = [];
  const rows = 9;
  for (let row = 0; row < rows; row++) {
    const count = 170;
    for (let i = 0; i < count; i++) {
      const homeSide = i / count < 0.5;
      const club = rng.chance(0.78) ? clubs[homeSide ? 0 : 1] : clubs[homeSide ? 1 : 0];
      people.push({
        row,
        x: 14 + (i / count) * (SCREEN.width - 28) + rng.nextRange(-2.4, 2.4),
        phase: rng.nextRange(0, Math.PI * 2),
        colour: rng.pick(club.crowdColours),
        skin: rng.pick(['#f2c79b', '#d9a06b', '#a96b3f', '#7a4a28', '#f7dcbc']),
        scarf: rng.chance(0.2),
        flag: rng.chance(0.035),
      });
    }
  }
  return people;
}

export function buildGrassSpeckles(rng) {
  const speckles = [];
  for (let i = 0; i < 700; i++) {
    speckles.push({
      x: rng.nextRange(-HALF_LENGTH, HALF_LENGTH),
      y: rng.nextRange(-HALF_WIDTH, HALF_WIDTH),
      shade: rng.nextRange(-0.06, 0.07),
      size: rng.nextRange(1, 2.4),
    });
  }
  return speckles;
}

function drawNightSky(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, SCREEN.horizon + 30);
  grad.addColorStop(0, '#050a20');
  grad.addColorStop(0.7, '#0d1838');
  grad.addColorStop(1, '#16245c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.horizon + 30);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 46; i++) {
    const sx = (i * 173) % SCREEN.width;
    const sy = 8 + ((i * 61) % 70);
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  for (const fx of [110, 640, 1170]) {
    const glow = ctx.createRadialGradient(fx, 52, 6, fx, 52, 210);
    glow.addColorStop(0, 'rgba(255,246,200,0.55)');
    glow.addColorStop(0.3, 'rgba(255,246,200,0.14)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 220, -60, 440, 300);
    ctx.fillStyle = '#101c42';
    ctx.fillRect(fx - 26, 30, 52, 26);
    ctx.fillStyle = '#fff8d6';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) ctx.fillRect(fx - 21 + c * 9, 35 + r * 7, 6, 4.4);
    ctx.strokeStyle = '#2a3a6e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx, 56);
    ctx.lineTo(fx, 96);
    ctx.stroke();
  }
}

function drawBowl(ctx, crowd, clubs, field, time, excitement) {
  const top = 78;
  const bottom = SCREEN.horizon - 6;
  ctx.fillStyle = '#131f46';
  ctx.fillRect(0, top, SCREEN.width, bottom - top);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(0, top, SCREEN.width, 3);
  for (let tier = 0; tier < 3; tier++) {
    const y = top + 18 + tier * ((bottom - top - 22) / 3);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y + ((bottom - top - 22) / 3) - 4, SCREEN.width, 4);
  }
  for (const person of crowd) {
    const rowY = top + 16 + person.row * ((bottom - top - 24) / 8);
    const size = 3.4 + person.row * 0.55;
    const wave = crowdWaveHeight(field, person.x);
    const bounce = Math.sin(time * 3.4 + person.phase) * (0.5 + excitement * 1.9) + wave * -6;
    const y = rowY + bounce;
    ctx.fillStyle = person.colour;
    ctx.fillRect(person.x - size * 0.55, y, size * 1.1, size * 1.35);
    ctx.fillStyle = person.skin;
    ctx.beginPath();
    ctx.arc(person.x, y - size * 0.42, size * 0.5, 0, Math.PI * 2);
    ctx.fill();
    if (person.scarf && excitement > 0.22) {
      ctx.strokeStyle = person.colour;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(person.x - size, y - size * 1.1);
      ctx.lineTo(person.x + size, y - size * 1.1);
      ctx.stroke();
    }
    if (person.flag) {
      ctx.strokeStyle = '#dfe6ff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(person.x + size * 0.6, y);
      ctx.lineTo(person.x + size * 0.6, y - size * 2.6);
      ctx.stroke();
      ctx.fillStyle = person.colour;
      ctx.beginPath();
      ctx.moveTo(person.x + size * 0.6, y - size * 2.6);
      ctx.lineTo(person.x + size * 2.1, y - size * 2.1);
      ctx.lineTo(person.x + size * 0.6, y - size * 1.6);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const [club, cx, colour] of [[clubs[0], SCREEN.width * 0.25, '#ffd23f'], [clubs[1], SCREEN.width * 0.75, '#bcd6ff']]) {
    const label = club.name.toUpperCase();
    const w = ctx.measureText(label).width + 30;
    ctx.fillStyle = 'rgba(6,10,28,0.92)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, 88, w, 26, 6);
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.fillText(label, cx, 107);
  }
  ctx.fillStyle = 'rgba(255,210,63,0.95)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('★ LANTERN CUP FINAL ★', SCREEN.width / 2, 107);
}

const BOARD_WORDS = ['EMBERFALL DERBY', 'LANTERN CUP', 'KESTREL COLA', 'NORTHVALE BANK', 'EMBERLINE TYRES', 'FLOODLIT FOOTBALL'];

function drawFarBoards(ctx, time) {
  const offset = Math.floor(time / 4) % BOARD_WORDS.length;
  const segments = 8;
  for (let i = 0; i < segments; i++) {
    const x0 = -HALF_LENGTH - 4 + (i / segments) * (PITCH.length + 8);
    const x1 = -HALF_LENGTH - 4 + ((i + 1) / segments) * (PITCH.length + 8);
    const a = project(x0, -HALF_WIDTH - 2.2, 0);
    const b = project(x1, -HALF_WIDTH - 2.2, 0);
    if (b.x < -60 || a.x > SCREEN.width + 60) continue;
    const h = 15 * a.scale;
    ctx.fillStyle = i % 2 === 0 ? '#0d2a63' : '#66091a';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - h);
    ctx.lineTo(b.x, b.y - h);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(a.x, a.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(7, 10 * a.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(BOARD_WORDS[(offset + i) % BOARD_WORDS.length], (a.x + b.x) / 2, a.y - h * 0.32);
  }
}

function traceWorldLine(ctx, points) {
  ctx.beginPath();
  points.forEach((pt, i) => {
    const p = project(pt.x, pt.y, 0);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
}

function drawGrassAndMarkings(ctx, speckles) {
  ctx.fillStyle = '#1d7a33';
  ctx.fillRect(0, SCREEN.horizon - 4, SCREEN.width, SCREEN.height - SCREEN.horizon + 4);
  const stripes = 16;
  for (let i = 0; i < stripes; i++) {
    const x0 = -HALF_LENGTH + (i / stripes) * PITCH.length;
    const x1 = -HALF_LENGTH + ((i + 1) / stripes) * PITCH.length;
    const far0 = project(x0, -HALF_WIDTH - 5, 0);
    const far1 = project(x1, -HALF_WIDTH - 5, 0);
    const near0 = project(x0, HALF_WIDTH + 5, 0);
    const near1 = project(x1, HALF_WIDTH + 5, 0);
    ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#279544';
    ctx.beginPath();
    ctx.moveTo(far0.x, far0.y);
    ctx.lineTo(far1.x, far1.y);
    ctx.lineTo(near1.x, near1.y);
    ctx.lineTo(near0.x, near0.y);
    ctx.closePath();
    ctx.fill();
  }
  const sheen = ctx.createLinearGradient(0, SCREEN.horizon, 0, SCREEN.height);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, SCREEN.horizon - 4, SCREEN.width, SCREEN.height - SCREEN.horizon + 4);
  for (const speckle of speckles) {
    const p = project(speckle.x, speckle.y, 0);
    if (p.x < -4 || p.x > SCREEN.width + 4) continue;
    ctx.fillStyle = speckle.shade > 0 ? `rgba(255,255,255,${speckle.shade})` : `rgba(0,0,0,${-speckle.shade})`;
    ctx.fillRect(p.x, p.y, speckle.size * p.scale, speckle.size * p.scale * 0.6);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.6;
  const outline = [];
  for (let x = -HALF_LENGTH; x <= HALF_LENGTH; x += 7) outline.push({ x, y: -HALF_WIDTH });
  for (let y = -HALF_WIDTH; y <= HALF_WIDTH; y += 7) outline.push({ x: HALF_LENGTH, y });
  for (let x = HALF_LENGTH; x >= -HALF_LENGTH; x -= 7) outline.push({ x, y: HALF_WIDTH });
  for (let y = HALF_WIDTH; y >= -HALF_WIDTH; y -= 7) outline.push({ x: -HALF_LENGTH, y });
  outline.push(outline[0]);
  traceWorldLine(ctx, outline);
  const halfway = [];
  for (let y = -HALF_WIDTH; y <= HALF_WIDTH; y += 4) halfway.push({ x: 0, y });
  traceWorldLine(ctx, halfway);
  const circle = [];
  for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.22) circle.push({ x: Math.cos(a) * PITCH.centreCircle, y: Math.sin(a) * PITCH.centreCircle });
  traceWorldLine(ctx, circle);
  const spot = project(0, 0, 0);
  ctx.beginPath();
  ctx.arc(spot.x, spot.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  for (const sideSign of [-1, 1]) {
    const gx = sideSign * HALF_LENGTH;
    const box = [
      { x: gx, y: -PITCH.boxWidth / 2 },
      { x: gx - sideSign * PITCH.boxDepth, y: -PITCH.boxWidth / 2 },
      { x: gx - sideSign * PITCH.boxDepth, y: PITCH.boxWidth / 2 },
      { x: gx, y: PITCH.boxWidth / 2 },
    ];
    traceWorldLine(ctx, box);
    const six = [
      { x: gx, y: -PITCH.sixYardWidth / 2 },
      { x: gx - sideSign * PITCH.sixYardDepth, y: -PITCH.sixYardWidth / 2 },
      { x: gx - sideSign * PITCH.sixYardDepth, y: PITCH.sixYardWidth / 2 },
      { x: gx, y: PITCH.sixYardWidth / 2 },
    ];
    traceWorldLine(ctx, six);
    const pen = project(gx - sideSign * PITCH.penaltySpot, 0, 0);
    ctx.beginPath();
    ctx.arc(pen.x, pen.y, 3, 0, Math.PI * 2);
    ctx.fill();
    const arc = [];
    for (let a = -0.95; a <= 0.95; a += 0.16) {
      arc.push({ x: gx - sideSign * PITCH.penaltySpot - sideSign * Math.cos(a) * PITCH.centreCircle, y: Math.sin(a) * PITCH.centreCircle });
    }
    traceWorldLine(ctx, arc);
  }
  for (const [cx, cy] of [[-HALF_LENGTH, -HALF_WIDTH], [HALF_LENGTH, -HALF_WIDTH], [-HALF_LENGTH, HALF_WIDTH], [HALF_LENGTH, HALF_WIDTH]]) {
    const c = project(cx, cy, 0);
    const h = 20 * c.scale;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x, c.y - h);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - h);
    ctx.lineTo(c.x + (cx < 0 ? 10 * c.scale : -10 * c.scale), c.y - h + 4 * c.scale);
    ctx.lineTo(c.x, c.y - h + 8 * c.scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.6;
  }
}

function drawGoal(ctx, sideSign, field) {
  const { nearPost, farPost, barHeightPx } = goalScreenGeometry(sideSign);
  if (nearPost.x < -140 && farPost.x < -140) return;
  if (nearPost.x > SCREEN.width + 140 && farPost.x > SCREEN.width + 140) return;
  const depthPx = 30 * depthScale(0) * (sideSign > 0 ? 1 : -1);
  const ripple = field.netRipple.sideSign === sideSign ? Math.sin(field.netRipple.age * 20) * 4 * field.netRipple.strength : 0;
  const backNear = { x: nearPost.x + depthPx + ripple, y: nearPost.y - 6 };
  const backFar = { x: farPost.x + depthPx + ripple, y: farPost.y - 6 };
  ctx.fillStyle = 'rgba(235,245,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(farPost.x, farPost.y - barHeightPx);
  ctx.lineTo(nearPost.x, nearPost.y - barHeightPx);
  ctx.lineTo(backNear.x, backNear.y - barHeightPx * 0.82);
  ctx.lineTo(backFar.x, backFar.y - barHeightPx * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(nearPost.x, nearPost.y);
  ctx.lineTo(nearPost.x, nearPost.y - barHeightPx);
  ctx.lineTo(backNear.x, backNear.y - barHeightPx * 0.82);
  ctx.lineTo(backNear.x, backNear.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,245,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const f = i / 6;
    ctx.beginPath();
    ctx.moveTo(farPost.x + (nearPost.x - farPost.x) * f, farPost.y + (nearPost.y - farPost.y) * f - barHeightPx);
    ctx.lineTo(backFar.x + (backNear.x - backFar.x) * f, backFar.y + (backNear.y - backFar.y) * f - barHeightPx * 0.82);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(farPost.x, farPost.y - barHeightPx * f);
    ctx.lineTo(nearPost.x, nearPost.y - barHeightPx * f);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, 4.6 * depthScale(0));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(farPost.x, farPost.y);
  ctx.lineTo(farPost.x, farPost.y - barHeightPx);
  ctx.lineTo(nearPost.x, nearPost.y - barHeightPx);
  ctx.lineTo(nearPost.x, nearPost.y);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(farPost.x, farPost.y - barHeightPx);
  ctx.lineTo(backFar.x, backFar.y - barHeightPx * 0.82);
  ctx.moveTo(nearPost.x, nearPost.y - barHeightPx);
  ctx.lineTo(backNear.x, backNear.y - barHeightPx * 0.82);
  ctx.stroke();
}

export function drawStadium(ctx, scene) {
  drawNightSky(ctx);
  drawBowl(ctx, scene.crowd, scene.clubs, scene.field, scene.time, scene.excitement);
  drawFarBoards(ctx, scene.time);
  drawGrassAndMarkings(ctx, scene.speckles);
  drawGoal(ctx, -1, scene.field);
  drawGoal(ctx, 1, scene.field);
}

export function drawNearBoards(ctx, time) {
  const offset = Math.floor(time / 4) % BOARD_WORDS.length;
  ctx.fillStyle = 'rgba(5,8,22,0.92)';
  ctx.fillRect(0, SCREEN.height - 26, SCREEN.width, 26);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ffd23f' : '#ffffff';
    ctx.fillText(BOARD_WORDS[(offset + i + 2) % BOARD_WORDS.length], SCREEN.width * (0.125 + i * 0.25), SCREEN.height - 9);
  }
}
