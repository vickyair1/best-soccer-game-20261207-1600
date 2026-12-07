// render-pitch.js — the stadium at night: tiered stands full of people, banners
// for both clubs, LED boards, floodlight glow, striped grass with worn patches,
// crisp markings and nets that ripple when a goal goes in.

import { PITCH, HALF_LENGTH, HALF_WIDTH, markingLines } from './pitch.js';
import { crowdWaveHeight } from './particles.js';

export const VIEW = {
  width: 1280,
  height: 720,
  pitchX: 84,
  pitchY: 98,
  pitchW: 1112,
  pitchH: 522,
};

export function worldToPixel(x, y) {
  return {
    x: VIEW.pitchX + ((x + HALF_LENGTH) / PITCH.length) * VIEW.pitchW,
    y: VIEW.pitchY + ((y + HALF_WIDTH) / PITCH.width) * VIEW.pitchH,
  };
}

export function pixelToWorld(px, py) {
  return {
    x: ((px - VIEW.pitchX) / VIEW.pitchW) * PITCH.length - HALF_LENGTH,
    y: ((py - VIEW.pitchY) / VIEW.pitchH) * PITCH.width - HALF_WIDTH,
  };
}

export const SCALE_X = VIEW.pitchW / PITCH.length;
export const SCALE_Y = VIEW.pitchH / PITCH.width;

export function buildCrowd(rng, clubs) {
  const people = [];
  const rows = 7;
  for (const stand of ['north', 'south']) {
    for (let row = 0; row < rows; row++) {
      const count = 150;
      for (let i = 0; i < count; i++) {
        const club = rng.chance(0.72) ? clubs[stand === 'north' ? 0 : 1] : clubs[stand === 'north' ? 1 : 0];
        people.push({
          stand,
          row,
          x: 30 + (i / count) * (VIEW.width - 60) + rng.nextRange(-2, 2),
          phase: rng.nextRange(0, Math.PI * 2),
          colour: rng.pick(club.crowdColours),
          skin: rng.pick(['#f2c79b', '#d9a06b', '#a96b3f', '#7a4a28', '#f7dcbc']),
          scarf: rng.chance(0.16),
        });
      }
    }
  }
  return people;
}

export function buildGrassSpeckles(rng) {
  const speckles = [];
  for (let i = 0; i < 900; i++) {
    speckles.push({
      x: rng.nextRange(-HALF_LENGTH, HALF_LENGTH),
      y: rng.nextRange(-HALF_WIDTH, HALF_WIDTH),
      shade: rng.nextRange(-0.05, 0.06),
      size: rng.nextRange(1, 2.6),
    });
  }
  return speckles;
}

function drawSkyAndGlow(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#0a1230');
  gradient.addColorStop(0.5, '#101c42');
  gradient.addColorStop(1, '#0a1230');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const [fx, fy] of [[60, 30], [1220, 30], [60, 690], [1220, 690]]) {
    const glow = ctx.createRadialGradient(fx, fy, 4, fx, fy, 190);
    glow.addColorStop(0, 'rgba(255,244,190,0.5)');
    glow.addColorStop(0.25, 'rgba(255,244,190,0.16)');
    glow.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 200, fy - 200, 400, 400);
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath();
    ctx.arc(fx, fy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawStands(ctx, crowd, clubs, field, time, excitement) {
  for (const stand of ['north', 'south']) {
    const baseY = stand === 'north' ? 8 : VIEW.height - 66;
    ctx.fillStyle = stand === 'north' ? '#18224a' : '#141e40';
    ctx.fillRect(0, baseY, VIEW.width, 58);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, stand === 'north' ? baseY + 56 : baseY, VIEW.width, 2);
    for (const person of crowd) {
      if (person.stand !== stand) continue;
      const rowY = stand === 'north' ? baseY + 8 + person.row * 7.4 : baseY + 48 - person.row * 7.4;
      const wave = crowdWaveHeight(field, person.x);
      const bounce = Math.sin(time * 3 + person.phase) * (0.5 + excitement * 1.6) + wave * -5;
      const y = rowY + bounce;
      ctx.fillStyle = person.colour;
      ctx.fillRect(person.x - 2.1, y, 4.2, 5.2);
      ctx.fillStyle = person.skin;
      ctx.beginPath();
      ctx.arc(person.x, y - 1.6, 1.9, 0, Math.PI * 2);
      ctx.fill();
      if (person.scarf && excitement > 0.25) {
        ctx.strokeStyle = person.colour;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(person.x - 3.4, y - 3.4);
        ctx.lineTo(person.x + 3.4, y - 3.4);
        ctx.stroke();
      }
    }
  }
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const [club, cx, colour] of [[clubs[0], VIEW.width * 0.27, 'rgba(255,210,63,0.95)'], [clubs[1], VIEW.width * 0.73, 'rgba(188,214,255,0.95)']]) {
    const label = club.name.toUpperCase();
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(8,14,34,0.88)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, 12, w, 21, 5);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.fillText(label, cx, 27);
  }
}

const BOARD_MESSAGES = ['EMBERFALL DERBY', 'LANTERN CUP', 'NORTHVALE BANK', 'EMBERLINE TYRES', 'FLOODLIT FOOTBALL', 'KESTREL COLA'];

function drawBoards(ctx, time) {
  const messages = [];
  const offset = Math.floor(time / 3.5) % BOARD_MESSAGES.length;
  for (let i = 0; i < 6; i++) messages.push(BOARD_MESSAGES[(offset + i) % BOARD_MESSAGES.length]);
  const boardW = VIEW.width / 6;
  for (const y of [VIEW.pitchY - 17, VIEW.pitchY + VIEW.pitchH + 4]) {
    messages.forEach((message, index) => {
      ctx.fillStyle = index % 2 === 0 ? '#0e2a5c' : '#5c0a18';
      ctx.fillRect(index * boardW + 2, y, boardW - 4, 13);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(message, index * boardW + boardW / 2, y + 10);
    });
  }
}

function drawGrass(ctx, speckles) {
  const stripes = 14;
  const stripeW = VIEW.pitchW / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3e';
    ctx.fillRect(VIEW.pitchX + i * stripeW, VIEW.pitchY, stripeW + 1, VIEW.pitchH);
  }
  for (const speckle of speckles) {
    const p = worldToPixel(speckle.x, speckle.y);
    ctx.fillStyle = speckle.shade > 0 ? `rgba(255,255,255,${speckle.shade})` : `rgba(0,0,0,${-speckle.shade})`;
    ctx.fillRect(p.x, p.y, speckle.size, speckle.size);
  }
  const worn = ctx.createRadialGradient(VIEW.width / 2, VIEW.pitchY + VIEW.pitchH / 2, 10, VIEW.width / 2, VIEW.pitchY + VIEW.pitchH / 2, 150);
  worn.addColorStop(0, 'rgba(210,190,120,0.13)');
  worn.addColorStop(1, 'rgba(210,190,120,0)');
  ctx.fillStyle = worn;
  ctx.fillRect(VIEW.pitchX, VIEW.pitchY, VIEW.pitchW, VIEW.pitchH);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(VIEW.pitchX, VIEW.pitchY, VIEW.pitchW, VIEW.pitchH);
}

function drawMarkings(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.2;
  const centre = worldToPixel(0, 0);
  ctx.beginPath();
  ctx.moveTo(centre.x, VIEW.pitchY);
  ctx.lineTo(centre.x, VIEW.pitchY + VIEW.pitchH);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, PITCH.centreCircle * SCALE_X, PITCH.centreCircle * SCALE_Y, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const sideSign of [-1, 1]) {
    const goalX = sideSign < 0 ? VIEW.pitchX : VIEW.pitchX + VIEW.pitchW;
    const boxW = PITCH.boxDepth * SCALE_X;
    const boxH = PITCH.boxWidth * SCALE_Y;
    const boxX = sideSign < 0 ? goalX : goalX - boxW;
    ctx.strokeRect(boxX, centre.y - boxH / 2, boxW, boxH);
    const sixW = PITCH.sixYardDepth * SCALE_X;
    const sixH = PITCH.sixYardWidth * SCALE_Y;
    const sixX = sideSign < 0 ? goalX : goalX - sixW;
    ctx.strokeRect(sixX, centre.y - sixH / 2, sixW, sixH);
    const spot = worldToPixel(sideSign * (HALF_LENGTH - PITCH.penaltySpot), 0);
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const arcStart = sideSign < 0 ? -0.93 : Math.PI - 0.93;
    ctx.ellipse(spot.x, spot.y, PITCH.centreCircle * SCALE_X, PITCH.centreCircle * SCALE_Y, 0, arcStart, arcStart + 1.86);
    ctx.stroke();
  }
  for (const [cx, cy] of [[-HALF_LENGTH, -HALF_WIDTH], [HALF_LENGTH, -HALF_WIDTH], [-HALF_LENGTH, HALF_WIDTH], [HALF_LENGTH, HALF_WIDTH]]) {
    const corner = worldToPixel(cx, cy);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(corner.x, corner.y - 12);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y - 12);
    ctx.lineTo(corner.x + (cx < 0 ? 8 : -8), corner.y - 9);
    ctx.lineTo(corner.x, corner.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.2;
  }
  void markingLines;
}

function drawGoals(ctx, field) {
  for (const sideSign of [-1, 1]) {
    const goalLineX = sideSign < 0 ? VIEW.pitchX : VIEW.pitchX + VIEW.pitchW;
    const depthPx = PITCH.goalDepth * SCALE_X;
    const netX = sideSign < 0 ? goalLineX - depthPx : goalLineX;
    const mouthH = PITCH.goalWidth * SCALE_Y;
    const mouthY = VIEW.pitchY + VIEW.pitchH / 2 - mouthH / 2;
    const ripple = field.netRipple.sideSign === sideSign ? Math.sin(field.netRipple.age * 18) * 3.2 * field.netRipple.strength : 0;
    ctx.fillStyle = 'rgba(240,248,255,0.16)';
    ctx.fillRect(netX + ripple * sideSign, mouthY, depthPx, mouthH);
    ctx.strokeStyle = 'rgba(240,248,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(netX + (depthPx / 5) * i + ripple * sideSign, mouthY);
      ctx.lineTo(netX + (depthPx / 5) * i, mouthY + mouthH);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(netX, mouthY + (mouthH / 6) * i);
      ctx.lineTo(netX + depthPx + ripple * sideSign, mouthY + (mouthH / 6) * i);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(netX, mouthY, depthPx, mouthH);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(goalLineX, mouthY, 3.2, 0, Math.PI * 2);
    ctx.arc(goalLineX, mouthY + mouthH, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawStadium(ctx, scene) {
  drawSkyAndGlow(ctx, scene.time);
  drawStands(ctx, scene.crowd, scene.clubs, scene.field, scene.time, scene.excitement);
  drawBoards(ctx, scene.time);
  drawGrass(ctx, scene.speckles);
  drawMarkings(ctx);
  drawGoals(ctx, scene.field);
}
