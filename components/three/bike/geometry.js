// Frame key points for the TEMPORARY procedural bikes (metres; bike faces -Z, +X = rider's right).
// Replace with real GLB models via lib/bikes.js – these only exist so the game is playable without them.
import * as THREE from 'three';

const v = (x, y, z) => new THREE.Vector3(x, y, z);

const STYLES = {
  hybrid: {
    wheelR: 0.35,
    tyre: 0.02,
    rimDepth: 0.02,
    tube: 0.024,
    RA: v(0, 0.35, 0.5),
    FA: v(0, 0.35, -0.56),
    BB: v(0, 0.28, 0.06),
    STtop: v(0, 0.86, 0.24),
    TTrear: v(0, 0.83, 0.228),
    SSjoin: v(0, 0.81, 0.222),
    HTtop: v(0, 0.88, -0.4),
    HTbot: v(0, 0.72, -0.445),
    saddle: v(0, 1.0, 0.28),
    stemEnd: v(0, 0.93, -0.48),
    barHalf: 0.3,
    grip: v(0.28, 0.93, -0.48),
    shoulder: v(0.19, 1.4, -0.12),
    hip: v(0.09, 1.03, 0.28),
    disc: true,
    fork: 'rigid',
  },
  mtb: {
    wheelR: 0.36,
    tyre: 0.042,
    rimDepth: 0.022,
    tube: 0.03,
    RA: v(0, 0.36, 0.5),
    FA: v(0, 0.36, -0.6),
    BB: v(0, 0.31, 0.06),
    STtop: v(0, 0.8, 0.22),
    TTrear: v(0, 0.76, 0.21),
    SSjoin: v(0, 0.74, 0.205),
    HTtop: v(0, 0.9, -0.42),
    HTbot: v(0, 0.76, -0.46),
    saddle: v(0, 1.0, 0.27),
    stemEnd: v(0, 0.96, -0.48),
    barHalf: 0.36,
    grip: v(0.33, 0.97, -0.49),
    shoulder: v(0.2, 1.38, -0.14),
    hip: v(0.09, 1.03, 0.27),
    disc: true,
    fork: 'suspension',
  },
  roadster: {
    wheelR: 0.36,
    tyre: 0.024,
    rimDepth: 0.018,
    tube: 0.022,
    RA: v(0, 0.36, 0.56),
    FA: v(0, 0.36, -0.58),
    BB: v(0, 0.28, 0.06),
    STtop: v(0, 0.9, 0.26),
    TTrear: v(0, 0.86, 0.25),
    SSjoin: v(0, 0.86, 0.25),
    HTtop: v(0, 0.86, -0.4),
    HTbot: v(0, 0.68, -0.45),
    saddle: v(0, 1.03, 0.3),
    stemEnd: v(0, 1.0, -0.42),
    barHalf: 0.28,
    grip: v(0.27, 1.0, -0.24),
    shoulder: v(0.19, 1.5, 0.06),
    hip: v(0.09, 1.06, 0.3),
    disc: false,
    fork: 'rigid',
    mudguards: true,
    carrier: true,
  },
};


// Derived styles matched to the supplied product photos.
STYLES.city = { ...STYLES.hybrid, disc: false, tyre: 0.017, TTrear: v(0, 0.85, 0.232), SSjoin: v(0, 0.83, 0.228), HTtop: v(0, 0.89, -0.4) };
STYLES.ebike = { ...STYLES.mtb, wheelR: 0.37, tyre: 0.034, RA: v(0, 0.37, 0.52), FA: v(0, 0.37, -0.62), STtop: v(0, 0.84, 0.22), TTrear: v(0, 0.8, 0.212), SSjoin: v(0, 0.78, 0.207), battery: true };
STYLES.kids = { ...STYLES.mtb, disc: false, mudguards: true, chainGuard: true, scale: 0.78, tyre: 0.038 };
STYLES.ladies = {
  wheelR: 0.36,
  tyre: 0.026,
  rimDepth: 0.018,
  tube: 0.024,
  RA: v(0, 0.36, 0.55),
  FA: v(0, 0.36, -0.6),
  BB: v(0, 0.28, 0.06),
  STtop: v(0, 0.86, 0.24),
  TTrear: null,
  SSjoin: v(0, 0.8, 0.222),
  HTtop: v(0, 0.92, -0.44),
  HTbot: v(0, 0.72, -0.485),
  saddle: v(0, 1.03, 0.28),
  stemEnd: v(0, 1.06, -0.46),
  barHalf: 0.27,
  grip: v(0.27, 1.03, -0.27),
  shoulder: v(0.19, 1.5, 0.04),
  hip: v(0.09, 1.07, 0.28),
  stepCurve: [v(0, 0.84, -0.455), v(0, 0.6, -0.2), v(0, 0.43, 0.1)],
  disc: false,
  fork: 'rigid',
  swept: true,
  mudguards: true,
  chainGuard: true,
  carrier: true,
  basket: true,
  sprung: true,
};
STYLES.roadster.swept = true;
STYLES.roadster.chainGuard = true;

export function getStyle(style) {
  return STYLES[style] || STYLES.hybrid;
}

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();

// Orient an object (built along +Y, unit length) between points a and b.
export function placeBetween(obj, a, b) {
  tmp.subVectors(b, a);
  const len = tmp.length();
  obj.position.copy(a).addScaledVector(tmp, 0.5);
  obj.quaternion.setFromUnitVectors(UP, tmp.normalize());
  obj.scale.set(1, len, 1);
}

// Two-bone IK: returns joint position for root a reaching target t.
export function solveIK(a, t, l1, l2, pole, out) {
  const dir = tmp.subVectors(t, a);
  let d = dir.length();
  dir.normalize();
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.001), l1 + l2 - 0.001);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return out.copy(a).addScaledVector(dir, along).addScaledVector(p, h);
}
