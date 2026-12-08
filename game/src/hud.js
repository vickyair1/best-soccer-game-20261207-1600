// hud.js — the broadcast layer: scoreboard bug with clock and half, live xG and
// momentum bar, commentary ticker, the controlled player's card with stamina,
// shot-power gauge, goal banners, tactics panel and the full-time studio panel
// with stats, momentum graph and the cup bracket.

import { VIEW, worldToPixel } from './render-pitch.js';
import { clockLabel, possessionShare } from './match.js';
import { FORMATION_NAMES, MENTALITIES } from './squads.js';
import { staminaLabel } from './players.js';
import { momentumDescription } from './commentary.js';
import { cupBracketLines } from './tournament.js';

function panel(ctx, x, y, w, h, radius) {
  ctx.fillStyle = 'rgba(8,14,34,0.9)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius || 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawScoreboard(ctx, match) {
  const [home, away] = match.teams;
  panel(ctx, 16, 10, 340, 62, 9);
  ctx.textAlign = 'left';
  ctx.fillStyle = home.club.kit.shirt;
  ctx.beginPath();
  ctx.roundRect(24, 18, 58, 28, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(home.club.short, 33, 38);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${home.score} – ${away.score}`, 92, 41);
  ctx.fillStyle = away.club.kit.shirt;
  ctx.beginPath();
  ctx.roundRect(166, 18, 58, 28, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(away.club.short, 175, 38);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(clockLabel(match), 238, 41);
  ctx.fillStyle = '#bcd6ff';
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  const halfText = match.phase === 'fulltime' ? 'FULL-TIME' : match.extraTime ? 'EXTRA TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(halfText, 26, 64);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`xG ${home.stats.xg.toFixed(2)} – ${away.stats.xg.toFixed(2)}`, 128, 64);
  ctx.fillStyle = '#bcd6ff';
  ctx.fillText(match.cupMatch ? 'LANTERN CUP FINAL' : 'EMBERFALL DERBY', 238, 64);
}

export function drawMomentumBar(ctx, match) {
  const x = VIEW.width / 2 - 230;
  const y = VIEW.height - 52;
  panel(ctx, x - 12, y - 20, 484, 44, 8);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bcd6ff';
  ctx.fillText('MOMENTUM', VIEW.width / 2, y - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y + 2, 460, 9, 4);
  ctx.fill();
  const centre = x + 230;
  const fill = match.momentum * 228;
  ctx.fillStyle = fill >= 0 ? match.teams[0].club.kit.shirt : match.teams[1].club.kit.shirt;
  ctx.beginPath();
  ctx.roundRect(Math.min(centre, centre + fill), y + 2, Math.abs(fill), 9, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(centre - 1, y, 2, 13);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#e8efff';
  ctx.fillText(momentumDescription(match.momentum, match), VIEW.width / 2, y + 22);
}

export function drawCommentaryTicker(ctx, line) {
  if (!line) return;
  panel(ctx, VIEW.width / 2 - 330, VIEW.height - 96, 660, 30, 8);
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, VIEW.width / 2, VIEW.height - 76, 640);
}

export function drawPlayerCard(ctx, player, kit) {
  if (!player) return;
  panel(ctx, 18, VIEW.height - 104, 250, 84, 8);
  ctx.textAlign = 'left';
  ctx.fillStyle = kit.shirt;
  ctx.beginPath();
  ctx.roundRect(28, VIEW.height - 94, 34, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.shirt), 45, VIEW.height - 73);
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(player.name, 72, VIEW.height - 80);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#bcd6ff';
  ctx.fillText(`${player.slotRole} · OVR ${player.ratings.overall} · ${staminaLabel(player)}`, 72, VIEW.height - 64);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(28, VIEW.height - 54, 230, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.stamina > 45 ? '#39d353' : player.stamina > 25 ? '#ffb400' : '#ff4d4d';
  ctx.beginPath();
  ctx.roundRect(28, VIEW.height - 54, 230 * (player.stamina / 100), 10, 5);
  ctx.fill();
  ctx.fillStyle = '#e8efff';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText(`STAMINA ${Math.round(player.stamina)}`, 28, VIEW.height - 32);
  ctx.fillText(`PAC ${player.ratings.pace} PAS ${player.ratings.passing} SHO ${player.ratings.shooting}`, 120, VIEW.height - 32);
}

export function drawShotPower(ctx, carrier, charge) {
  if (!carrier || charge <= 0) return;
  const p = worldToPixel(carrier.x, carrier.y);
  ctx.fillStyle = 'rgba(8,14,34,0.85)';
  ctx.beginPath();
  ctx.roundRect(p.x - 32, p.y + 16, 64, 10, 5);
  ctx.fill();
  const gradient = ctx.createLinearGradient(p.x - 32, 0, p.x + 32, 0);
  gradient.addColorStop(0, '#39d353');
  gradient.addColorStop(0.6, '#ffd23f');
  gradient.addColorStop(1, '#ff4d4d');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(p.x - 32, p.y + 16, 64 * charge, 10, 5);
  ctx.fill();
}

export function drawBanner(ctx, title, subtitle, colour) {
  const w = 560;
  const h = 104;
  const x = VIEW.width / 2 - w / 2;
  const y = 148;
  ctx.fillStyle = colour || 'rgba(8,14,34,0.94)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, y + 52);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(subtitle, VIEW.width / 2, y + 82);
}

export function drawControlsHint(ctx, lines) {
  panel(ctx, VIEW.width - 316, 10, 298, 62, 8);
  ctx.textAlign = 'left';
  ctx.font = '10.5px system-ui, sans-serif';
  ctx.fillStyle = '#e8efff';
  lines.slice(0, 4).forEach((line, index) => {
    ctx.fillText(line, VIEW.width - 304, 30 + index * 14);
  });
}

export function drawTacticsPanel(ctx, match, teamIndex) {
  const team = match.teams[teamIndex];
  const w = 620;
  const h = 430;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2;
  panel(ctx, x, y, w, h, 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`TACTICS — ${team.club.name.toUpperCase()}`, VIEW.width / 2, y + 40);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#e8efff';
  ctx.fillText('F: formation · G: mentality · B: substitute most-tired player · T: back to match', VIEW.width / 2, y + 64);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Formation: ${team.formation}   (${FORMATION_NAMES.join(' / ')})`, x + 36, y + 100);
  ctx.fillText(`Mentality: ${MENTALITIES[team.mentality].label}`, x + 36, y + 126);
  ctx.fillText(`Substitutions used: ${team.subsUsed} / 5`, x + 36, y + 152);
  const sorted = [...team.players].filter((p) => !p.sentOff).sort((a, b) => a.stamina - b.stamina);
  ctx.font = '12.5px system-ui, sans-serif';
  sorted.slice(0, 11).forEach((player, index) => {
    const rowY = y + 184 + index * 21;
    ctx.fillStyle = player.stamina < 30 ? '#ff8a8a' : '#e8efff';
    ctx.fillText(`#${player.shirt} ${player.name} (${player.slotRole})`, x + 36, rowY);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(x + 330, rowY - 9, 180, 9, 4);
    ctx.fill();
    ctx.fillStyle = player.stamina > 45 ? '#39d353' : player.stamina > 25 ? '#ffb400' : '#ff4d4d';
    ctx.beginPath();
    ctx.roundRect(x + 330, rowY - 9, 180 * (player.stamina / 100), 9, 4);
    ctx.fill();
    ctx.fillStyle = '#e8efff';
    ctx.fillText(`${Math.round(player.stamina)}`, x + 522, rowY);
  });
}

function drawMomentumGraph(ctx, match, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  const history = match.momentumHistory;
  if (history.length < 2) return;
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  history.forEach((value, index) => {
    const px = x + (index / (history.length - 1)) * w;
    const py = y + h / 2 - value * (h / 2 - 4);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
}

export function drawFullTimePanel(ctx, match, cup) {
  const [home, away] = match.teams;
  const w = 700;
  const h = cup ? 566 : 486;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2 + 6;
  panel(ctx, x, y, w, h, 16);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(match.cupMatch ? 'LANTERN CUP — FULL-TIME' : 'FULL-TIME', VIEW.width / 2, y + 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${home.club.short} ${home.score} – ${away.score} ${away.club.short}`, VIEW.width / 2, y + 92);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  const verdict = match.winnerIndex === null ? 'HONOURS EVEN' : `${match.teams[match.winnerIndex].club.name.toUpperCase()} WIN`;
  ctx.fillText(verdict, VIEW.width / 2, y + 120);
  const possession = possessionShare(match);
  const rows = [
    ['Shots', home.stats.shots, away.stats.shots],
    ['On target', home.stats.onTarget, away.stats.onTarget],
    ['Expected goals (xG)', home.stats.xg.toFixed(2), away.stats.xg.toFixed(2)],
    ['Passes', home.stats.passes, away.stats.passes],
    ['Pass accuracy', `${home.stats.passes ? Math.round((home.stats.passesCompleted / home.stats.passes) * 100) : 0}%`, `${away.stats.passes ? Math.round((away.stats.passesCompleted / away.stats.passes) * 100) : 0}%`],
    ['Corners', home.stats.corners, away.stats.corners],
    ['Fouls', home.stats.fouls, away.stats.fouls],
    ['Possession', `${possession[0]}%`, `${possession[1]}%`],
  ];
  ctx.font = 'bold 14px system-ui, sans-serif';
  let cursor = y + 150;
  rows.forEach(([label, left, right]) => {
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(left), VIEW.width / 2 - 110, cursor);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bcd6ff';
    ctx.fillText(label, VIEW.width / 2, cursor);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(String(right), VIEW.width / 2 + 110, cursor);
    cursor += 22;
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bcd6ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  cursor += 8;
  ctx.fillText('MOMENTUM OVER THE MATCH', VIEW.width / 2, cursor);
  drawMomentumGraph(ctx, match, VIEW.width / 2 - 220, cursor + 8, 440, 40);
  cursor += 68;
  const scorers = [...home.players, ...away.players].filter((p) => p.goals > 0);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#e8efff';
  const scorerText = scorers.length ? scorers.map((p) => `${p.name} ×${p.goals}`).join(' · ') : 'No goals — a defensive masterclass.';
  ctx.fillText(`Scorers: ${scorerText}`, VIEW.width / 2, cursor, 640);
  cursor += 24;
  if (cup) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('ROAD TO THE LANTERN CUP', VIEW.width / 2, cursor);
    cursor += 20;
    ctx.font = '12px system-ui, sans-serif';
    cupBracketLines(cup).forEach((line) => {
      ctx.fillStyle = line.state === 'won' ? '#39d353' : line.state === 'lost' ? '#ff8a8a' : '#e8efff';
      ctx.fillText(`${line.round}: ${line.text}`, VIEW.width / 2, cursor);
      cursor += 18;
    });
    cursor += 8;
  }
  ctx.fillStyle = home.club.kit.shirt;
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - 120, cursor, 240, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(cup ? 'ENTER — NEXT' : 'ENTER — PLAY AGAIN', VIEW.width / 2, cursor + 23);
}

export function drawTitleScreen(ctx, menu) {
  ctx.fillStyle = 'rgba(6,10,28,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('EMBERFALL DERBY', VIEW.width / 2, 150);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('A floodlit 11-a-side football game — shape the move, beat the press, lift the Lantern Cup', VIEW.width / 2, 186);
  const options = [
    `Mode: ${menu.mode === 'cup' ? 'Lantern Cup (knockout)' : 'Quick Match'}`,
    `Your club: ${menu.clubName}`,
    `Formation: ${menu.formation}`,
    `Mentality: ${MENTALITIES[menu.mentality].label}`,
    `Difficulty: ${menu.difficultyLabel}`,
    `Match length: ${menu.realMinutes} minutes`,
    'KICK OFF',
  ];
  options.forEach((option, index) => {
    const y = 250 + index * 44;
    const selected = index === menu.selected;
    ctx.fillStyle = selected ? '#c8102e' : 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 260, y - 24, 520, 36, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = selected ? 'bold 18px system-ui, sans-serif' : '16px system-ui, sans-serif';
    ctx.fillText(option, VIEW.width / 2, y);
  });
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillStyle = '#bcd6ff';
  ctx.fillText('Up/Down choose · Left/Right change · Enter select — then WASD + mouse in the match', VIEW.width / 2, 580);
  ctx.fillText('Passing, pressing, stamina and set pieces reward shaping a move, not chasing the ball', VIEW.width / 2, 604);
}

export function drawCupTrophyScreen(ctx, cup, clubName) {
  ctx.fillStyle = 'rgba(6,10,28,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const cx = VIEW.width / 2;
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 42, 150);
  ctx.lineTo(cx + 42, 150);
  ctx.quadraticCurveTo(cx + 42, 205, cx, 218);
  ctx.quadraticCurveTo(cx - 42, 205, cx - 42, 150);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 58, 168, 20, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 58, 168, 20, Math.PI * 1.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(cx - 7, 218, 14, 26);
  ctx.fillRect(cx - 30, 244, 60, 10);
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('LANTERN CUP CHAMPIONS', cx, 310);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(clubName, cx, 348);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#e8efff';
  cupBracketLines(cup).forEach((line, index) => {
    ctx.fillText(`${line.round}: ${line.text}`, cx, 392 + index * 26);
  });
  ctx.fillText('Enter — back to the main menu', cx, 500);
}

export function drawShootoutBug(ctx, match) {
  const shootout = match.penaltyShootout;
  if (!shootout) return;
  const w = 430;
  const x = VIEW.width / 2 - w / 2;
  panel(ctx, x, 84, w, 58, 10);
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('PENALTY SHOOTOUT — LANTERN CUP FINAL', VIEW.width / 2, 104);
  match.teams.forEach((team, teamIndex) => {
    const rowY = 122 + teamIndex * 0;
    void rowY;
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(team.club.short, x + 22 + teamIndex * 215, 130);
    const kicks = shootout.kicks[teamIndex];
    for (let i = 0; i < 5; i++) {
      const cx = x + 74 + teamIndex * 215 + i * 24;
      ctx.beginPath();
      ctx.arc(cx, 125, 8, 0, Math.PI * 2);
      if (i < kicks.length) {
        ctx.fillStyle = kicks[i] ? '#39d353' : '#ff4d4d';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(kicks[i] ? '✓' : '✕', cx, 129);
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  });
}

export function drawLiveBug(ctx) {
  ctx.fillStyle = '#d90429';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 118, 84, 76, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('● LIVE', VIEW.width - 80, 101);
}
