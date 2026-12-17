// Mutable per-frame state. Kept outside React so the game loop never re-renders.

export const LANES = [-3, 0, 3];
export const ROAD_HALF = 4.5;
export const PLAYER_LIMIT = 3.6;

export const input = { left: false, right: false, up: false, down: false, jump: false };

export const game = {
  phase: 'idle', // idle | countdown | running | over
  countdown: 3,
  time: 0,
  distance: 0,
  score: 0,
  tokens: 0,
  lives: 3,
  speed: 0,
  baseSpeed: 14,
  x: 0,
  vx: 0,
  y: 0,
  vy: 0,
  grounded: true,
  invulnerable: 0,
  hitFlash: 0,
  shake: 0,
  mudTimer: 0,
  airtime: 0,
  stats: { speed: 4, handling: 4, jump: 4 },
};

export function resetGame(stats) {
  Object.assign(game, {
    phase: 'countdown',
    countdown: 3,
    time: 0,
    distance: 0,
    score: 0,
    tokens: 0,
    lives: 3,
    speed: 0,
    baseSpeed: 14,
    x: 0,
    vx: 0,
    y: 0,
    vy: 0,
    grounded: true,
    invulnerable: 0,
    hitFlash: 0,
    shake: 0,
    mudTimer: 0,
    airtime: 0,
    level: 0,
    bonus: 0,
    rampAir: false,
    toast: null,
    stats: { ...stats },
  });
  Object.keys(input).forEach((k) => (input[k] = false));
}

// Handy for debugging in the browser console: window.__tiGame
if (typeof window !== 'undefined') window.__tiGame = game;
