// main.js — boots Emberfall Derby: title menu, tactics choices, the match loop
// at a fixed timestep, event wiring into commentary, crowd and sound, the cup
// road between ties, and the staged scenes used for the entry screenshots.

import { createMatch, stepMatch, ballCarrier, playerById, makeSubstitution, DIFFICULTIES } from './match.js';
import { drawStadium, drawNearBoards, pixelToWorld, worldToPixel, buildCrowd, buildGrassSpeckles, VIEW } from './render-pitch.js';
import { setCameraMode, followBall, snapCameraTo } from './camera.js';
import { drawFootballer, drawPlayerShadow, drawBall, drawParticles, drawAimGuide, drawFreeKickArc, drawPenaltyAim } from './render-players.js';
import { drawScoreboard, drawMomentumBar, drawCommentaryTicker, drawPlayerCard, drawShotPower, drawBanner, drawControlsHint, drawTacticsPanel, drawFullTimePanel, drawTitleScreen, drawCupTrophyScreen, drawShootoutBug, drawLiveBug } from './hud.js';
import { createInput, CONTROL_LINES } from './input.js';
import { createAudioEngine } from './audio.js';
import { createParticleField, burstConfetti, kickUpGrass, rippleNet, startCrowdWave, stepParticles } from './particles.js';
import { commentaryForEvent, ambientLine } from './commentary.js';
import { createCupRun, currentCupFixture, recordCupResult } from './tournament.js';
import { CLUBS, FORMATIONS, FORMATION_NAMES, MENTALITIES } from './squads.js';
import { formationHomeSpot } from './team-ai.js';
import { makeRng, hashSeed } from './rng.js';
import { PITCH, HALF_LENGTH } from './pitch.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotScene = params.get('shot');
const seedParam = Number(params.get('seed') || 7);

const audio = createAudioEngine();
const input = createInput(canvas, pixelToWorld);
const sceneRng = makeRng(hashSeed('emberfall-stadium'));
const crowd = buildCrowd(sceneRng, CLUBS);
const speckles = buildGrassSpeckles(sceneRng);
const field = createParticleField();

const menu = {
  mode: 'cup',
  clubIndex: 0,
  formation: '4-3-3',
  mentality: 'balanced',
  difficulty: 1,
  realMinutes: 4,
  selected: 6,
};
let screen = 'title';
let match = null;
let cup = null;
let commentaryLine = '';
let commentaryTimer = 0;
let ambientTimer = 9;
let lastEventIndex = 0;
let tacticsOpen = false;
let paused = false;
let shake = 0;
let elapsed = 0;
let cupResultRecorded = false;

function menuClubName() {
  return CLUBS[menu.clubIndex].name;
}

function startMatch() {
  const opponentIndex = 1 - menu.clubIndex;
  const formations = [];
  const mentalities = [];
  formations[menu.clubIndex] = menu.formation;
  mentalities[menu.clubIndex] = menu.mentality;
  let difficulty = menu.difficulty;
  let cupMatch = false;
  if (menu.mode === 'cup') {
    if (!cup) cup = createCupRun(menu.clubIndex);
    const fixture = currentCupFixture(cup);
    if (fixture) {
      formations[opponentIndex] = fixture.opponent.formation;
      mentalities[opponentIndex] = fixture.opponent.mentality;
      difficulty = fixture.difficulty;
      cupMatch = true;
    }
  } else {
    formations[opponentIndex] = '4-4-2';
    mentalities[opponentIndex] = 'balanced';
  }
  match = createMatch({
    seed: seedParam * 1000 + Math.floor(elapsed * 10) + (cup ? cup.roundIndex * 77 : 0),
    difficulty,
    realMinutes: menu.realMinutes,
    cupMatch,
    humanTeamIndex: menu.clubIndex,
    formations,
    mentalities,
  });
  lastEventIndex = 0;
  commentaryLine = 'The teams are out under the floodlights.';
  commentaryTimer = 5;
  tacticsOpen = false;
  paused = false;
  cupResultRecorded = false;
  screen = 'match';
  setCameraMode('close');
  snapCameraTo(0);
  audio.unlock();
  audio.whistle(false);
}

function handleMenuInput(frame) {
  const optionCount = 7;
  if (frame.keysDown.has('arrowup') && !frame._upHeld) {
    menu.selected = (menu.selected + optionCount - 1) % optionCount;
    audio.uiClick();
  }
  if (frame.keysDown.has('arrowdown') && !frame._downHeld) {
    menu.selected = (menu.selected + 1) % optionCount;
    audio.uiClick();
  }
  const left = frame.keysDown.has('arrowleft') && !frame._leftHeld;
  const right = frame.keysDown.has('arrowright') && !frame._rightHeld;
  if (left || right) {
    const dir = right ? 1 : -1;
    if (menu.selected === 0) menu.mode = menu.mode === 'cup' ? 'quick' : 'cup';
    if (menu.selected === 1) menu.clubIndex = 1 - menu.clubIndex;
    if (menu.selected === 2) {
      const idx = FORMATION_NAMES.indexOf(menu.formation);
      menu.formation = FORMATION_NAMES[(idx + dir + FORMATION_NAMES.length) % FORMATION_NAMES.length];
    }
    if (menu.selected === 3) {
      const keys = Object.keys(MENTALITIES);
      const idx = keys.indexOf(menu.mentality);
      menu.mentality = keys[(idx + dir + keys.length) % keys.length];
    }
    if (menu.selected === 4) menu.difficulty = Math.max(0, Math.min(2, menu.difficulty + dir));
    if (menu.selected === 5) menu.realMinutes = Math.max(2, Math.min(8, menu.realMinutes + dir * 2));
    audio.uiClick();
  }
  if (frame.confirmPressed) {
    if (menu.selected === 6) startMatch();
    else menu.selected = 6;
  }
  frame._upHeld = frame.keysDown.has('arrowup');
  frame._downHeld = frame.keysDown.has('arrowdown');
  frame._leftHeld = frame.keysDown.has('arrowleft');
  frame._rightHeld = frame.keysDown.has('arrowright');
}

function handleMatchMetaInput(frame) {
  if (frame.mutePressed) audio.setMuted(!audio.isMuted());
  if (frame.pausePressed && match.phase !== 'fulltime') paused = !paused;
  if (frame.tacticsPressed) tacticsOpen = !tacticsOpen;
  if (!tacticsOpen) return;
  const team = match.teams[match.humanTeamIndex];
  if (frame.formationPressed) {
    const idx = FORMATION_NAMES.indexOf(team.formation);
    team.formation = FORMATION_NAMES[(idx + 1) % FORMATION_NAMES.length];
    rehomeTeam(team);
    commentaryLine = `${team.club.name} switch to ${team.formation}.`;
    commentaryTimer = 4;
  }
  if (frame.mentalityPressed) {
    const keys = Object.keys(MENTALITIES);
    const idx = keys.indexOf(team.mentality);
    team.mentality = keys[(idx + 1) % keys.length];
    rehomeTeam(team);
    commentaryLine = `${team.club.name} go ${MENTALITIES[team.mentality].label.toLowerCase()}.`;
    commentaryTimer = 4;
  }
  if (frame.substitutePressed) {
    const tired = [...team.players].filter((p) => !p.isGoalkeeper && !p.sentOff).sort((a, b) => a.stamina - b.stamina)[0];
    if (tired) {
      const incoming = makeSubstitution(match, team.index, tired.id);
      if (incoming) {
        commentaryLine = `${incoming.name} comes on for ${tired.name}.`;
        commentaryTimer = 4;
      }
    }
  }
}

function rehomeTeam(team) {
  const slotList = FORMATIONS[team.formation];
  team.players.forEach((player, index) => {
    if (player.sentOff || player.substituted) return;
    const home = formationHomeSpot(slotList[index], team.sign, team.mentality);
    player.homeX = home.x;
    player.homeY = home.y;
    player.slotRole = slotList[index][0];
    player.isGoalkeeper = slotList[index][0] === 'GK';
  });
}

function processMatchEvents() {
  if (!match) return;
  while (lastEventIndex < match.events.length) {
    const event = match.events[lastEventIndex++];
    const line = commentaryForEvent(event, match);
    if (line) {
      commentaryLine = line;
      commentaryTimer = 5.5;
    }
    if (event.type === 'goal') {
      const team = match.teams[event.teamIndex];
      rippleNet(field, team.sign);
      startCrowdWave(field, worldToPixel(match.ball.x, match.ball.y).x);
      burstConfetti(field, match.ball.x, match.ball.y, [...team.club.crowdColours, '#ffffff'], match.rng, 90);
      audio.goalRoar();
      shake = 7;
    }
    if (event.type === 'shot') audio.kick(0.8);
    if (event.type === 'pass' || event.type === 'through-ball') audio.kick(0.35);
    if (event.type === 'post' || event.type === 'bar') audio.postPing();
    if (event.type === 'save-caught' || event.type === 'save-parried') audio.saveGasp();
    if (event.type === 'tackle') {
      audio.tackleThud();
      const tackler = playerById(match, event.playerId);
      if (tackler) kickUpGrass(field, tackler.x, tackler.y, match.rng, 10);
    }
    if (event.type === 'whistle' || event.type === 'halftime' || event.type === 'fulltime') audio.whistle(event.type === 'fulltime');
    if (event.type === 'fulltime' && match.cupMatch && cup && !cupResultRecorded) {
      cupResultRecorded = true;
      const playerScore = match.teams[match.humanTeamIndex].score;
      const opponentScore = match.teams[1 - match.humanTeamIndex].score;
      recordCupResult(cup, playerScore, opponentScore, playerScore === opponentScore && match.winnerIndex === match.humanTeamIndex);
    }
  }
  audio.setCrowdExcitement(match.crowdExcitement);
}

function renderMatch() {
  if (match) followBall(match.ball.x, 1 / 60);
  ctx.save();
  if (shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.88;
  }
  drawStadium(ctx, {
    crowd,
    speckles,
    clubs: CLUBS,
    field,
    time: elapsed,
    excitement: match ? match.crowdExcitement : 0.2,
  });
  if (!match) {
    ctx.restore();
    return;
  }
  const players = [...match.teams[0].players, ...match.teams[1].players]
    .filter((p) => !p.sentOff && !p.substituted)
    .sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayerShadow(ctx, player);
  drawBall(ctx, match.ball);
  drawNearBoards(ctx, elapsed);
  const carrier = ballCarrier(match);
  for (const player of players) {
    const kit = match.teams[player.teamIndex].club.kit;
    const controlled = player.id === match.controlledPlayerId && player.teamIndex === match.humanTeamIndex;
    let label = null;
    if (player.hasBall) label = `${player.name.split(' ').pop()} · ${player.slotRole}`;
    else if (controlled) label = player.name.split(' ').pop();
    drawFootballer(ctx, player, kit, { controlled, label, kneel: match.phase === 'goal-celebration' && match.lastEvent && player.id === match.lastEvent.playerId });
  }
  drawParticles(ctx, field);
  const humanCarrier = carrier && carrier.teamIndex === match.humanTeamIndex;
  if (humanCarrier && match.chargingShot) {
    drawAimGuide(ctx, carrier, { x: currentAim.x, y: currentAim.y }, match.shotCharge);
  }
  if (match.setpiece && match.setpiece.kind === 'free-kick' && match.setpiece.inShootingRange && match.setpiece.teamIndex === match.humanTeamIndex) {
    const team = match.teams[match.setpiece.teamIndex];
    drawFreeKickArc(ctx, match.ball, { x: team.sign * HALF_LENGTH, y: currentAim.y }, currentAim.curl || 0);
  }
  ctx.restore();
  drawScoreboard(ctx, match);
  drawLiveBug(ctx);
  if (!shotScene) drawControlsHint(ctx, CONTROL_LINES);
  drawMomentumBar(ctx, match);
  drawCommentaryTicker(ctx, commentaryLine);
  const controlled = playerById(match, match.controlledPlayerId);
  if (controlled) drawPlayerCard(ctx, controlled, match.teams[controlled.teamIndex].club.kit);
  if (carrier) drawShotPower(ctx, carrier, match.shotCharge);
  if (match.phase === 'goal-celebration' && match.lastEvent && match.lastEvent.type === 'goal') {
    const team = match.teams[match.lastEvent.teamIndex];
    drawBanner(ctx, 'GOAL!', `${match.lastEvent.scorerName} · ${team.club.name} · ${match.lastEvent.scoreLine.replace('-', '–')}`, team.club.kit.shirt);
  }
  if (match.phase === 'kickoff-wait') {
    drawBanner(ctx, match.half === 1 && match.clock < 1 ? 'KICK OFF' : 'RESTART', `${match.teams[match.kickoffTeamIndex].club.name} to restart`);
  }
  if (match.phase === 'halftime') {
    drawBanner(ctx, 'HALF-TIME', `${match.teams[0].club.short} ${match.teams[0].score} – ${match.teams[1].score} ${match.teams[1].club.short}`);
  }
  if (match.phase === 'penalties') {
    drawShootoutBug(ctx, match);
    if (match.shootoutAim) drawPenaltyAim(ctx, match.ball, match.shootoutAim);
  }
  if (tacticsOpen) drawTacticsPanel(ctx, match, match.humanTeamIndex);
  if (paused && match.phase !== 'fulltime') drawBanner(ctx, 'PAUSED', 'P to resume · T tactics · M mute');
  if (match.phase === 'fulltime') drawFullTimePanel(ctx, match, match.cupMatch ? cup : null);
}

let currentAim = { x: 40, y: 0, curl: 0 };
let lastTimestamp = performance.now();
let accumulator = 0;
const FIXED_DT = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  elapsed += dt;
  const inputFrame = input.readFrame();
  currentAim = { x: inputFrame.aimX, y: inputFrame.aimY, curl: inputFrame.curl };
  if (screen === 'title') {
    handleMenuInput(inputFrame);
    renderMatch();
    drawTitleScreen(ctx, {
      mode: menu.mode,
      clubName: menuClubName(),
      formation: menu.formation,
      mentality: menu.mentality,
      difficultyLabel: DIFFICULTIES[menu.difficulty].label,
      realMinutes: menu.realMinutes,
      selected: menu.selected,
    });
    return;
  }
  if (screen === 'trophy') {
    renderMatch();
    drawCupTrophyScreen(ctx, cup, menuClubName());
    if (inputFrame.confirmPressed) {
      cup = null;
      screen = 'title';
    }
    return;
  }
  handleMatchMetaInput(inputFrame);
  if (match.phase === 'fulltime' && inputFrame.confirmPressed) {
    if (match.cupMatch && cup && cup.champion) {
      screen = 'trophy';
    } else if (match.cupMatch && cup && cup.alive) {
      startMatch();
    } else {
      cup = null;
      screen = 'title';
    }
    return;
  }
  if (!paused && !tacticsOpen) {
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      stepMatch(match, FIXED_DT, inputFrame);
      stepParticles(field, FIXED_DT);
      accumulator -= FIXED_DT;
    }
  }
  processMatchEvents();
  commentaryTimer -= dt;
  ambientTimer -= dt;
  if (commentaryTimer <= 0 && ambientTimer <= 0 && match.phase === 'play') {
    commentaryLine = ambientLine(match, match.rng);
    commentaryTimer = 5;
    ambientTimer = 11;
  }
  renderMatch();
  void PITCH;
}

function stageShotScene(name) {
  menu.mode = 'cup';
  menu.clubIndex = 0;
  cup = createCupRun(0);
  startMatch();
  screen = 'match';
  const m = match;
  const home = m.teams[0];
  const away = m.teams[1];
  if (name === 'cover') {
    setCameraMode('wide', 3);
    m.clock = 77.6;
    m.half = 2;
    home.score = 2;
    away.score = 1;
    home.stats.xg = 1.84;
    away.stats.xg = 0.97;
    m.phase = 'play';
    const striker = home.players.find((p) => p.slotRole === 'ST');
    striker.x = 36.5;
    striker.y = 2.2;
    striker.vx = 6.5;
    striker.vy = 0.2;
    striker.facing = 0;
    striker.runPhase = 2.1;
    striker.hasBall = true;
    m.ball.x = 43.5;
    m.ball.y = -0.9;
    m.ball.z = 1.35;
    m.ball.vx = 22;
    m.ball.vy = -1.4;
    m.ball.vz = 2.2;
    m.ball.ownerId = striker.id;
    m.ball.lastTouchTeam = 0;
    m.ball.lastTouchPlayerId = striker.id;
    currentAim = { x: HALF_LENGTH, y: -2.4, curl: 0.4 };
    m.ball.trail = [];
    for (let i = 0; i < 14; i++) m.ball.trail.push({ x: 43.5 - i * 0.62, y: -0.9 + i * 0.16, z: Math.max(0, 1.35 - i * 0.11) });
    const keeper = away.players.find((p) => p.isGoalkeeper);
    keeper.x = 50.8;
    keeper.y = -0.4;
    keeper.diveTimer = 0.5;
    keeper.diveDirection = -1;
    const winger = home.players.find((p) => p.slotRole === 'RW');
    winger.x = 24;
    winger.y = 24;
    winger.vx = 6.5;
    winger.vy = -1.5;
    winger.facing = -0.2;
    winger.runPhase = 4;
    const nearFullback = away.players.find((p) => p.slotRole === 'RB' || p.slotRole === 'LB');
    if (nearFullback) {
      nearFullback.x = 29;
      nearFullback.y = 19;
      nearFullback.vx = 5;
      nearFullback.runPhase = 1.6;
    }
    const farWinger = home.players.find((p) => p.slotRole === 'LW');
    farWinger.x = 40;
    farWinger.y = 10.5;
    farWinger.vx = 5;
    farWinger.runPhase = 5.2;
    const playmaker = home.players.find((p) => p.slotRole === 'AM' || p.slotRole === 'CM');
    playmaker.x = 26;
    playmaker.y = 5;
    playmaker.vx = 4;
    playmaker.runPhase = 1.2;
    const defender = away.players.find((p) => p.slotRole === 'CB');
    defender.x = 39;
    defender.y = 4.8;
    defender.vx = 4.5;
    defender.runPhase = 3;
    const secondDefender = away.players.filter((p) => p.slotRole === 'CB')[1];
    if (secondDefender) {
      secondDefender.x = 44;
      secondDefender.y = 7;
      secondDefender.vx = 3.5;
      secondDefender.runPhase = 0.8;
    }
    m.controlledPlayerId = striker.id;
    m.shotCharge = 0.72;
    m.chargingShot = true;
    m.momentum = 0.62;
    m.crowdExcitement = 0.85;
    commentaryLine = 'Bellandi is through — he lets fly for Emberfall United!';
  }
  if (name === 'goal') {
    setCameraMode('close', 30);
    m.clock = 78.1;
    m.half = 2;
    home.score = 3;
    away.score = 1;
    home.stats.xg = 2.31;
    away.stats.xg = 0.97;
    m.phase = 'goal-celebration';
    m.phaseTimer = 3;
    const scorer = home.players.find((p) => p.slotRole === 'ST');
    scorer.goals = 2;
    scorer.x = 33;
    scorer.y = 23;
    scorer.celebrateTimer = 2.4;
    scorer.facing = Math.PI;
    scorer.vx = -3;
    const mateA = home.players.find((p) => p.slotRole === 'AM' || p.slotRole === 'CM');
    if (mateA) { mateA.x = 27; mateA.y = 16; mateA.vx = 5; mateA.runPhase = 2.4; mateA.celebrateTimer = 2.2; }
    const mateB = home.players.find((p) => p.slotRole === 'RW');
    if (mateB) { mateB.x = 39; mateB.y = 19; mateB.vx = -4; mateB.runPhase = 5; mateB.celebrateTimer = 2.2; }
    m.ball.x = HALF_LENGTH + 1.3;
    m.ball.y = -1.2;
    m.ball.z = 0;
    m.ball.dead = true;
    m.ball.ownerId = null;
    for (const player of home.players) {
      if (!player.isGoalkeeper) player.celebrateTimer = 2.2;
    }
    const winger = home.players.find((p) => p.slotRole === 'LW');
    winger.x = 38;
    winger.y = 9;
    const keeper = away.players.find((p) => p.isGoalkeeper);
    keeper.x = 50.4;
    keeper.y = 0.8;
    keeper.diveTimer = 0.4;
    keeper.diveDirection = -1;
    rippleNet(field, 1);
    field.netRipple.age = 0.12;
    startCrowdWave(field, worldToPixel(48, 0).x);
    field.crowdWave.age = 0.4;
    burstConfetti(field, 34, 20, [...home.club.crowdColours, '#ffffff'], m.rng, 110);
    for (const particle of field.particles) particle.age = 0.35;
    m.lastEvent = { type: 'goal', teamIndex: 0, playerId: scorer.id, scorerName: scorer.name, scoreLine: '3-1' };
    m.crowdExcitement = 1;
    m.momentum = 0.74;
    commentaryLine = 'GOAL! Marco Bellandi scores for Emberfall United! It is 3–1 now.';
  }
  if (name === 'setpiece') {
    setCameraMode('close', 34);
    m.clock = 63.4;
    m.half = 2;
    home.score = 1;
    away.score = 1;
    home.stats.xg = 1.12;
    away.stats.xg = 1.05;
    m.phase = 'setpiece';
    m.phaseTimer = 2;
    const spot = { x: 31, y: -4 };
    m.ball.x = spot.x;
    m.ball.y = spot.y;
    m.ball.ownerId = null;
    const taker = home.players.find((p) => p.slotRole === 'AM') || home.players[7];
    taker.x = spot.x - 1.6;
    taker.y = spot.y + 0.6;
    taker.facing = 0.15;
    const wallPlayers = away.players.filter((p) => ['CB', 'DM', 'CM'].includes(p.slotRole)).slice(0, 4);
    wallPlayers.forEach((player, index) => {
      player.x = spot.x + 9.15;
      player.y = spot.y + 1.9 + (index - 1.5) * 0.95;
      player.facing = Math.PI;
    });
    const keeper = away.players.find((p) => p.isGoalkeeper);
    keeper.x = 51.4;
    keeper.y = 1.8;
    keeper.facing = Math.PI;
    const striker = home.players.find((p) => p.slotRole === 'ST');
    striker.x = 44;
    striker.y = 3;
    m.setpiece = { kind: 'free-kick', spot, taker, teamIndex: 0, inShootingRange: true, wall: wallPlayers.map((player) => ({ player, x: player.x, y: player.y })) };
    m.controlledPlayerId = taker.id;
    currentAim = { x: HALF_LENGTH, y: -2.6, curl: 0.7 };
    m.momentum = 0.3;
    m.crowdExcitement = 0.55;
    commentaryLine = 'Free kick to Emberfall United in a dangerous area.';
  }
  if (name === 'penalty') {
    setCameraMode('penalty', 40);
    m.clock = 120;
    m.half = 2;
    m.extraTime = true;
    home.score = 2;
    away.score = 2;
    home.stats.xg = 2.44;
    away.stats.xg = 2.31;
    m.phase = 'penalties';
    m.penaltyShootout = { kicks: [[true, true, false, true], [true, false, true, true]], turn: 0, kickIndex: 4, timer: 2, suddenDeath: false };
    const spotX = HALF_LENGTH - 11;
    m.ball.x = spotX;
    m.ball.y = 0;
    m.ball.z = 0;
    m.ball.ownerId = null;
    m.ball.dead = false;
    m.shootoutAim = { x: HALF_LENGTH, y: -2.7 };
    const taker = home.players.find((p) => p.slotRole === 'ST');
    taker.x = spotX - 3.6;
    taker.y = 9;
    taker.facing = -0.35;
    taker.vx = 2.5;
    taker.runPhase = 1.1;
    taker.goals = 1;
    const keeper = away.players.find((p) => p.isGoalkeeper);
    keeper.x = HALF_LENGTH - 0.4;
    keeper.y = 0.3;
    keeper.facing = Math.PI;
    keeper.diveTimer = 0;
    const refereeSpot = away.players.find((p) => p.slotRole === 'CB');
    if (refereeSpot) { refereeSpot.x = 30; refereeSpot.y = -14; refereeSpot.facing = 0; }
    home.players.forEach((player, index) => {
      if (player.id === taker.id || player.isGoalkeeper) return;
      player.x = 13 + (index % 5) * 1.5;
      player.y = -6 + Math.floor(index / 5) * 5;
      player.facing = 0;
      player.vx = 0;
      player.vy = 0;
    });
    away.players.forEach((player, index) => {
      if (player.isGoalkeeper || player.id === (refereeSpot && refereeSpot.id)) return;
      player.x = 8 + (index % 5) * 1.5;
      player.y = 10 - Math.floor(index / 5) * 5;
      player.facing = 0;
      player.vx = 0;
      player.vy = 0;
    });
    const homeKeeper = home.players.find((p) => p.isGoalkeeper);
    homeKeeper.x = -HALF_LENGTH + 0.4;
    homeKeeper.y = 0;
    m.controlledPlayerId = taker.id;
    m.crowdExcitement = 0.95;
    m.momentum = 0.15;
    commentaryLine = 'Bellandi steps up — the fifth kick wins the Lantern Cup!';
  }
  if (name === 'fulltime') {
    setCameraMode('wide', 0);
    m.clock = 90;
    m.half = 2;
    home.score = 3;
    away.score = 1;
    m.phase = 'fulltime';
    m.winnerIndex = 0;
    home.stats = { shots: 14, onTarget: 7, passes: 212, passesCompleted: 178, corners: 6, fouls: 8, xg: 2.31, tackles: 11, saves: 2 };
    away.stats = { shots: 9, onTarget: 3, passes: 186, passesCompleted: 149, corners: 3, fouls: 11, xg: 0.97, tackles: 9, saves: 4 };
    m.possessionTicks = [5600, 4400];
    m.momentumHistory = [];
    for (let i = 0; i < 240; i++) m.momentumHistory.push(Math.sin(i / 28) * 0.35 + (i > 150 ? 0.3 : 0));
    const scorer = home.players.find((p) => p.slotRole === 'ST');
    scorer.goals = 2;
    const winger = home.players.find((p) => p.slotRole === 'LW');
    winger.goals = 1;
    recordCupResult(cup, 3, 1, false);
    recordCupResult(cup, 2, 0, false);
    recordCupResult(cup, 3, 1, false);
    m.crowdExcitement = 0.9;
    commentaryLine = 'Full-time: Emberfall United win it 3–1!';
  }
  elapsed = 12.5;
  snapCameraTo(m.ball.x);
  renderMatch();
}

if (shotScene) {
  stageShotScene(shotScene);
} else {
  requestAnimationFrame(frame);
}
