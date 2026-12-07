// Kestrel Derby — pitch geometry, clubs, kits and difficulty tuning.
// One job: every constant the match, the AI and the renderer share.

export const VIEW = { width: 1280, height: 720 };

// The playing rectangle inside the canvas. Goals sit on its left and
// right edges; the stands and boards live in the margin around it.
export const PITCH = {
  left: 96,
  right: 1184,
  top: 84,
  bottom: 636,
  goalMouth: 132, // height of each goal mouth, centred on the pitch
  goalDepth: 30, // how far the net box sticks out past the goal line
  barHeight: 34, // ball height (z) that clears the crossbar
  boxWidth: 150, // penalty box depth from each goal line
  boxHeight: 300,
  sixWidth: 56,
  sixHeight: 168,
  centreRadius: 74,
};

export const PITCH_W = PITCH.right - PITCH.left;
export const PITCH_H = PITCH.bottom - PITCH.top;
export const CENTRE = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };

// Two fictional clubs with readable, opposite kits.
export const CLUBS = [
  {
    id: 'kestrel',
    name: 'Kestrel Athletic',
    short: 'KAS',
    shirt: '#c62f3b',
    shirtDark: '#8f1f2a',
    trim: '#ffd9a0',
    shorts: '#f4ead8',
    socks: '#c62f3b',
    keeper: '#f2b134',
    skinTones: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0663a', '#e8b88a'],
  },
  {
    id: 'harborline',
    name: 'Harborline Rovers',
    short: 'HBR',
    shirt: '#14707e',
    shirtDark: '#0c4d57',
    trim: '#bfeef2',
    shorts: '#12333d',
    socks: '#14707e',
    keeper: '#7ac74f',
    skinTones: ['#ffdbac', '#8d5524', '#f1c27d', '#a0663a', '#e0ac69', '#c68642', '#e8b88a'],
  },
];

// 7-a-side formation anchors, in pitch fractions (x toward the goal the
// team attacks, y across). Roles drive the AI's shape and runs.
export const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.5, pace: 0.82 },
  { role: 'LB', x: 0.22, y: 0.2, pace: 0.94 },
  { role: 'RB', x: 0.22, y: 0.8, pace: 0.94 },
  { role: 'CM', x: 0.4, y: 0.38, pace: 0.97 },
  { role: 'CM', x: 0.4, y: 0.62, pace: 0.97 },
  { role: 'LW', x: 0.62, y: 0.16, pace: 1.04 },
  { role: 'ST', x: 0.68, y: 0.5, pace: 1.02 },
];

export const DIFFICULTIES = {
  amateur: { label: 'Amateur', aiSpeed: 0.86, aiReact: 0.34, aiShoot: 0.5, aiPassErr: 0.16, keeperReach: 0.8 },
  pro: { label: 'Pro', aiSpeed: 0.97, aiReact: 0.22, aiShoot: 0.68, aiPassErr: 0.09, keeperReach: 1.0 },
  legend: { label: 'Legend', aiSpeed: 1.06, aiReact: 0.13, aiShoot: 0.82, aiPassErr: 0.05, keeperReach: 1.18 },
};

// Real seconds a full 90 game-minutes take, by menu choice.
export const MATCH_LENGTHS = [
  { label: 'Quick · 2 min', seconds: 120 },
  { label: 'Classic · 4 min', seconds: 240 },
  { label: 'Full · 6 min', seconds: 360 },
];

export const TUNING = {
  playerSpeed: 168, // px per second, jogging
  sprintBonus: 1.42,
  ballFriction: 0.62, // velocity kept per second on the grass
  ballAirFriction: 0.94,
  gravity: 620, // z acceleration for a rising shot
  dribbleOffset: 15,
  trapRadius: 20,
  tackleRange: 30,
  passSpeed: 430,
  throughSpeed: 520,
  shotSpeedMin: 520,
  shotSpeedMax: 880,
  staminaDrain: 0.16, // per second of sprinting
  staminaRegen: 0.055,
};
