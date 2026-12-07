// Kestrel Derby — boot, the frame loop, menu and pause wiring, match
// event sounds, and the deterministic screenshot scenes (?shot=...).

import { createMatch, stepMatch, arrangeShotScene } from './match.js';
import { renderMatch, MENU_LAYOUT, PLAY_AGAIN_RECT } from './render.js';
import { createInput } from './input.js';
import { createStadiumAudio } from './audio.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createStadiumAudio();

const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

const menu = { difficulty: 'pro', matchSeconds: 240 };
let state = createMatch({ seed, difficulty: menu.difficulty, matchSeconds: menu.matchSeconds });
let inMenu = !shotKind;
let paused = false;

if (shotKind) {
  arrangeShotScene(state, shotKind);
  // Settle the arranged scene for a few frames so runners are mid-stride,
  // then arrange once more so the composed frame is exact.
  for (let i = 0; i < 12; i++) stepMatch(state, 1 / 30, null);
  arrangeShotScene(state, shotKind);
  renderMatch(ctx, state, null, false);
  document.title = `Kestrel Derby — ${shotKind}`;
}

function hit(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function startMatch() {
  state = createMatch({ seed: (Date.now() % 100000) + 1, difficulty: menu.difficulty, matchSeconds: menu.matchSeconds });
  inMenu = false;
  paused = false;
  audio.unlock();
  audio.whistle(true);
}

function handleMenuClick() {
  const { x, y } = input.mouse;
  for (const b of MENU_LAYOUT.difficulty) if (hit(b, x, y)) menu.difficulty = b.key;
  for (const b of MENU_LAYOUT.length) if (hit(b, x, y)) menu.matchSeconds = b.seconds;
  if (hit(MENU_LAYOUT.play, x, y)) startMatch();
}

function playEvents() {
  for (const event of state.events) {
    if (event.type === 'kick') audio.kick(event.hard);
    else if (event.type === 'tackle') audio.tackle();
    else if (event.type === 'post') audio.post();
    else if (event.type === 'whistle') audio.whistle(event.short);
    else if (event.type === 'goal') audio.goal();
    else if (event.type === 'save') audio.save();
    else if (event.type === 'foul') audio.whistle(false);
  }
  state.events.length = 0;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shotKind) return;

  if (input.takePress('KeyP') || input.takePress('Escape')) {
    if (!inMenu) paused = !paused;
  }
  if (input.takePress('KeyM')) audio.toggleMute();
  if (input.takePress('KeyR') && !inMenu) startMatch();

  if (inMenu) {
    if (input.mouse.clicked) handleMenuClick();
    if (input.takePress('Enter')) startMatch();
    input.clearFrame();
    renderMatch(ctx, state, menu, false);
    return;
  }

  if (state.phase === 'fulltime') {
    if (input.mouse.clicked && hit(PLAY_AGAIN_RECT, input.mouse.x, input.mouse.y)) startMatch();
    if (input.takePress('Enter')) startMatch();
  }

  if (!paused) {
    const frameInput = input.frame();
    stepMatch(state, dt, frameInput);
    playEvents();
    audio.setCrowdLevel(state.crowdExcite);
  } else {
    input.clearFrame();
  }
  renderMatch(ctx, state, null, paused);
}

if (!shotKind) requestAnimationFrame(frame);

// A small handle for the maker's own playthrough checks in devtools.
window.__kestrelDerby = { get state() { return state; }, startMatch };
