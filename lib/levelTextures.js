// Procedural surface textures for career levels, each with a matching normal map.
// Generated once on a canvas: no downloads, small GPU footprint.
import * as THREE from 'three';

const cache = new Map();
const memo = (k, fn) => (cache.has(k) ? cache.get(k) : (cache.set(k, fn()), cache.get(k)));

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// tileable value noise (wraps at `period` cells)
function makeNoise(seed) {
  const perm = new Uint8Array(512);
  let s = seed * 9301 + 49297;
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const val = (x, y, p) => perm[(perm[((x % p) + p) % p] + (((y % p) + p) % p)) & 255] / 255;
  return (x, y, period) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = val(xi, yi, period);
    const b = val(xi + 1, yi, period);
    const c = val(xi, yi + 1, period);
    const d = val(xi + 1, yi + 1, period);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm(n, x, y, base, oct = 4) {
  let a = 0.5;
  let f = 1;
  let t = 0;
  for (let i = 0; i < oct; i++) {
    t += a * n(x * f, y * f, base * f);
    a *= 0.5;
    f *= 2;
  }
  return t / 0.9375;
}

function toTex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function normalFromHeight(height, S, strength) {
  const [c, ctx] = canvas(S);
  const img = ctx.createImageData(S, S);
  const d = img.data;
  const at = (x, y) => height[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * S + x) * 4;
      d[i] = ((-dx / l) * 0.5 + 0.5) * 255;
      d[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      d[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTex(c, { srgb: false });
}

/** Build colour + normal from per-pixel functions. fn(u,v) → [r,g,b,height] (u,v in 0..1) */
function bake(key, S, fn, strength = 3) {
  return memo(key, () => {
    const [c, ctx] = canvas(S);
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const H = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const [r, g, b, h] = fn(x / S, y / S, x, y);
        const i = (y * S + x) * 4;
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
        d[i + 3] = 255;
        H[y * S + x] = h;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { map: toTex(c), normalMap: normalFromHeight(H, S, strength), canvas: c, ctx };
  });
}

const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];
const sstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// Road textures span the 9 m road width (u) and 9 m of length (v).
export function roadSurface(kind) {
  const n = makeNoise(kind.length * 7 + 3);
  const n2 = makeNoise(kind.length * 13 + 5);
  const S = 512;
  if (kind === 'trail') {
    // muddy single-track: wet mud ruts in the middle, packed dirt, stones, grassy verges
    return bake('trail', S, (u, v) => {
      const big = fbm(n, u * 6, v * 6, 6);
      const fine = fbm(n2, u * 48, v * 48, 48, 3);
      const edge = Math.abs(u - 0.5) * 2; // 0 centre → 1 edges
      const rut = Math.max(Math.exp(-(((u - 0.38) / 0.035) ** 2)), Math.exp(-(((u - 0.62) / 0.035) ** 2))) * (0.6 + 0.4 * big);
      const wet = sstep(0.55, 0.7, big + 0.25 * (1 - edge) - 0.1 * edge);
      let col = mix3([118, 88, 60], [92, 66, 44], fine);
      col = mix3(col, [58, 40, 26], wet * 0.85);
      col = mix3(col, [50, 34, 22], rut * 0.7);
      const stones = fine > 0.78 ? (fine - 0.78) * 4 : 0;
      col = mix3(col, [150, 140, 128], Math.min(1, stones * 1.4) * (1 - wet));
      const verge = sstep(0.78, 0.98, edge + (big - 0.5) * 0.25);
      col = mix3(col, mix3([78, 104, 42], [104, 128, 56], fine), verge);
      const shine = wet * 0.12;
      const h = big * 0.5 + fine * 0.35 - rut * 0.6 - wet * 0.25 + stones * 0.6 + verge * 0.3;
      return [col[0] * (1 + shine), col[1] * (1 + shine), col[2] * (1 + shine), h];
    }, 4.5);
  }
  if (kind === 'cityfast' || kind === 'parkpath') {
    const city = kind === 'cityfast';
    return bake(kind, S, (u, v) => {
      const fine = fbm(n2, u * 64, v * 64, 64, 3);
      const big = fbm(n, u * 5, v * 5, 5);
      const base = city ? 52 : 92;
      let c = base + (fine - 0.5) * 26 + (big - 0.5) * 14;
      let col = city ? [c, c + 1, c + 4] : [c + 4, c + 2, c - 2];
      // lane markings: dashed lane lines at 3 m and 6 m, solid edge lines
      const mU = u * 9;
      const dash = v * 9 % 9 < 4;
      const lane = (Math.abs(mU - 3) < 0.07 || Math.abs(mU - 6) < 0.07) && dash;
      const edge = Math.abs(mU - 0.35) < 0.08 || Math.abs(mU - 8.65) < 0.08;
      if (city && (lane || edge)) col = edge ? [235, 200, 60] : [236, 236, 230];
      if (!city && Math.abs(mU - 4.5) < 0.06 && dash) col = [230, 226, 210];
      // worn tyre lines
      const wear = Math.exp(-(((mU % 3) - 1.5) ** 2) / 0.3) * 0.08;
      col = col.map((x) => x * (1 - wear));
      const edgeDirt = city ? 0 : sstep(0.42, 0.5, Math.abs(u - 0.5));
      col = mix3(col, [110, 120, 60], edgeDirt * 0.8);
      return [...col, fine * 0.35 + big * 0.15];
    }, city ? 1.5 : 2);
  }
  if (kind === 'gravel') {
    return bake('gravel', S, (u, v) => {
      const fine = fbm(n2, u * 90, v * 90, 90, 3);
      const mid = fbm(n, u * 24, v * 24, 24, 3);
      const pebble = Math.max(0, fine - 0.55) * 3;
      let col = mix3([162, 146, 120], [120, 106, 86], mid);
      col = mix3(col, [196, 186, 168], Math.min(1, pebble));
      const edge = sstep(0.42, 0.5, Math.abs(u - 0.5));
      col = mix3(col, [96, 120, 56], edge * 0.8);
      return [...col, fine * 0.8 + mid * 0.3];
    }, 5);
  }
  if (kind === 'planks') {
    return bake('planks', S, (u, v) => {
      const plankW = 1 / 30; // 30 planks per 9 m tile (along v)
      const pv = (v % plankW) / plankW;
      const id = Math.floor(v / plankW);
      const gap = pv < 0.06 ? 1 : 0;
      const grain = fbm(n, u * 4 + id * 3.1, v * 120, 4, 3);
      const tone = 0.85 + ((id * 37) % 10) / 40;
      let col = [128 * tone, 92 * tone, 62 * tone];
      col = mix3(col, [86, 60, 40], grain * 0.5);
      if (gap) col = [36, 26, 20];
      const rail = Math.abs(u - 0.5) > 0.47 ? 1 : 0;
      if (rail) col = [70, 52, 38];
      return [...col, gap ? 0 : 0.6 + grain * 0.3];
    }, 4);
  }
  // concrete (skatepark)
  return bake('concrete', S, (u, v) => {
    const fine = fbm(n2, u * 80, v * 80, 80, 3);
    const big = fbm(n, u * 6, v * 6, 6);
    let c = 168 + (fine - 0.5) * 18 + (big - 0.5) * 24;
    const joint = (v * 3) % 1 < 0.008 || Math.abs(u - 0.5) < 0.002 ? 1 : 0;
    let col = [c, c - 2, c - 6];
    if (joint) col = [110, 106, 100];
    const marks = Math.max(0, fbm(n, u * 3, v * 40, 3, 2) - 0.62) * 2;
    col = col.map((x) => x * (1 - marks * 0.25));
    return [...col, fine * 0.25 + (joint ? -0.6 : 0)];
  }, 2.2);
}

// Ground textures tile every 10 m.
export function groundSurface(kind) {
  const n = makeNoise(kind.length * 11 + 17);
  const n2 = makeNoise(kind.length * 5 + 2);
  const S = 512;
  if (kind === 'forest' || kind === 'meadow') {
    const forest = kind === 'forest';
    return bake('g-' + kind, S, (u, v) => {
      const big = fbm(n, u * 4, v * 4, 4);
      const fine = fbm(n2, u * 70, v * 70, 70, 3);
      const blades = fbm(n2, u * 160, v * 40, 160, 2);
      let col = forest ? mix3([54, 82, 32], [86, 112, 44], big) : mix3([88, 130, 50], [126, 160, 66], big);
      col = mix3(col, forest ? [40, 60, 24] : [70, 110, 40], blades * 0.6);
      if (forest) {
        const dirt = sstep(0.62, 0.75, big + fine * 0.2);
        col = mix3(col, [96, 74, 50], dirt * 0.8); // bare earth + needles
      } else if (fine > 0.86) {
        col = [235, 210, 90]; // tiny flowers
      }
      return [...col, fine * 0.5 + blades * 0.4];
    }, 3.5);
  }
  if (kind === 'concrete') return roadSurface('concrete');
  // pavement (city)
  return bake('g-pavement', S, (u, v) => {
    const fine = fbm(n2, u * 64, v * 64, 64, 3);
    const tile = (u * 8) % 1 < 0.03 || (v * 8) % 1 < 0.03;
    let c = 176 + (fine - 0.5) * 22;
    const col = tile ? [118, 114, 108] : [c, c - 3, c - 8];
    return [...col, tile ? 0 : fine * 0.3];
  }, 2);
}
