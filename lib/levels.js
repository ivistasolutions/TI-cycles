// ─────────────────────────────────────────────────────────────────────────────
// Career levels, one per bicycle category. Everything about a level lives here:
// course shape, visuals, obstacles, audio identity, time limit and checkpoints.
// To add a level, copy an entry; the game, HUD and menus pick it up automatically.
// ─────────────────────────────────────────────────────────────────────────────

export const LEVELS = [
  {
    id: 'mtb-mountain',
    order: 1,
    type: 'mtb',
    name: 'Mountain Adventure',
    tagline: 'Muddy forest single-track, rocky climbs and dirt jumps.',
    difficulty: 'Technical',
    length: 1800,
    timeLimit: 135,
    checkpoints: [450, 900, 1350],
    checkpointBonus: 10,
    speedScale: 0.95,
    drift: 0.3,
    course: {
      seed: 11,
      length: 1800,
      startFlat: 90,
      hills: [
        [11, 520, 0.4],
        [5, 210, 1.7],
        [1.6, 95, 2.4],
      ],
      bumps: [
        [0.05, 9.5],
        [0.035, 6.1],
      ],
      curves: {
        type: 'winding',
        terms: [
          [0.0065, 300, 0.6],
          [0.004, 135, 2.2],
        ],
      },
      sideHills: { height: 14, crest: 42, edge: 140 },
    },
    visuals: {
      scenery: 'mountain',
      road: 'trail',
      ground: 'forest',
      roadWidth: 9,
      background: '#e6d3a8',
      fog: { color: '#d6c39a', near: 28, far: 175 },
      sky: { sun: [-50, 22, -200], turbidity: 7, rayleigh: 1.6, mieCoefficient: 0.012, mieDirectionalG: 0.93 },
      hemi: { sky: '#e2e4c6', ground: '#3a3a1e', intensity: 1.0 },
      // low golden sun ahead of the rider: backlit trees, long shadows towards the camera
      sun: { color: '#ffcf8f', intensity: 3.3, position: [-5, 9, -16] },
      dust: '#a5845c',
      shafts: true,
    },
    obstacles: { types: ['rock', 'logfence', 'hazard', 'pothole', 'mud', 'log', 'crate'], ramp: 'kicker', rampChance: 0.2, gap: [30, 19] },
    surface: 'dirt',
    ambience: 'forest',
    music: { bpm: 128, key: -5 },
    ui: { from: '#1f3b1a', to: '#7cb342', accent: '#7c4dff' },
  },
  {
    id: 'road-city',
    order: 2,
    type: 'road',
    name: 'City Speed',
    tagline: 'Glass towers, sweeping turns and traffic at full speed.',
    difficulty: 'Fast',
    length: 2600,
    timeLimit: 125,
    checkpoints: [650, 1300, 1950],
    checkpointBonus: 9,
    speedScale: 1.28,
    drift: 0.42,
    course: {
      seed: 23,
      length: 2600,
      startFlat: 120,
      hills: [[1.2, 600, 0.2]],
      bumps: [],
      curves: { type: 'sharp', straight: [120, 220], turn: [55, 85], kappa: [0.011, 0.016] },
      sideHills: null,
    },
    visuals: {
      scenery: 'cityspeed',
      road: 'cityfast',
      ground: 'pavement',
      roadWidth: 9,
      background: '#f4b183',
      fog: { color: '#e9b99a', near: 50, far: 230 },
      sky: { sun: [120, 12, -100], turbidity: 8, rayleigh: 2.6, mieCoefficient: 0.009, mieDirectionalG: 0.9 },
      hemi: { sky: '#ffd8b8', ground: '#4a4048', intensity: 0.95 },
      sun: { color: '#ffc58a', intensity: 2.6, position: [16, 12, 2] },
      dust: '#cfcfcf',
    },
    obstacles: { types: ['car', 'bus', 'jersey', 'cone'], ramp: null, rampChance: 0, gap: [34, 20] },
    surface: 'asphalt',
    ambience: 'city',
    music: { bpm: 136, key: 0 },
    ui: { from: '#2b1d3f', to: '#ff7a45', accent: '#00b8ff' },
  },
  {
    id: 'hybrid-nature',
    order: 3,
    type: 'hybrid',
    name: 'Nature Explorer',
    tagline: 'Country lanes, parks, gravel paths and river bridges.',
    difficulty: 'Relaxed',
    length: 2200,
    timeLimit: 165,
    checkpoints: [550, 1100, 1650],
    checkpointBonus: 10,
    speedScale: 0.95,
    drift: 0.28,
    course: {
      seed: 37,
      length: 2200,
      startFlat: 90,
      hills: [
        [4, 380, 1.1],
        [1.8, 160, 0.3],
      ],
      bumps: [[0.02, 8]],
      curves: {
        type: 'winding',
        terms: [
          [0.005, 340, 1.2],
          [0.0025, 150, 0.4],
        ],
      },
      sideHills: { height: 5, crest: 60, edge: 140 },
      surfaces: [
        [380, 700, 1],
        [1000, 1250, 1],
        [1700, 1950, 1],
      ],
      bridges: [
        [820, 900, 7],
        [1480, 1545, 6],
      ],
    },
    visuals: {
      scenery: 'park',
      road: 'parkpath',
      ground: 'meadow',
      roadWidth: 9,
      background: '#c7e6f7',
      fog: { color: '#d8ebf0', near: 50, far: 220 },
      sky: { sun: [40, 80, -130], turbidity: 2.5, rayleigh: 0.8, mieCoefficient: 0.004, mieDirectionalG: 0.8 },
      hemi: { sky: '#f0f8ff', ground: '#4f6b2c', intensity: 1.15 },
      sun: { color: '#fff8e8', intensity: 2.7, position: [8, 24, 4] },
      dust: '#c9b48c',
    },
    obstacles: { types: ['log', 'puddle', 'branch', 'fence', 'rock'], ramp: null, rampChance: 0, gap: [34, 22] },
    surface: 'mixed',
    ambience: 'park',
    music: { bpm: 112, key: 3 },
    ui: { from: '#174a5a', to: '#9be15d', accent: '#ffd166' },
  },
  {
    id: 'bmx-stunts',
    order: 4,
    type: 'bmx',
    name: 'Extreme Stunts',
    tagline: 'Skatepark kickers, fun boxes and rails. Spin, flip, land it.',
    difficulty: 'Extreme',
    length: 1400,
    timeLimit: 120,
    checkpoints: [350, 700, 1050],
    checkpointBonus: 10,
    speedScale: 0.95,
    drift: 0.25,
    tricks: true,
    course: {
      seed: 51,
      length: 1400,
      startFlat: 80,
      hills: [[0.6, 300, 0.4]],
      bumps: [],
      curves: { type: 'winding', terms: [[0.0025, 260, 0.2]] },
      sideHills: null,
    },
    visuals: {
      scenery: 'skatepark',
      road: 'concrete',
      ground: 'concrete',
      roadWidth: 9,
      background: '#3a2a5c',
      fog: { color: '#4a3a6b', near: 40, far: 190 },
      sky: { sun: [-100, 4, -120], turbidity: 10, rayleigh: 3, mieCoefficient: 0.012, mieDirectionalG: 0.92 },
      hemi: { sky: '#8f86d6', ground: '#3a3340', intensity: 0.9 },
      sun: { color: '#ffd0a0', intensity: 1.9, position: [-10, 14, 6] },
      dust: '#d0ccc4',
    },
    obstacles: { types: ['funbox', 'rail', 'cone', 'barrier'], ramp: 'kicker', rampChance: 0.42, gap: [26, 18] },
    surface: 'concrete',
    ambience: 'skatepark',
    music: { bpm: 140, key: 2 },
    ui: { from: '#2a1b4d', to: '#ff3cac', accent: '#2bd2ff' },
  },
];

export const getLevel = (id) => LEVELS.find((l) => l.id === id) || LEVELS[0];
export const levelForType = (type) => LEVELS.find((l) => l.type === type) || LEVELS[0];
export const nextLevel = (id) => LEVELS.find((l) => l.order === getLevel(id).order + 1) || null;

/** star rating from time left (fraction of the limit) and tokens */
export function starsFor(level, timeLeft, tokens) {
  const frac = timeLeft / level.timeLimit;
  let stars = 1;
  if (frac > 0.12) stars++;
  if (frac > 0.25 && tokens >= 25) stars++;
  return stars;
}
