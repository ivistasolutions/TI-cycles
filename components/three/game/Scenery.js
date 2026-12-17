'use client';
// Roadside scenery: instanced, recycled props (cheap) + static horizon backdrops.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { facadeTexture, stripeTexture } from '@/lib/textures';

const rand = (a, b) => a + Math.random() * (b - a);
const side = (i) => (i % 2 === 0 ? -1 : 1);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _m2 = new THREE.Matrix4();
const _o = { x: 0, y: 0, z: 0, yaw: 0 };
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export const local = (pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));

/** Generic recycler: `count` items spaced along -Z, each drawn by several instanced parts. */
export function Recycler({ world, count, spacing, start = 25, parts, gen, jitter = true }) {
  const refs = useRef([]);
  const items = useMemo(() => {
    const arr = [];
    for (let i = 0; i < count; i++) {
      const it = { z: start - i * spacing - (jitter ? Math.random() * spacing * 0.5 : 0), i };
      gen(it, i);
      arr.push(it);
    }
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const total = count * spacing;

  const course = world.course;
  const curved = course && !course.flat;
  const write = (it, idx) => {
    if (curved) {
      course.toView(it.x, -it.z, _o, !it.flatGround);
      _e.set(0, (it.rotY || 0) + _o.yaw, 0);
      _p.set(_o.x, _o.y + (it.y || 0), _o.z);
    } else {
      _e.set(0, it.rotY || 0, 0);
      _p.set(it.x, it.y || 0, it.z);
    }
    _q.setFromEuler(_e);
    _s.set(it.sx || 1, it.sy || 1, it.sz || 1);
    _m.compose(_p, _q, _s);
    parts.forEach((p, k) => {
      const mesh = refs.current[k];
      if (!mesh) return;
      if (p.variant !== undefined && p.variant !== it.variant) {
        mesh.setMatrixAt(idx, ZERO);
      } else {
        mesh.setMatrixAt(idx, p.local ? _m2.multiplyMatrices(_m, p.local) : _m);
        if (p.colorKey && it[p.colorKey]) mesh.setColorAt(idx, it[p.colorKey]);
      }
    });
  };

  const flush = () => {
    refs.current.forEach((mesh) => {
      if (!mesh) return;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  };

  useLayoutEffect(() => {
    items.forEach(write);
    flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(() => {
    const dz = world.dz;
    if (!dz) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.z += dz;
      if (it.z > start) {
        it.z -= total;
        gen(it, i);
      }
      write(it, i);
    }
    flush();
  });

  return parts.map((p, k) => (
    <instancedMesh
      key={k}
      ref={(el) => (refs.current[k] = el)}
      args={[p.geometry, p.material, count]}
      castShadow={!!p.castShadow}
      receiveShadow={!!p.receiveShadow}
      frustumCulled={false}
    />
  ));
}

/** Layered horizon silhouette (mountains, mesas). Static: it is "infinitely" far away. */
export function Ridge({ z, width = 1200, maxH, minH = 0, seed = 1, colors, mesa = false, snow = 0, y = -1 }) {
  const geo = useMemo(() => {
    const N = 220;
    const pos = [];
    const col = [];
    const idx = [];
    const cBot = new THREE.Color(colors[0]);
    const cMid = new THREE.Color(colors[1]);
    const cTop = new THREE.Color(colors[2]);
    const cSnow = new THREE.Color('#f4f7fb');
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = (u - 0.5) * width;
      let n =
        Math.sin(u * 7.1 * seed + seed) * 0.5 +
        Math.sin(u * 17.3 + seed * 2.1) * 0.25 +
        Math.sin(u * 41.7 + seed * 3.7) * 0.12 +
        Math.sin(u * 97.1 + seed * 5.3) * 0.05;
      n = (n + 1) / 2;
      if (mesa) {
        const t = THREE.MathUtils.smoothstep(n, 0.48, 0.56);
        n = 0.18 + t * 0.75 + Math.sin(u * 211 + seed) * 0.015;
      }
      const h = minH + n * (maxH - minH);
      const cap = mesa ? Math.min(6, h * 0.12) : h * 0.35;
      pos.push(x, y, z, x, Math.max(y, h - cap - 1), z, x, h - 1, z);
      const isSnow = snow > 0 && n > snow;
      col.push(cBot.r, cBot.g, cBot.b, cMid.r, cMid.g, cMid.b);
      const top = isSnow ? cSnow : cTop;
      col.push(top.r, top.g, top.b);
      if (i < N) {
        const a = i * 3;
        const b = (i + 1) * 3;
        idx.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }, [z, width, maxH, minH, seed, colors, mesa, snow, y]);
  return (
    <mesh geometry={geo} renderOrder={-1}>
      <meshBasicMaterial vertexColors fog={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ───────────────────────── CITY ─────────────────────────
export function City({ world, noSkyline = false, glow = 0.25 }) {
  const res = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mats = [0, 1, 2].map((v) => {
      const { map, emissive } = facadeTexture(v);
      const tint = ['#ffffff', '#ffffff', '#ffffff'][v];
      return new THREE.MeshStandardMaterial({
        map,
        emissiveMap: emissive,
        emissive: '#ffb860',
        emissiveIntensity: glow,
        color: tint,
        metalness: v === 0 ? 0.55 : 0.05,
        roughness: v === 0 ? 0.22 : 0.85,
      });
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#5b5f66', roughness: 0.9 });
    const pole = new THREE.CylinderGeometry(0.07, 0.1, 1, 10).translate(0, 0.5, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#2c3036', metalness: 0.7, roughness: 0.4 });
    const lampMat = new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: '#fff1cc', emissiveIntensity: 1.4 });
    const trunk = new THREE.CylinderGeometry(0.08, 0.12, 1, 8).translate(0, 0.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 0.9 });
    const crown = new THREE.IcosahedronGeometry(1, 1);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true });
    const planter = new THREE.CylinderGeometry(0.6, 0.55, 0.5, 14).translate(0, 0.25, 0);
    const planterMat = new THREE.MeshStandardMaterial({ color: '#8d8a83', roughness: 0.8 });
    const busStop = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#bcd7ea', roughness: 0.05, metalness: 0.1, transmission: 0, transparent: true, opacity: 0.35 });
    const signMat = new THREE.MeshStandardMaterial({ color: '#E2231A', roughness: 0.4, emissive: '#E2231A', emissiveIntensity: 0.25 });
    return { box, mats, roofMat, pole, poleMat, lampMat, trunk, trunkMat, crown, leafMat, planter, planterMat, busStop, glass, signMat };
  }, [glow]);

  const skyline = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const n = 90;
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), n);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const far = i % 2;
      o.position.set(rand(-420, 420), -1, far ? rand(-330, -300) : rand(-270, -240));
      o.scale.set(rand(10, 30), rand(25, far ? 120 : 80), rand(10, 25));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(far ? '#a9bfd4' : '#8ea6bf').offsetHSL(0, 0, rand(-0.03, 0.03)));
    }
    mesh.renderOrder = -1;
    return mesh;
  }, []);

  const greens = ['#3f7d3a', '#4c8a41', '#2f6b35', '#5a9446'];

  return (
    <group>
      {!noSkyline && <primitive object={skyline} />}
      <Recycler
        world={world}
        count={30}
        spacing={11}
        parts={[0, 1, 2].flatMap((v) => [{ geometry: res.box, material: res.mats[v], variant: v, receiveShadow: false }])}
        gen={(it, i) => {
          it.variant = Math.floor(Math.random() * 3);
          it.x = side(i) * rand(15, 20);
          it.sx = rand(8, 11);
          it.sz = rand(8, 10);
          it.sy = it.variant === 0 ? rand(34, 60) : it.variant === 1 ? rand(16, 26) : rand(10, 15);
          it.rotY = 0;
        }}
      />
      <Recycler
        world={world}
        count={16}
        spacing={18}
        parts={[
          { geometry: res.pole, material: res.poleMat, local: local([0, 0, 0], [1, 7, 1]), castShadow: true },
          { geometry: res.busStop, material: res.poleMat, local: local([0.9, 6.9, 0], [1.9, 0.1, 0.14]) },
          { geometry: res.busStop, material: res.lampMat, local: local([1.6, 6.8, 0], [0.7, 0.08, 0.3]) },
        ]}
        gen={(it, i) => {
          const sd = side(i);
          it.x = sd * 5.6;
          it.rotY = sd < 0 ? 0 : Math.PI;
        }}
      />
      <Recycler
        world={world}
        count={14}
        spacing={20}
        parts={[
          { geometry: res.planter, material: res.planterMat },
          { geometry: res.trunk, material: res.trunkMat, local: local([0, 0.4, 0], [1, 2.2, 1]), castShadow: true },
          { geometry: res.crown, material: res.leafMat, local: local([0, 3.1, 0], [1.3, 1.4, 1.3]), castShadow: true, colorKey: 'col' },
        ]}
        gen={(it, i) => {
          it.x = side(i + 1) * rand(7.2, 8.2);
          it.sx = it.sy = it.sz = rand(0.85, 1.15);
          it.col = new THREE.Color(greens[(Math.random() * greens.length) | 0]);
        }}
      />
      {/* bus shelters with brand-red panels */}
      <Recycler
        world={world}
        count={4}
        spacing={70}
        parts={[
          { geometry: res.busStop, material: res.poleMat, local: local([0, 2.4, 0], [3.4, 0.12, 1.6]), castShadow: true },
          { geometry: res.busStop, material: res.glass, local: local([0, 0, 0.75], [3.4, 2.4, 0.05]) },
          { geometry: res.busStop, material: res.signMat, local: local([1.75, 0, 0], [0.08, 2.4, 1.4]) },
        ]}
        gen={(it, i) => {
          const sd = side(i);
          it.x = sd * 8.5;
          it.rotY = sd < 0 ? Math.PI / 2 : -Math.PI / 2;
        }}
      />
    </group>
  );
}

// ───────────────────────── NATURE ─────────────────────────
function Nature({ world }) {
  const res = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.12, 0.2, 1, 7).translate(0, 0.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5b4331', roughness: 0.95 });
    const cone = new THREE.ConeGeometry(1, 1, 14).translate(0, 0.5, 0);
    const pine = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true });
    const bush = new THREE.IcosahedronGeometry(1, 1);
    const rock = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#8a8780', roughness: 0.95, flatShading: true });
    const post = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5a3c', roughness: 0.9 });
    const flower = new THREE.IcosahedronGeometry(1, 0);
    const flowerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
    return { trunk, trunkMat, cone, pine, bush, rock, rockMat, post, wood, flower, flowerMat };
  }, []);
  const greens = ['#2f5d2e', '#356b33', '#294f2a', '#3d7238', '#24452a'];
  const bushes = ['#4f7f35', '#5d8e3b', '#43702f'];
  const flowers = ['#f2d14b', '#ffffff', '#e86a92', '#f39b3c'];
  const colors = useMemo(
    () => ({
      far: ['#cfe3ea', '#a9c3d3', '#8fb0c6'],
      mid: ['#cfe3ea', '#7c9d8c', '#5f8a6e'],
      near: ['#cfe3ea', '#5f8250', '#4d7444'],
    }),
    []
  );

  return (
    <group>
      <Ridge z={-340} maxH={150} minH={40} seed={1.3} colors={colors.far} snow={0.78} />
      <Ridge z={-300} maxH={80} minH={20} seed={2.7} colors={colors.mid} />
      <Ridge z={-260} maxH={40} minH={10} seed={4.1} colors={colors.near} />
      <Recycler
        world={world}
        count={90}
        spacing={3.2}
        parts={[
          { geometry: res.trunk, material: res.trunkMat, local: local([0, 0, 0], [1, 1.6, 1]), castShadow: true },
          { geometry: res.cone, material: res.pine, local: local([0, 1.2, 0], [1.7, 2.8, 1.7]), castShadow: true, colorKey: 'col' },
          { geometry: res.cone, material: res.pine, local: local([0, 2.6, 0], [1.35, 2.4, 1.35]), castShadow: true, colorKey: 'col' },
          { geometry: res.cone, material: res.pine, local: local([0, 3.9, 0], [0.95, 2.1, 0.95]), castShadow: true, colorKey: 'col' },
        ]}
        gen={(it, i) => {
          const near = Math.random() < 0.35;
          it.x = side(i) * (near ? rand(8, 13) : rand(13, 55));
          const s = rand(0.8, 1.7) * (near ? 1 : 1.25);
          it.sx = it.sz = s;
          it.sy = s * rand(0.9, 1.25);
          it.rotY = rand(0, 6);
          it.col = new THREE.Color(greens[(Math.random() * greens.length) | 0]);
        }}
      />
      <Recycler
        world={world}
        count={40}
        spacing={7}
        parts={[{ geometry: res.bush, material: res.pine, colorKey: 'col', castShadow: true }]}
        gen={(it, i) => {
          it.x = side(i) * rand(5.6, 9);
          it.y = 0.1;
          it.sx = rand(0.5, 1.1);
          it.sy = it.sx * 0.65;
          it.sz = it.sx * rand(0.8, 1.3);
          it.col = new THREE.Color(bushes[(Math.random() * bushes.length) | 0]);
        }}
      />
      <Recycler
        world={world}
        count={60}
        spacing={4.5}
        parts={[{ geometry: res.flower, material: res.flowerMat, colorKey: 'col' }]}
        gen={(it, i) => {
          it.x = side(i) * rand(5.2, 12);
          it.y = 0.08;
          it.sx = it.sy = it.sz = rand(0.06, 0.12);
          it.col = new THREE.Color(flowers[(Math.random() * flowers.length) | 0]);
        }}
      />
      <Recycler
        world={world}
        count={18}
        spacing={15}
        parts={[{ geometry: res.rock, material: res.rockMat, castShadow: true }]}
        gen={(it, i) => {
          it.x = side(i) * rand(6, 20);
          it.sx = rand(0.6, 2.2);
          it.sy = it.sx * rand(0.5, 0.8);
          it.sz = it.sx * rand(0.8, 1.2);
          it.rotY = rand(0, 6);
        }}
      />
      {/* wooden roadside fence: post + two rails per segment */}
      <Recycler
        world={world}
        count={60}
        spacing={4}
        parts={[
          { geometry: res.post, material: res.wood, local: local([0, 0, 0], [0.14, 1.05, 0.14]), castShadow: true },
          { geometry: res.post, material: res.wood, local: local([0, 0.75, -4], [0.06, 0.12, 8.02]) },
          { geometry: res.post, material: res.wood, local: local([0, 0.4, -4], [0.06, 0.12, 8.02]) },
        ]}
        jitter={false}
        gen={(it, i) => {
          it.x = i % 2 ? 5.3 : -5.3;
        }}
      />
    </group>
  );
}

// ───────────────────────── ADVENTURE ─────────────────────────
function Adventure({ world }) {
  const res = useMemo(() => {
    const rock = new THREE.DodecahedronGeometry(1, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true });
    const post = new THREE.CylinderGeometry(0.06, 0.06, 1, 8).translate(0, 0.5, 0);
    const postMat = new THREE.MeshStandardMaterial({ map: stripeTexture('#E2231A', '#f4f4f0', false), roughness: 0.6 });
    postMat.map.repeat.set(1, 3);
    const flag = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
    const flagMat = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7 });
    const tyre = new THREE.TorusGeometry(0.42, 0.17, 10, 22).rotateX(Math.PI / 2);
    const tyreMat = new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.9 });
    const shrub = new THREE.IcosahedronGeometry(1, 0);
    const shrubMat = new THREE.MeshStandardMaterial({ color: '#7d7a3a', roughness: 0.9, flatShading: true });
    const banner = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const bannerMat = new THREE.MeshStandardMaterial({ color: '#E2231A', roughness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: '#2d2f33', metalness: 0.7, roughness: 0.4 });
    return { rock, rockMat, post, postMat, flag, flagMat, tyre, tyreMat, shrub, shrubMat, banner, bannerMat, steel };
  }, []);
  const rockCols = ['#b8643a', '#a35632', '#c97b4a', '#9a4e2d', '#d28a58'];
  const colors = useMemo(
    () => ({
      far: ['#efc49a', '#e3a982', '#d89574'],
      mid: ['#efc49a', '#cf7f55', '#b9643e'],
      near: ['#efc49a', '#b86a42', '#a3542f'],
    }),
    []
  );

  return (
    <group>
      <Ridge z={-340} maxH={120} minH={20} seed={3.3} colors={colors.far} mesa />
      <Ridge z={-300} maxH={75} minH={8} seed={5.9} colors={colors.mid} mesa />
      <Ridge z={-260} maxH={35} minH={4} seed={7.2} colors={colors.near} />
      <Recycler
        world={world}
        count={50}
        spacing={5}
        parts={[{ geometry: res.rock, material: res.rockMat, colorKey: 'col', castShadow: true }]}
        gen={(it, i) => {
          const big = Math.random() < 0.3;
          it.x = side(i) * (big ? rand(16, 45) : rand(6.5, 16));
          it.sx = big ? rand(3, 7) : rand(0.4, 1.6);
          it.sy = it.sx * rand(0.5, 1.1);
          it.sz = it.sx * rand(0.7, 1.2);
          it.y = -it.sy * 0.2;
          it.rotY = rand(0, 6);
          it.col = new THREE.Color(rockCols[(Math.random() * rockCols.length) | 0]);
        }}
      />
      <Recycler
        world={world}
        count={30}
        spacing={9}
        parts={[
          { geometry: res.post, material: res.postMat, local: local([0, 0, 0], [1, 1.6, 1]), castShadow: true },
          { geometry: res.flag, material: res.flagMat, local: local([0, 1.4, 0], [0.55, 0.32, 1], [0, Math.PI / 2, 0]), colorKey: 'col' },
        ]}
        gen={(it, i) => {
          it.x = side(i) * 5.3;
          it.rotY = side(i) < 0 ? 0 : Math.PI;
          it.col = new THREE.Color(i % 4 < 2 ? '#E2231A' : '#FFB81C');
        }}
      />
      <Recycler
        world={world}
        count={8}
        spacing={34}
        parts={[0, 1, 2].map((k) => ({ geometry: res.tyre, material: res.tyreMat, local: local([0, 0.17 + k * 0.33, 0]), castShadow: true }))}
        gen={(it, i) => {
          it.x = side(i) * rand(6.2, 7);
        }}
      />
      <Recycler
        world={world}
        count={40}
        spacing={6}
        parts={[{ geometry: res.shrub, material: res.shrubMat, castShadow: true }]}
        gen={(it, i) => {
          it.x = side(i) * rand(6, 22);
          it.sx = rand(0.3, 0.8);
          it.sy = it.sx * 0.7;
          it.sz = it.sx;
        }}
      />
      {/* start-line style gantries every ~250 m with brand banner */}
      <Recycler
        world={world}
        count={2}
        spacing={160}
        parts={[
          { geometry: res.banner, material: res.steel, local: local([-6, 0, 0], [0.3, 5.5, 0.3]), castShadow: true },
          { geometry: res.banner, material: res.steel, local: local([6, 0, 0], [0.3, 5.5, 0.3]), castShadow: true },
          { geometry: res.banner, material: res.bannerMat, local: local([0, 4.6, 0], [12.3, 0.9, 0.2]), castShadow: true },
        ]}
        gen={(it) => {
          it.x = 0;
        }}
      />
    </group>
  );
}

export default function Scenery({ env, world }) {
  if (env.id === 'city') return <City world={world} />;
  if (env.id === 'nature') return <Nature world={world} />;
  return <Adventure world={world} />;
}
