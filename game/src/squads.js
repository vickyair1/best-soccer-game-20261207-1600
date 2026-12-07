// squads.js — the two original clubs, their named players with ratings, the
// formation library and the bench. Everything the tactics screen shows is read
// from here, and the simulation prices every action off these ratings.

export const CLUBS = [
  {
    id: 'emb',
    name: 'Emberfall United',
    short: 'EMB',
    motto: 'Strike while the iron glows',
    kit: { shirt: '#c8102e', trim: '#ffd23f', shorts: '#7a0a1e', socks: '#c8102e', keeper: '#ffb400', pattern: 'sash' },
    crowdColours: ['#c8102e', '#ffd23f', '#8f0b21', '#f4e3c1', '#5c0a18'],
  },
  {
    id: 'nor',
    name: 'Northgate City',
    short: 'NOR',
    motto: 'Hold the gate, take the road',
    kit: { shirt: '#1450b4', trim: '#ffffff', shorts: '#ffffff', socks: '#1450b4', keeper: '#19c37d', pattern: 'hoops' },
    crowdColours: ['#1450b4', '#ffffff', '#0d3577', '#bcd6ff', '#2c6fd6'],
  },
];

const EMBERFALL_SQUAD = [
  ['Marek Voss', 'GK', 1, 84, 62, 58, 40, 88],
  ['Dario Fenwick', 'RB', 2, 76, 71, 66, 55, 74],
  ['Tomas Ilves', 'CB', 4, 81, 64, 61, 48, 85],
  ['Rui Candeias', 'CB', 5, 83, 62, 63, 44, 87],
  ['Pavel Ostrov', 'LB', 3, 75, 73, 68, 57, 72],
  ['Jonas Lindqvist', 'DM', 6, 82, 70, 79, 52, 80],
  ['Kofi Mensah', 'CM', 8, 80, 82, 84, 63, 70],
  ['Santi Roldan', 'AM', 10, 78, 85, 88, 71, 55],
  ['Yuri Petrenko', 'RW', 7, 77, 90, 76, 69, 48],
  ['Marco Bellandi', 'ST', 9, 84, 78, 70, 88, 42],
  ['Elio Marchetti', 'LW', 11, 79, 91, 78, 72, 46],
  ['Hugo Strand', 'GK', 12, 74, 58, 54, 36, 76],
  ['Felix Wagner', 'CB', 15, 77, 66, 60, 46, 79],
  ['Andre Boateng', 'CM', 16, 76, 79, 77, 58, 66],
  ['Nico Ferreira', 'ST', 19, 80, 84, 66, 79, 44],
  ['Owen Hartley', 'WB', 22, 73, 80, 70, 54, 64],
];

const NORTHGATE_SQUAD = [
  ['Caspar Lindt', 'GK', 1, 86, 60, 60, 38, 90],
  ['Bruno Almeida', 'RB', 2, 78, 74, 69, 58, 76],
  ['Stefan Kovac', 'CB', 4, 84, 63, 64, 47, 88],
  ['Ilya Sorokin', 'CB', 5, 82, 61, 62, 45, 86],
  ['Matias Rinne', 'LB', 3, 77, 75, 70, 56, 73],
  ['Denis Arnaud', 'DM', 6, 83, 69, 81, 50, 82],
  ['Luka Horvat', 'CM', 8, 81, 80, 85, 61, 69],
  ['Tariq Aziz', 'AM', 10, 79, 86, 87, 70, 54],
  ['Viktor Lindgren', 'RW', 7, 78, 89, 75, 68, 47],
  ['Dario Kovacic', 'ST', 9, 85, 77, 72, 87, 43],
  ['Rafael Sousa', 'LW', 11, 80, 90, 77, 73, 45],
  ['Emil Brandt', 'GK', 12, 75, 57, 55, 35, 77],
  ['Nikolai Petrov', 'CB', 14, 78, 65, 61, 46, 80],
  ['Sven Halvorsen', 'CM', 17, 77, 78, 76, 57, 67],
  ['Diego Fuentes', 'ST', 20, 81, 83, 67, 80, 44],
  ['Aaron Whitlock', 'WB', 23, 74, 81, 71, 53, 65],
];

function buildSquad(rows) {
  return rows.map(([name, position, shirt, overall, pace, passing, shooting, defending]) => ({
    name, position, shirt, overall, pace, passing, shooting, defending,
  }));
}

export const SQUADS = {
  emb: buildSquad(EMBERFALL_SQUAD),
  nor: buildSquad(NORTHGATE_SQUAD),
};

// Formation slots are [role, x, y] in normalised pitch space: x 0 own goal to
// 1 opponent goal, y 0 north touchline to 1 south touchline.
export const FORMATIONS = {
  '4-4-2': [
    ['GK', 0.03, 0.50], ['RB', 0.18, 0.14], ['CB', 0.14, 0.38], ['CB', 0.14, 0.62], ['LB', 0.18, 0.86],
    ['RM', 0.42, 0.12], ['CM', 0.38, 0.38], ['CM', 0.38, 0.62], ['LM', 0.42, 0.88],
    ['ST', 0.62, 0.38], ['ST', 0.62, 0.62],
  ],
  '4-3-3': [
    ['GK', 0.03, 0.50], ['RB', 0.18, 0.14], ['CB', 0.14, 0.38], ['CB', 0.14, 0.62], ['LB', 0.18, 0.86],
    ['DM', 0.32, 0.50], ['CM', 0.42, 0.30], ['CM', 0.42, 0.70],
    ['RW', 0.62, 0.12], ['ST', 0.66, 0.50], ['LW', 0.62, 0.88],
  ],
  '3-5-2': [
    ['GK', 0.03, 0.50], ['CB', 0.14, 0.24], ['CB', 0.12, 0.50], ['CB', 0.14, 0.76],
    ['WB', 0.36, 0.08], ['DM', 0.30, 0.38], ['CM', 0.40, 0.50], ['DM', 0.30, 0.62], ['WB', 0.36, 0.92],
    ['ST', 0.62, 0.38], ['ST', 0.62, 0.62],
  ],
  '4-2-3-1': [
    ['GK', 0.03, 0.50], ['RB', 0.18, 0.14], ['CB', 0.14, 0.38], ['CB', 0.14, 0.62], ['LB', 0.18, 0.86],
    ['DM', 0.30, 0.38], ['DM', 0.30, 0.62],
    ['RW', 0.52, 0.14], ['AM', 0.50, 0.50], ['LW', 0.52, 0.86],
    ['ST', 0.66, 0.50],
  ],
};

export const FORMATION_NAMES = Object.keys(FORMATIONS);

export const MENTALITIES = {
  defensive: { label: 'Defensive', lineHeight: 0.82, pressIntensity: 0.55, tempo: 0.8, width: 0.9 },
  balanced: { label: 'Balanced', lineHeight: 1.0, pressIntensity: 0.8, tempo: 1.0, width: 1.0 },
  attacking: { label: 'Attacking', lineHeight: 1.16, pressIntensity: 1.05, tempo: 1.15, width: 1.08 },
  allOut: { label: 'All-Out Attack', lineHeight: 1.3, pressIntensity: 1.3, tempo: 1.3, width: 1.15 },
};

export function pickStartingEleven(clubId, formationName) {
  const squad = SQUADS[clubId];
  const slots = FORMATIONS[formationName];
  const used = new Set();
  const eleven = [];
  const roleFallbacks = {
    GK: ['GK'], RB: ['RB', 'WB', 'CB'], LB: ['LB', 'WB', 'CB'], CB: ['CB'],
    WB: ['WB', 'RB', 'LB', 'RM', 'LM'], DM: ['DM', 'CM'], CM: ['CM', 'DM', 'AM'],
    RM: ['RW', 'CM', 'WB'], LM: ['LW', 'CM', 'WB'], AM: ['AM', 'CM'],
    RW: ['RW', 'LW', 'ST'], LW: ['LW', 'RW', 'ST'], ST: ['ST', 'AM'],
  };
  for (const [role] of slots) {
    const wanted = roleFallbacks[role] || [role];
    let chosen = null;
    for (const position of wanted) {
      chosen = squad.find((p) => p.position === position && !used.has(p.shirt));
      if (chosen) break;
    }
    if (!chosen) chosen = squad.find((p) => !used.has(p.shirt));
    used.add(chosen.shirt);
    eleven.push(chosen);
  }
  const bench = squad.filter((p) => !used.has(p.shirt));
  return { eleven, bench };
}

export function teamRating(clubId, formationName) {
  const { eleven } = pickStartingEleven(clubId, formationName);
  const total = eleven.reduce((sum, p) => sum + p.overall, 0);
  return Math.round(total / eleven.length);
}
