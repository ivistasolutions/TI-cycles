// ─────────────────────────────────────────────────────────────────────────────
// Course engine: a ridden path with hills, curves, side terrain, surfaces and bridges.
//
// The game is a "treadmill": the rider stays at the origin and the world flows past.
// A course converts path coordinates (lateral offset `ox`, distance ahead `s`) into
// view coordinates relative to the rider, exactly following the curved, hilly path.
// Endless mode uses FLAT_COURSE, so its behaviour is unchanged.
// ─────────────────────────────────────────────────────────────────────────────

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// small deterministic RNG so every attempt at a level gets the same course
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FLAT_COURSE = {
  flat: true,
  length: Infinity,
  d0: 0,
  setPlayer(d) {
    this.d0 = d;
  },
  toView(ox, s, out) {
    out.x = ox;
    out.y = 0;
    out.z = -s;
    out.yaw = 0;
    return out;
  },
  heightAhead: () => 0,
  groundAt: () => 0,
  slope: () => 0,
  curvature: () => 0,
  heading: () => 0,
  surfaceAt: () => 0,
  onBridge: () => false,
};

/**
 * spec: {
 *   length, seed, startFlat,
 *   hills: [[amp, wavelength, phase]], bumps: [[amp, wavelength]],
 *   curves: { type: 'winding', terms: [[kappa, wavelength, phase]] }
 *         | { type: 'sharp', straight: [min,max], turn: [min,max], kappa: [min,max] } | null,
 *   sideHills: { height, crest, edge } | null,     // terrain rising beside the road
 *   surfaces: [[from, to, id]],                     // road surface ids (0 asphalt, 1 gravel, 2 planks)
 *   bridges: [[from, to, depth]],                   // river valleys crossed on a bridge
 * }
 */
export function buildCourse(spec) {
  const N = Math.ceil(spec.length + 800);
  const H = new Float32Array(N);
  const K = new Float32Array(N);
  const TH = new Float32Array(N);
  const PX = new Float32Array(N);
  const PZ = new Float32Array(N);
  const SURF = new Uint8Array(N);
  const startFlat = spec.startFlat ?? 80;
  const rand = rng(spec.seed || 1);

  // elevation
  for (let i = 0; i < N; i++) {
    let h = 0;
    for (const [a, w, p] of spec.hills || []) h += a * Math.sin((2 * Math.PI * i) / w + p);
    let b = 0;
    for (const [a, w] of spec.bumps || []) b += a * Math.sin((2 * Math.PI * i) / w + a * 97);
    H[i] = (h + b) * smooth(0, startFlat, i);
  }
  // keep bridge decks level-ish: blend towards the span average
  for (const [from, to] of spec.bridges || []) {
    let avg = 0;
    for (let i = from; i <= to; i++) avg += H[i];
    avg /= to - from + 1;
    for (let i = Math.max(0, from - 30); i < Math.min(N, to + 30); i++) {
      const w = smooth(from - 30, from, i) * (1 - smooth(to, to + 30, i));
      H[i] = H[i] * (1 - w) + avg * w;
    }
  }

  // curvature
  const c = spec.curves;
  if (c?.type === 'winding') {
    for (let i = 0; i < N; i++) {
      let k = 0;
      for (const [a, w, p] of c.terms) k += a * Math.sin((2 * Math.PI * i) / w + p);
      K[i] = k * smooth(0, startFlat, i);
    }
  } else if (c?.type === 'sharp') {
    let i = startFlat;
    let dir = rand() < 0.5 ? -1 : 1;
    const turns = [];
    while (i < N) {
      i += Math.floor(c.straight[0] + rand() * (c.straight[1] - c.straight[0]));
      const len = Math.floor(c.turn[0] + rand() * (c.turn[1] - c.turn[0]));
      const kap = dir * (c.kappa[0] + rand() * (c.kappa[1] - c.kappa[0]));
      for (let j = 0; j < len && i + j < N; j++) {
        const ease = smooth(0, 12, j) * (1 - smooth(len - 12, len, j));
        K[i + j] = kap * ease;
      }
      turns.push({ from: i, to: i + len, dir });
      i += len;
      dir = rand() < 0.75 ? -dir : dir;
    }
    spec._turns = turns;
  }
  for (let i = 1; i < N; i++) {
    TH[i] = TH[i - 1] + K[i - 1];
    PX[i] = PX[i - 1] + Math.sin(TH[i - 1]);
    PZ[i] = PZ[i - 1] + Math.cos(TH[i - 1]);
  }

  for (const [from, to, id] of spec.surfaces || []) for (let i = Math.max(0, from); i < Math.min(N, to); i++) SURF[i] = id;
  for (const [from, to] of spec.bridges || []) for (let i = from; i < to; i++) SURF[i] = 2;

  const lerpArr = (arr, d) => {
    if (d <= 0) return arr[0] + (arr === PX ? Math.sin(TH[0]) * d : arr === PZ ? Math.cos(TH[0]) * d : 0);
    if (d >= N - 1) {
      const last = N - 1;
      if (arr === PX) return PX[last] + Math.sin(TH[last]) * (d - last);
      if (arr === PZ) return PZ[last] + Math.cos(TH[last]) * (d - last);
      return arr[last];
    }
    const i = d | 0;
    const f = d - i;
    return arr[i] + (arr[i + 1] - arr[i]) * f;
  };

  const side = spec.sideHills;
  const bridges = spec.bridges || [];
  const sideSeedA = rand() * 10;
  const sideSeedB = rand() * 10;

  const course = {
    flat: false,
    spec,
    length: spec.length,
    turns: spec._turns || [],
    d0: 0,
    px0: 0,
    pz0: 0,
    th0: 0,
    h0: 0,
    cos0: 1,
    sin0: 0,
    H: (d) => lerpArr(H, d),
    setPlayer(d) {
      this.d0 = d;
      this.px0 = lerpArr(PX, d);
      this.pz0 = lerpArr(PZ, d);
      this.th0 = lerpArr(TH, d);
      this.h0 = lerpArr(H, d);
      this.cos0 = Math.cos(this.th0);
      this.sin0 = Math.sin(this.th0);
    },
    /** terrain height (absolute) beside the road at lateral offset ox, distance D */
    groundAbs(ox, D) {
      let g = lerpArr(H, D);
      const ax = Math.abs(ox);
      if (side) {
        const rise = smooth(6, side.crest, ax) * (1 - smooth(side.crest + 10, side.edge, ax));
        const vary = 0.55 + 0.45 * Math.sin(D * 0.013 + (ox < 0 ? sideSeedA : sideSeedB)) * Math.sin(D * 0.031 + ox * 0.02);
        g += side.height * rise * vary;
      }
      for (const [from, to, depth] of bridges) {
        if (D > from - 40 && D < to + 40) {
          const mid = (from + to) / 2;
          const half = (to - from) / 2 + 20;
          const t = Math.max(0, 1 - ((D - mid) / half) ** 2);
          g -= depth * t * (ax < 5 ? 1 : 1);
        }
      }
      return g;
    },
    /** view coordinates of a point at lateral ox, distance ahead s (s<0 = behind) */
    toView(ox, s, out, withGround = false) {
      const D = this.d0 + s;
      const th = lerpArr(TH, D);
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const dx = lerpArr(PX, D) - this.px0 + ox * ct;
      const dz = lerpArr(PZ, D) - this.pz0 - ox * st;
      out.x = dx * this.cos0 - dz * this.sin0;
      out.z = -(dx * this.sin0 + dz * this.cos0);
      out.y = (withGround ? this.groundAbs(ox, D) : lerpArr(H, D)) - this.h0;
      out.yaw = -(th - this.th0);
      return out;
    },
    heightAhead(s) {
      return lerpArr(H, this.d0 + s) - this.h0;
    },
    groundAt(ox, s) {
      return this.groundAbs(ox, this.d0 + s) - this.h0;
    },
    slope(d = this.d0) {
      return (lerpArr(H, d + 1) - lerpArr(H, d - 1)) / 2;
    },
    curvature(d = this.d0) {
      return lerpArr(K, d);
    },
    heading(d = this.d0) {
      return lerpArr(TH, d);
    },
    surfaceAt(d) {
      const i = Math.max(0, Math.min(N - 1, Math.round(d)));
      return SURF[i];
    },
    onBridge(d) {
      return bridges.some(([a, b]) => d >= a && d <= b);
    },
  };
  return course;
}
