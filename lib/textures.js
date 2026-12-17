// Procedurally generated canvas textures: zero downloads, small memory footprint.
import * as THREE from 'three';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function grain(ctx, w, h, amount, seedColor = null) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function blotches(ctx, w, h, count, colors, rMin, rMax, alpha = 0.25) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * Math.random();
    ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
    ctx.beginPath();
    ctx.ellipse(Math.random() * w, Math.random() * h, rMin + Math.random() * (rMax - rMin), rMin + Math.random() * (rMax - rMin), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// Road tile covers 9 m (road width) × 9 m (length). Lane boundaries at 3 m and 6 m.
export function roadTexture(kind) {
  return memo('road-' + kind, () => {
    const S = 512;
    const [c, ctx] = makeCanvas(S, S);
    const m = S / 9; // px per metre
    if (kind === 'dirt') {
      ctx.fillStyle = '#9a7350';
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, S, S, 160, ['#7d5a3c', '#b38a62', '#6d4c31'], 6, 40, 0.35);
      // tyre ruts
      for (const lx of [1.5, 4.5, 7.5]) {
        for (const off of [-0.45, 0.45]) {
          ctx.fillStyle = 'rgba(70,45,25,0.35)';
          ctx.fillRect((lx + off) * m - 6, 0, 12, S);
        }
      }
      // edges
      ctx.fillStyle = 'rgba(60,40,20,0.5)';
      ctx.fillRect(0, 0, 0.25 * m, S);
      ctx.fillRect(S - 0.25 * m, 0, 0.25 * m, S);
      grain(ctx, S, S, 38);
    } else {
      const base = kind === 'city' ? '#3b3e44' : '#46494d';
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, S, S, 120, ['#2f3236', '#50545a', '#3a3c40'], 4, 30, 0.25);
      // tyre polish in lane centres
      for (const lx of [1.5, 4.5, 7.5]) {
        const g = ctx.createLinearGradient((lx - 0.9) * m, 0, (lx + 0.9) * m, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.5, 'rgba(0,0,0,0.12)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect((lx - 0.9) * m, 0, 1.8 * m, S);
      }
      grain(ctx, S, S, 30);
      // markings
      const edge = kind === 'city' ? '#f2f2ee' : '#f2c230';
      ctx.fillStyle = edge;
      ctx.fillRect(0.25 * m, 0, 0.15 * m, S);
      ctx.fillRect(S - 0.4 * m, 0, 0.15 * m, S);
      ctx.fillStyle = '#efefea';
      for (const lx of [3, 6]) ctx.fillRect(lx * m - 0.07 * m, 0, 0.14 * m, 3 * m);
      // worn paint
      ctx.globalCompositeOperation = 'destination-over';
      ctx.globalCompositeOperation = 'source-over';
      blotches(ctx, S, S, 40, [base], 1, 4, 0.6);
    }
    return toTexture(c, { repeat: true });
  });
}

export function groundTexture(kind) {
  return memo('ground-' + kind, () => {
    const S = 512;
    const [c, ctx] = makeCanvas(S, S);
    if (kind === 'pavement') {
      ctx.fillStyle = '#b9b6ae';
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, S, S, 60, ['#a8a59d', '#c9c6be'], 10, 50, 0.3);
      grain(ctx, S, S, 22);
      ctx.strokeStyle = 'rgba(80,78,72,0.55)';
      ctx.lineWidth = 3;
      const n = 8;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo((i * S) / n, 0);
        ctx.lineTo((i * S) / n, S);
        ctx.moveTo(0, (i * S) / n);
        ctx.lineTo(S, (i * S) / n);
        ctx.stroke();
      }
    } else if (kind === 'grass') {
      ctx.fillStyle = '#4f7a32';
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, S, S, 200, ['#3f6a27', '#5f8c3a', '#6e9a40', '#466e2c'], 8, 50, 0.4);
      for (let i = 0; i < 5000; i++) {
        ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(120,170,70,0.45)' : 'rgba(40,80,25,0.45)';
        const x = Math.random() * S;
        const y = Math.random() * S;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 3 - Math.random() * 5);
        ctx.stroke();
      }
      grain(ctx, S, S, 18);
    } else {
      ctx.fillStyle = '#c99a6b';
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, S, S, 200, ['#b9875a', '#d8ab7c', '#a8744a', '#e0b88a'], 8, 60, 0.35);
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = `rgba(${90 + Math.random() * 60},${60 + Math.random() * 40},${40},0.6)`;
        ctx.beginPath();
        ctx.arc(Math.random() * S, Math.random() * S, 1 + Math.random() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      grain(ctx, S, S, 26);
    }
    return toTexture(c, { repeat: true });
  });
}

// Building facade; tinted per building variant via material.color.
export function facadeTexture(variant) {
  return memo('facade-' + variant, () => {
    const W = 256;
    const H = 512;
    const [c, ctx] = makeCanvas(W, H);
    const [e, ectx] = makeCanvas(W, H);
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, W, H);
    const cols = variant === 0 ? 6 : variant === 1 ? 5 : 4;
    const rows = variant === 0 ? 16 : 12;
    const cw = W / cols;
    const rh = H / rows;
    if (variant === 0) {
      // glass curtain wall
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#9fc2dc');
      g.addColorStop(0.5, '#5d84a6');
      g.addColorStop(1, '#2f4b66');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(30,40,50,0.8)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= cols; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cw, 0);
        ctx.lineTo(i * cw, H);
        ctx.stroke();
      }
      ctx.lineWidth = 2;
      for (let j = 0; j <= rows; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * rh);
        ctx.lineTo(W, j * rh);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = variant === 1 ? '#e7ddcc' : '#c7826a';
      ctx.fillRect(0, 0, W, H);
      grain(ctx, W, H, 18);
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = i * cw + cw * 0.18;
          const y = j * rh + rh * 0.2;
          const w = cw * 0.64;
          const h = rh * 0.58;
          const lit = Math.random() < 0.18;
          const g = ctx.createLinearGradient(x, y, x + w, y + h);
          g.addColorStop(0, lit ? '#ffe2a8' : '#8fb0c8');
          g.addColorStop(1, lit ? '#f3b864' : '#34495c');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x, y + h, w, 3);
          if (lit) {
            ectx.fillStyle = '#ffcf80';
            ectx.fillRect(x, y, w, h);
          }
        }
      }
    }
    const map = toTexture(c, { repeat: true });
    const emissive = toTexture(e, { repeat: true });
    return { map, emissive };
  });
}

export function stripeTexture(a = '#d8231b', b = '#f5f5f2', angle = true) {
  return memo('stripe-' + a + b + angle, () => {
    const S = 128;
    const [c, ctx] = makeCanvas(S, S);
    ctx.fillStyle = b;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = a;
    for (let i = -S; i < S * 2; i += 32) {
      ctx.beginPath();
      if (angle) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 16, 0);
        ctx.lineTo(i + 16 - S, S);
        ctx.lineTo(i - S, S);
      } else {
        ctx.rect(i, 0, 16, S);
      }
      ctx.fill();
    }
    return toTexture(c, { repeat: true });
  });
}

export function labelTexture(text, color) {
  return memo('label-' + text + color, () => {
    const W = 512;
    const H = 64;
    const [c, ctx] = makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = color;
    ctx.font = '900 italic 50px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H / 2 + 2);
    return toTexture(c);
  });
}

export function glowTexture() {
  return memo('glow', () => {
    const S = 64;
    const [c, ctx] = makeCanvas(S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,240,200,0.8)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return toTexture(c);
  });
}
