// Kestrel Derby — everything the eye sees: a dusk stadium with a
// striped, fully marked pitch, netted goals, readable kits, a crowd
// that jumps when the ball crosses the line, and the scoreboard.

import { CLUBS, PITCH, VIEW } from './config.js';
import { goalMouthAt } from './ball.js';
import { makeRng, clamp } from './rng.js';

// Menu button rectangles, shared with the input hit-test in main.js.
export const MENU_LAYOUT = {
  difficulty: [
    { key: 'amateur', label: 'Amateur', x: 400, y: 356, w: 150, h: 44 },
    { key: 'pro', label: 'Pro', x: 565, y: 356, w: 150, h: 44 },
    { key: 'legend', label: 'Legend', x: 730, y: 356, w: 150, h: 44 },
  ],
  length: [
    { seconds: 120, label: 'Quick · 2 min', x: 400, y: 446, w: 150, h: 44 },
    { seconds: 240, label: 'Classic · 4 min', x: 565, y: 446, w: 150, h: 44 },
    { seconds: 360, label: 'Full · 6 min', x: 730, y: 446, w: 150, h: 44 },
  ],
  play: { x: 515, y: 530, w: 250, h: 58 },
};

const crowdRng = makeRng(4242);
const CROWD = [];
for (let i = 0; i < 1500; i++) {
  const top = i % 2 === 0;
  CROWD.push({
    x: crowdRng.range(6, VIEW.width - 6),
    y: top ? crowdRng.range(8, 62) : crowdRng.range(658, 712),
    phase: crowdRng.range(0, Math.PI * 2),
    color: crowdRng.pick(['#e8e3d8', '#c62f3b', '#14707e', '#f2b134', '#5b7fa6', '#d8c9a3', '#8a8f98', '#e07a5f']),
    r: crowdRng.range(2.2, 3.4),
  });
}
const GRASS_SPECKS = [];
for (let i = 0; i < 500; i++) {
  GRASS_SPECKS.push({ x: crowdRng.range(PITCH.left, PITCH.right), y: crowdRng.range(PITCH.top, PITCH.bottom), a: crowdRng.range(0.03, 0.09) });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStadium(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1d2440');
  sky.addColorStop(0.5, '#2c3358');
  sky.addColorStop(1, '#1a2038');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow in the corners.
  for (const [fx, fy] of [[60, 30], [1220, 30], [60, 690], [1220, 690]]) {
    const glow = ctx.createRadialGradient(fx, fy, 4, fx, fy, 190);
    glow.addColorStop(0, 'rgba(255,244,200,0.5)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 190, fy - 190, 380, 380);
  }
  drawCrowd(ctx, state);
  drawBoards(ctx);
}

function drawCrowd(ctx, state) {
  ctx.fillStyle = '#232a4a';
  ctx.fillRect(0, 0, VIEW.width, 70);
  ctx.fillRect(0, 650, VIEW.width, 70);
  const excite = state ? state.crowdExcite : 0.3;
  const t = state ? state.time : 0;
  for (const fan of CROWD) {
    const jump = Math.abs(Math.sin(t * 5 + fan.phase)) * excite * 4;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL ATHLETIC', 320, 24);
  ctx.fillText('HARBORLINE ROVERS', 960, 24);
}

function drawBoards(ctx) {
  const ads = [
    { text: 'KESTREL COLA', bg: '#7a1f28', fg: '#ffd9a0' },
    { text: 'NORTHVALE BANK', bg: '#0c3a44', fg: '#bfeef2' },
    { text: 'DERBY DAY', bg: '#2c3358', fg: '#ffffff' },
    { text: 'EMBERLINE TYRES', bg: '#3d2c12', fg: '#ffd94d' },
  ];
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  let i = 0;
  for (let x = PITCH.left; x < PITCH.right; x += 182) {
    const ad = ads[i % ads.length];
    ctx.fillStyle = ad.bg;
    ctx.fillRect(x, PITCH.top - 14, 178, 12);
    ctx.fillStyle = ad.fg;
    ctx.fillText(ad.text, x + 89, PITCH.top - 4);
    const ad2 = ads[(i + 2) % ads.length];
    ctx.fillStyle = ad2.bg;
    ctx.fillRect(x, PITCH.bottom + 2, 178, 12);
    ctx.fillStyle = ad2.fg;
    ctx.fillText(ad2.text, x + 89, PITCH.bottom + 12);
    i += 1;
  }
}

export function drawPitch(ctx) {
  const stripes = 14;
  const stripeW = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379145';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.fillStyle = '#2f7d3c';
  for (const s of GRASS_SPECKS) {
    ctx.globalAlpha = s.a;
    ctx.fillRect(s.x, s.y, 3, 2);
  }
  ctx.globalAlpha = 1;

  const cy = (PITCH.top + PITCH.bottom) / 2;
  const cx = (PITCH.left + PITCH.right) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.top);
  ctx.lineTo(cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, PITCH.centreRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.left : PITCH.right;
    const bx = side < 0 ? gx : gx - PITCH.boxWidth;
    ctx.strokeRect(bx, cy - PITCH.boxHeight / 2, PITCH.boxWidth, PITCH.boxHeight);
    const sx = side < 0 ? gx : gx - PITCH.sixWidth;
    ctx.strokeRect(sx, cy - PITCH.sixHeight / 2, PITCH.sixWidth, PITCH.sixHeight);
    ctx.beginPath();
    ctx.arc(gx + (side < 0 ? 104 : -104), cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + (side < 0 ? 104 : -104), cy, 62, side < 0 ? -0.95 : Math.PI - 0.95, side < 0 ? 0.95 : Math.PI + 0.95);
    ctx.stroke();
    drawGoal(ctx, side);
  }
  // Corner arcs.
  for (const [x, y, a0] of [[PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, Math.PI / 2], [PITCH.right, PITCH.bottom, Math.PI], [PITCH.left, PITCH.bottom, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(x, y, 12, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const mouth = goalMouthAt(side);
  const backX = side < 0 ? mouth.x - PITCH.goalDepth : mouth.x + PITCH.goalDepth;
  // Net box.
  ctx.fillStyle = 'rgba(240,248,255,0.16)';
  ctx.fillRect(Math.min(mouth.x, backX), mouth.top, PITCH.goalDepth, PITCH.goalMouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const x = mouth.x + (backX - mouth.x) * (i / 5);
    ctx.beginPath();
    ctx.moveTo(x, mouth.top);
    ctx.lineTo(x, mouth.bottom);
    ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    const y = mouth.top + (PITCH.goalMouth * i) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.min(mouth.x, backX), y);
    ctx.lineTo(Math.max(mouth.x, backX), y);
    ctx.stroke();
  }
  // Posts and bar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mouth.x, mouth.top);
  ctx.lineTo(backX, mouth.top);
  ctx.lineTo(backX, mouth.bottom);
  ctx.lineTo(mouth.x, mouth.bottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const py of [mouth.top, mouth.bottom]) {
    ctx.beginPath();
    ctx.arc(mouth.x, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlayer(ctx, player, state) {
  const club = CLUBS[player.club];
  const isKeeper = player.role === 'GK';
  const hop = player.celebrate > 0 ? Math.abs(Math.sin(state.time * 9 + player.slot)) * 6 : 0;
  const x = player.x;
  const y = player.y - hop;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 9, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled ring.
  if (state.controlled === player && state.phase === 'play') {
    const pulse = 15 + Math.sin(state.time * 6) * 2;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 8, pulse, pulse * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Legs in stride.
  const stride = Math.sin(player.runPhase) * (player.sprinting ? 7 : 5);
  ctx.strokeStyle = club.socks;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 3, y + 5);
  ctx.lineTo(x - 3 + stride * 0.5, y + 12);
  ctx.moveTo(x + 3, y + 5);
  ctx.lineTo(x + 3 - stride * 0.5, y + 12);
  ctx.stroke();
  // Shorts and shirt.
  ctx.fillStyle = club.shorts;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isKeeper ? club.keeper : club.shirt;
  ctx.beginPath();
  ctx.arc(x, y - 2, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isKeeper ? '#8a5a00' : club.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Trim stripe across the chest.
  ctx.strokeStyle = isKeeper ? '#5c3d00' : club.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 4);
  ctx.lineTo(x + 8, y - 4);
  ctx.stroke();
  // Arms: up in celebration, swinging in a run.
  ctx.strokeStyle = isKeeper ? club.keeper : club.shirt;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  if (player.celebrate > 0) {
    ctx.moveTo(x - 8, y - 4);
    ctx.lineTo(x - 13, y - 14);
    ctx.moveTo(x + 8, y - 4);
    ctx.lineTo(x + 13, y - 14);
  } else {
    ctx.moveTo(x - 9, y - 2);
    ctx.lineTo(x - 12, y + 4 + stride * 0.4);
    ctx.moveTo(x + 9, y - 2);
    ctx.lineTo(x + 12, y + 4 - stride * 0.4);
  }
  ctx.stroke();
  // Head and hair.
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(x, y - 11, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(x, y - 12.5, 5.4, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  // Shirt number, readable at speed.
  ctx.fillStyle = isKeeper ? '#3a2a00' : '#ffffff';
  ctx.font = '800 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), x, y + 1);
  // Facing tick.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x + Math.cos(player.facing) * 13, y + Math.sin(player.facing) * 13, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBall(ctx, ball) {
  const lift = ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + lift * 0.3, ball.y + 4 + lift * 0.45, 7 - clamp(lift / 30, 0, 3), 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = 7 + lift / 26;
  const bx = ball.x;
  const by = ball.y - lift * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#22303c';
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

export function formatClock(clock) {
  const minutes = Math.floor(clock);
  const seconds = Math.floor((clock - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, state) {
  const x = 16;
  const y = 76;
  roundRect(ctx, x, y, 330, 52, 10);
  ctx.fillStyle = 'rgba(12,16,32,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Club chips.
  ctx.fillStyle = CLUBS[0].shirt;
  roundRect(ctx, x + 10, y + 9, 52, 34, 6);
  ctx.fill();
  ctx.fillStyle = CLUBS[1].shirt;
  roundRect(ctx, x + 128, y + 9, 52, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(CLUBS[0].short, x + 36, y + 33);
  ctx.fillText(CLUBS[1].short, x + 154, y + 33);
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, x + 95, y + 36);
  // Clock.
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(formatClock(state.clock), x + 232, y + 30);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#cdd6f4';
  const label = state.phase === 'fulltime' ? 'FULL-TIME' : state.phase === 'halftime' ? 'HALF-TIME' : state.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(label, x + 232, y + 46);
  ctx.fillStyle = '#8fa3d9';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillText('DERBY DAY', x + 295, y + 46);
  // Stamina of the controlled player.
  if (state.controlled && state.phase !== 'fulltime') {
    const sx = x;
    const sy = y + 60;
    roundRect(ctx, sx, sy, 180, 16, 6);
    ctx.fillStyle = 'rgba(12,16,32,0.8)';
    ctx.fill();
    const stam = clamp(state.controlled.stamina, 0, 1);
    ctx.fillStyle = stam > 0.35 ? '#7ac74f' : '#e07a5f';
    roundRect(ctx, sx + 3, sy + 3, 174 * stam, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`STAMINA · ${state.controlled.role} #${state.controlled.number}`, sx + 6, sy + 27);
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const big = state.banner.text === 'GOAL!';
  const bannerY = big ? 300 : 188; // kickoff and restart banners sit high so the ball stays visible
  ctx.fillStyle = big ? 'rgba(140,20,30,0.88)' : 'rgba(12,16,32,0.85)';
  roundRect(ctx, 390, bannerY, 500, state.banner.sub ? 104 : 76, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${big ? 58 : 40}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(state.banner.text, 640, bannerY + 56);
  if (state.banner.sub) {
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(state.banner.sub, 640, bannerY + 88);
  }
}

function drawPowerBar(ctx, state) {
  if (state.charge <= 0) return;
  const w = 280;
  const x = 640 - w / 2;
  const y = 668;
  roundRect(ctx, x - 4, y - 18, w + 8, 30, 8);
  ctx.fillStyle = 'rgba(12,16,32,0.85)';
  ctx.fill();
  ctx.fillStyle = state.charge > 0.82 ? '#e07a5f' : '#ffd94d';
  roundRect(ctx, x, y - 10, w * state.charge, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER', 640, y + 8);
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin);
    ctx.fillStyle = c.color;
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawFullTimePanel(ctx, state) {
  const winner = state.score[0] === state.score[1] ? 'A DERBY DRAWN' : state.score[0] > state.score[1] ? 'KESTREL ATHLETIC WIN THE DERBY' : 'HARBORLINE ROVERS WIN THE DERBY';
  roundRect(ctx, 340, 188, 600, 380, 18);
  ctx.fillStyle = 'rgba(10,14,30,0.94)';
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', 640, 244);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`${CLUBS[0].short} ${state.score[0]} – ${state.score[1]} ${CLUBS[1].short}`, 640, 296);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(winner, 640, 328);
  const rows = [
    ['Shots', state.stats[0].shots, state.stats[1].shots],
    ['On target', state.stats[0].onTarget, state.stats[1].onTarget],
    ['Passes', state.stats[0].passes, state.stats[1].passes],
    ['Corners', state.stats[0].corners, state.stats[1].corners],
    ['Fouls', state.stats[0].fouls, state.stats[1].fouls],
  ];
  const totalPoss = Math.max(1, state.stats[0].possession + state.stats[1].possession);
  rows.push(['Possession', `${Math.round((state.stats[0].possession / totalPoss) * 100)}%`, `${Math.round((state.stats[1].possession / totalPoss) * 100)}%`]);
  ctx.font = '700 17px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const y = 362 + i * 26;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), 560, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa3d9';
    ctx.fillText(row[0], 640, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(row[2]), 720, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cdd6f4';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Press R or click PLAY AGAIN for the return fixture', 640, 508);
  roundRect(ctx, 540, 518, 200, 40, 10);
  ctx.fillStyle = '#c62f3b';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN', 640, 544);
}

export const PLAY_AGAIN_RECT = { x: 540, y: 518, w: 200, h: 40 };

export function drawMenu(ctx, menu, state) {
  ctx.fillStyle = 'rgba(8,10,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 330, 120, 620, 510, 20);
  ctx.fillStyle = 'rgba(12,16,36,0.96)';
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('KESTREL DERBY', 640, 196);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('Kestrel Athletic vs Harborline Rovers · 90 minutes, one trophy', 640, 230);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#cdd6f4';
  ctx.fillText('Shape the move: pass, press, sprint — then strike it rising.', 640, 258);
  ctx.fillStyle = '#8fa3d9';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('DIFFICULTY', 640, 344);
  ctx.fillText('MATCH LENGTH', 640, 434);
  for (const b of MENU_LAYOUT.difficulty) drawMenuButton(ctx, b, menu.difficulty === b.key);
  for (const b of MENU_LAYOUT.length) drawMenuButton(ctx, b, menu.matchSeconds === b.seconds);
  roundRect(ctx, MENU_LAYOUT.play.x, MENU_LAYOUT.play.y, MENU_LAYOUT.play.w, MENU_LAYOUT.play.h, 12);
  ctx.fillStyle = '#c62f3b';
  ctx.fill();
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('KICK OFF', 640, 568);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#aebbe8';
  ctx.fillText('WASD / arrows move · Shift sprint · X pass or tackle · E through ball', 640, 612);
  ctx.fillText('Hold Space to charge a shot, release to strike · mouse aims · C switch · P pause', 640, 632);
  void state;
}

function drawMenuButton(ctx, b, selected) {
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fillStyle = selected ? '#c62f3b' : '#232a4a';
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffd94d' : '#5b6fa6';
  ctx.lineWidth = selected ? 3 : 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + 28);
}

export function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(12,16,32,0.78)';
  roundRect(ctx, 856, 76, 408, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#cdd6f4';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Shift sprint · X pass/tackle · E through', 868, 96);
  ctx.fillText('Hold Space: shot power · mouse aims · C switch · P pause', 868, 114);
}

export function renderMatch(ctx, state, menu, paused) {
  drawStadium(ctx, state);
  drawPitch(ctx);
  const sorted = [...state.teams[0], ...state.teams[1]].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, state);
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawControlsHint(ctx);
  drawPowerBar(ctx, state);
  if (state.phase === 'fulltime') drawFullTimePanel(ctx, state);
  else drawBanner(ctx, state);
  if (menu) drawMenu(ctx, menu, state);
  if (paused && !menu) {
    ctx.fillStyle = 'rgba(8,10,24,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 350);
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('P resumes · R restarts the match · M toggles sound', 640, 386);
  }
}
