'use client';
// Scenery sets for the career levels. Everything is instanced and recycled along the
// course, so even the dense forest stays cheap. Horizon backdrops turn with the trail.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Recycler, Ridge, City, local } from './Scenery';
import { stripeTexture } from '@/lib/textures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Natural-looking pine: jagged, drooping tiers with darker interiors + needle texture.
function pineGeometry(seed = 1) {
  let s = seed * 7919;
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tiers = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const r = 1.9 * (1 - t * 0.82);
    const h = 2.0 * (1 - t * 0.35);
    const g = new THREE.ConeGeometry(r, h, 12, 2, true);
    const pos = g.attributes.position;
    const col = [];
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      const tip = y > h / 2 - 1e-3;
      if (!tip) {
        const f = 1 + (R() - 0.5) * 0.36;
        pos.setX(k, pos.getX(k) * f);
        pos.setZ(k, pos.getZ(k) * f);
        if (y < -h / 2 + 1e-3) pos.setY(k, y - 0.18 * r * R()); // droopy branch tips
      }
      const shade = 0.55 + 0.45 * ((y + h / 2) / h);
      col.push(shade, shade, shade);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.translate(0, h / 2 + 0.9 + i * 1.3, 0);
    tiers.push(g);
  }
  const merged = mergeGeometries(tiers);
  merged.computeVertexNormals();
  return merged;
}

function needleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#8a8a8a';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const v = 90 + Math.random() * 165;
    x.strokeStyle = `rgb(${v},${v},${v})`;
    x.lineWidth = 1 + Math.random() * 1.5;
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + (Math.random() - 0.5) * 6, py + 6 + Math.random() * 10);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const rand = (a, b) => a + Math.random() * (b - a);
const side = (i) => (i % 2 === 0 ? -1 : 1);
const pickCol = (arr) => new THREE.Color(arr[(Math.random() * arr.length) | 0]);

/** Horizon that rotates with the course heading so turns feel real. */
function Backdrop({ course, children, sink = 0.12 }) {
  const ref = useRef();
  useFrame(() => {
    if (!ref.current) return;
    ref.current.rotation.y = course.th0;
    ref.current.position.y = -course.h0 * sink;
  });
  return <group ref={ref}>{children}</group>;
}

/** Items fixed at specific course distances (turn signs, bridge railings…). */
function CoursePlaced({ course, items, parts }) {
  const refs = useRef([]);
  const m = useMemo(() => ({ mat: new THREE.Matrix4(), m2: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), o: { x: 0, y: 0, z: 0, yaw: 0 }, zero: new THREE.Matrix4().makeScale(0, 0, 0) }), []);
  useFrame(() => {
    items.forEach((it, i) => {
      const sAhead = it.D - course.d0;
      const visible = sAhead > -40 && sAhead < 420;
      if (visible) {
        course.toView(it.ox, sAhead, m.o, !!it.ground);
        m.e.set(0, (it.rotY || 0) + m.o.yaw, 0);
        m.q.setFromEuler(m.e);
        m.p.set(m.o.x, m.o.y + (it.y || 0), m.o.z);
        m.s.set(it.sx || 1, it.sy || 1, it.sz || 1);
        m.mat.compose(m.p, m.q, m.s);
      }
      parts.forEach((p, k) => {
        const mesh = refs.current[k];
        if (!mesh) return;
        mesh.setMatrixAt(i, visible ? (p.local ? m.m2.multiplyMatrices(m.mat, p.local) : m.mat) : m.zero);
      });
    });
    refs.current.forEach((mesh) => mesh && (mesh.instanceMatrix.needsUpdate = true));
  });
  if (!items.length) return null;
  return parts.map((p, k) => (
    <instancedMesh key={k} ref={(el) => (refs.current[k] = el)} args={[p.geometry, p.material, items.length]} castShadow={!!p.castShadow} receiveShadow frustumCulled={false} />
  ));
}

// God rays through the canopy + a glowing low sun (golden-hour forest look).
function shaftTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 256);
  x.globalCompositeOperation = 'destination-in';
  const h = x.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.5, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = h;
  x.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  return t;
}

function LightShafts({ world }) {
  const r = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ map: shaftTexture(), color: '#ffd38a', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    return { geo, mat };
  }, []);
  return (
    <Recycler
      world={world}
      count={22}
      spacing={11}
      parts={[{ geometry: r.geo, material: r.mat, local: local([0, 0, 0], [1, 1, 1], [0, 0, -0.42]) }]}
      gen={(it) => {
        it.x = rand(-14, 14);
        it.sx = rand(1.5, 4.5);
        it.sy = rand(22, 34);
        it.sz = 1;
        it.y = -2;
        it.rotY = rand(-0.2, 0.2);
      }}
    />
  );
}

function SunGlow({ dir }) {
  const mat = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,250,230,1)');
    g.addColorStop(0.15, 'rgba(255,225,160,0.8)');
    g.addColorStop(0.45, 'rgba(255,190,110,0.22)');
    g.addColorStop(1, 'rgba(255,170,80,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true });
  }, []);
  const p = new THREE.Vector3(...dir).normalize().multiplyScalar(330);
  return <sprite material={mat} position={p} scale={[230, 230, 1]} renderOrder={-1} />;
}

// ───────────────────────── MTB: Mountain Adventure ─────────────────────────
function Mountain({ world, course, visuals }) {
  const r = useMemo(() => {
    const M = (o) => new THREE.MeshStandardMaterial(o);
    return {
      trunk: new THREE.CylinderGeometry(0.12, 0.22, 1, 7).translate(0, 0.5, 0),
      cone: new THREE.ConeGeometry(1, 1, 12).translate(0, 0.5, 0),
      ball: new THREE.IcosahedronGeometry(1, 1),
      rock: new THREE.DodecahedronGeometry(1, 1),
      box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      log: new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2),
      bark: M({ color: '#4e3a2a', roughness: 0.95 }),
      birch: M({ color: '#d9d4c8', roughness: 0.8 }),
      leaf: M({ color: '#ffffff', roughness: 0.85, flatShading: true }),
      rockMat: M({ color: '#ffffff', roughness: 0.95, flatShading: true }),
      wood: M({ color: '#7a5a3c', roughness: 0.9 }),
      marker: M({ color: '#ff7a1a', roughness: 0.5, emissive: '#ff5a00', emissiveIntensity: 0.15 }),
      pine: pineGeometry(3),
      pineB: pineGeometry(8),
      needles: M({ color: '#ffffff', map: needleTexture(), vertexColors: true, roughness: 0.9 }),
    };
  }, []);
  const pines = ['#3b6b3c', '#447746', '#4f8450', '#36633a', '#58904f'];
  const leaves = ['#4f7f2e', '#5f8f36', '#6c9a3a', '#3f6e2a'];
  const rocks = ['#7d7a72', '#8a877e', '#6f6d66', '#74806a'];
  return (
    <group>
      <Backdrop course={course}>
        <Ridge z={-360} maxH={190} minH={60} seed={1.7} colors={['#d6c39a', '#b9b4a3', '#a4a69c']} snow={0.72} y={-140} />
        <Ridge z={-320} maxH={120} minH={30} seed={3.1} colors={['#d6c39a', '#7c8a68', '#5f7350']} y={-140} />
        <Ridge z={-280} maxH={70} minH={15} seed={5.2} colors={['#d6c39a', '#4f6640', '#3e5534']} y={-140} />
        <SunGlow dir={visuals.sky.sun} />
      </Backdrop>
      {visuals.shafts && <LightShafts world={world} />}
      {/* dense pine forest close to the trail */}
      <Recycler
        world={world}
        count={120}
        spacing={2.4}
        parts={[
          { geometry: r.trunk, material: r.bark, local: local([0, 0, 0], [1, 2.2, 1]), castShadow: true },
          { geometry: r.pine, material: r.needles, castShadow: true, colorKey: 'col' },
        ]}
        gen={(it, i) => {
          it.x = side(i) * rand(7.5, 22);
          const s = rand(0.9, 1.8);
          it.sx = it.sz = s;
          it.sy = s * rand(1, 1.4);
          it.rotY = rand(0, 6);
          it.col = pickCol(pines);
        }}
      />
      {/* forest further up the hillsides */}
      <Recycler
        world={world}
        count={130}
        spacing={2.2}
        parts={[
          { geometry: r.pineB, material: r.needles, local: local([0, -0.4, 0], [1.2, 1.15, 1.2]), colorKey: 'col' },
          { geometry: r.trunk, material: r.bark, local: local([0, 0, 0], [1.3, 1.4, 1.3]) },
        ]}
        gen={(it, i) => {
          it.x = side(i) * rand(22, 110);
          const s = rand(1.1, 2.1);
          it.sx = it.sz = s;
          it.sy = s * rand(1, 1.3);
          it.col = pickCol(pines);
        }}
      />
      {/* birch / broadleaf accents */}
      <Recycler
        world={world}
        count={34}
        spacing={8}
        parts={[
          { geometry: r.trunk, material: r.birch, local: local([0, 0, 0], [0.7, 4.2, 0.7]), castShadow: true },
          { geometry: r.ball, material: r.leaf, local: local([0, 4.6, 0], [1.7, 1.5, 1.7]), castShadow: true, colorKey: 'col' },
          { geometry: r.ball, material: r.leaf, local: local([0.8, 3.8, 0.3], [1.1, 1.0, 1.1]), colorKey: 'col' },
        ]}
        gen={(it, i) => {
          it.x = side(i + 1) * rand(7, 18);
          it.sx = it.sy = it.sz = rand(0.8, 1.2);
          it.rotY = rand(0, 6);
          it.col = pickCol(leaves);
        }}
      />
      {/* mossy boulders */}
      <Recycler
        world={world}
        count={46}
        spacing={6}
        parts={[{ geometry: r.rock, material: r.rockMat, colorKey: 'col', castShadow: true }]}
        gen={(it, i) => {
          it.x = side(i) * rand(5.6, 30);
          it.sx = rand(0.4, 2.4);
          it.sy = it.sx * rand(0.5, 0.85);
          it.sz = it.sx * rand(0.8, 1.2);
          it.y = -it.sy * 0.25;
          it.rotY = rand(0, 6);
          it.col = pickCol(rocks);
        }}
      />
      {/* ferns & undergrowth */}
      <Recycler
        world={world}
        count={70}
        spacing={3.5}
        parts={[{ geometry: r.ball, material: r.leaf, colorKey: 'col', castShadow: true }]}
        gen={(it, i) => {
          it.x = side(i) * rand(5.2, 12);
          it.sx = rand(0.35, 0.8);
          it.sy = it.sx * 0.55;
          it.sz = it.sx * 1.2;
          it.y = 0.05;
          it.col = pickCol(['#3f6b2a', '#4d7a30', '#5b8a34']);
        }}
      />
      {/* fallen logs off the trail */}
      <Recycler
        world={world}
        count={10}
        spacing={34}
        parts={[{ geometry: r.log, material: r.bark, local: local([0, 0.28, 0], [4, 0.28, 0.28]), castShadow: true }]}
        gen={(it, i) => {
          it.x = side(i) * rand(7, 14);
          it.rotY = rand(-1, 1);
        }}
      />
      {/* wooden trail-edge rails with orange way-markers */}
      <Recycler
        world={world}
        count={56}
        spacing={4}
        jitter={false}
        parts={[
          { geometry: r.box, material: r.wood, local: local([0, 0, 0], [0.16, 0.95, 0.16]), castShadow: true },
          { geometry: r.box, material: r.wood, local: local([0, 0.62, -4], [0.1, 0.12, 8.05]) },
          { geometry: r.box, material: r.marker, local: local([0, 0.95, 0], [0.18, 0.12, 0.18]) },
        ]}
        gen={(it, i) => {
          it.x = i % 2 ? 5.45 : -5.45;
          it.flatGround = true;
        }}
      />
    </group>
  );
}

// ───────────────────────── Road: City Speed ─────────────────────────
function CitySpeed({ world, course }) {
  const r = useMemo(() => {
    const chev = stripeTexture('#111111', '#ffcf1f', true).clone();
    chev.wrapS = chev.wrapT = THREE.RepeatWrapping;
    chev.repeat.set(2, 1);
    chev.needsUpdate = true;
    return {
      box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      sign: new THREE.MeshStandardMaterial({ map: chev, roughness: 0.4, emissive: '#ffb000', emissiveIntensity: 0.25 }),
      pole: new THREE.MeshStandardMaterial({ color: '#2d3036', metalness: 0.7, roughness: 0.4 }),
      barrier: new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.8 }),
      sky: new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }),
    };
  }, []);
  // chevron boards on the outside of every turn
  const signs = useMemo(() => {
    const out = [];
    for (const t of course.turns) {
      for (let d = t.from - 10; d < t.to; d += 14) out.push({ D: d, ox: -t.dir * 6.2, rotY: t.dir > 0 ? Math.PI / 2 : -Math.PI / 2, flat: true });
    }
    return out;
  }, [course]);
  const skyline = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const n = 140;
    const mesh = new THREE.InstancedMesh(g, r.sky, n);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.02, 0.02);
      const R = rand(300, 360);
      o.position.set(Math.sin(a) * R, -60, -Math.cos(a) * R);
      o.rotation.y = -a;
      o.scale.set(rand(14, 34), rand(80, 200), rand(14, 30));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(R > 330 ? '#c99a94' : '#a87c86').offsetHSL(0, 0, rand(-0.04, 0.04)));
    }
    return mesh;
  }, [r]);
  return (
    <group>
      <Backdrop course={course} sink={0}>
        <primitive object={skyline} />
      </Backdrop>
      <City world={world} noSkyline glow={0.7} />
      <CoursePlaced
        course={course}
        items={signs}
        parts={[
          { geometry: r.box, material: r.pole, local: local([0, 0, 0], [0.08, 1.2, 0.08]) },
          { geometry: r.box, material: r.sign, local: local([0, 1.0, 0], [1.6, 0.55, 0.06]), castShadow: true },
        ]}
      />
      {/* concrete kerb barriers along both edges */}
      <Recycler
        world={world}
        count={110}
        spacing={4}
        jitter={false}
        parts={[{ geometry: r.box, material: r.barrier, local: local([0, 0, -2], [0.35, 0.55, 4.02]), castShadow: true }]}
        gen={(it, i) => {
          it.x = i % 2 ? 4.95 : -4.95;
          it.flatGround = true;
        }}
      />
    </group>
  );
}

// ───────────────────────── Hybrid: Nature Explorer ─────────────────────────
function Park({ world, course, level }) {
  const r = useMemo(() => {
    const M = (o) => new THREE.MeshStandardMaterial(o);
    return {
      trunk: new THREE.CylinderGeometry(0.14, 0.24, 1, 7).translate(0, 0.5, 0),
      ball: new THREE.IcosahedronGeometry(1, 2),
      cone: new THREE.ConeGeometry(1, 1, 12).translate(0, 0.5, 0),
      box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0),
      bark: M({ color: '#5a4332', roughness: 0.95 }),
      leaf: M({ color: '#ffffff', roughness: 0.8 }),
      wood: M({ color: '#8b6a48', roughness: 0.8 }),
      iron: M({ color: '#1f2226', metalness: 0.6, roughness: 0.45 }),
      lamp: M({ color: '#fff3d1', emissive: '#ffe3a0', emissiveIntensity: 0.6 }),
      fence: M({ color: '#f1eee6', roughness: 0.7 }),
      stone: M({ color: '#9a958a', roughness: 0.9 }),
      flower: M({ color: '#ffffff', roughness: 0.6 }),
    };
  }, []);
  const greens = ['#4c8a34', '#5a9a3c', '#3f7a2f', '#6aa646', '#7aa83f'];
  const flowers = ['#ffd23f', '#ff6b9a', '#ffffff', '#b37cff', '#ff8c42'];
  // bridge railings + beams + piers
  const bridge = useMemo(() => {
    const posts = [];
    const piers = [];
    for (const [from, to, depth] of level.course.bridges || []) {
      for (let d = from; d <= to; d += 2.5) {
        posts.push({ D: d, ox: -4.75 }, { D: d, ox: 4.75 });
      }
      for (let d = from + 10; d < to - 5; d += 20) piers.push({ D: d, ox: 0, y: -depth - 1, sy: depth + 0.6 });
    }
    return { posts, piers };
  }, [level]);
  return (
    <group>
      <Backdrop course={course}>
        <Ridge z={-360} maxH={90} minH={30} seed={2.2} colors={['#d8ebf0', '#a9c7cf', '#93b8c3']} y={-140} />
        <Ridge z={-310} maxH={50} minH={12} seed={4.4} colors={['#d8ebf0', '#8db07a', '#78a466']} y={-140} />
      </Backdrop>
      {/* broadleaf park trees */}
      <Recycler
        world={world}
        count={70}
        spacing={5}
        parts={[
          { geometry: r.trunk, material: r.bark, local: local([0, 0, 0], [1, 2.6, 1]), castShadow: true },
          { geometry: r.ball, material: r.leaf, local: local([0, 3.6, 0], [2.4, 2.1, 2.4]), castShadow: true, colorKey: 'col' },
          { geometry: r.ball, material: r.leaf, local: local([1.2, 2.9, 0.4], [1.5, 1.3, 1.5]), castShadow: true, colorKey: 'col2' },
          { geometry: r.ball, material: r.leaf, local: local([-1.0, 3.0, -0.5], [1.4, 1.2, 1.4]), colorKey: 'col2' },
        ]}
        gen={(it, i) => {
          it.x = side(i) * rand(8, 45);
          it.sx = it.sy = it.sz = rand(0.8, 1.4);
          it.rotY = rand(0, 6);
          it.col = pickCol(greens);
          it.col2 = it.col.clone().offsetHSL(0, 0, rand(-0.05, 0.05));
        }}
      />
      <Recycler
        world={world}
        count={24}
        spacing={14}
        parts={[
          { geometry: r.cone, material: r.leaf, local: local([0, 0.8, 0], [1.6, 4, 1.6]), castShadow: true, colorKey: 'col' },
          { geometry: r.trunk, material: r.bark, local: local([0, 0, 0], [0.8, 1, 0.8]) },
        ]}
        gen={(it, i) => {
          it.x = side(i + 1) * rand(14, 60);
          it.sx = it.sy = it.sz = rand(0.9, 1.4);
          it.col = pickCol(['#2b5530', '#33603a']);
        }}
      />
      {/* hedges and flower beds */}
      <Recycler
        world={world}
        count={44}
        spacing={6}
        parts={[{ geometry: r.ball, material: r.leaf, colorKey: 'col', castShadow: true }]}
        gen={(it, i) => {
          it.x = side(i) * rand(6, 10);
          it.sx = rand(0.6, 1.2);
          it.sy = it.sx * 0.7;
          it.sz = it.sx * 1.6;
          it.col = pickCol(['#3f7a2f', '#4a8a36']);
        }}
      />
      <Recycler
        world={world}
        count={120}
        spacing={2.2}
        parts={[{ geometry: r.ball, material: r.flower, colorKey: 'col' }]}
        gen={(it, i) => {
          it.x = side(i) * rand(5.4, 9);
          it.sx = it.sy = it.sz = rand(0.07, 0.13);
          it.y = 0.12;
          it.col = pickCol(flowers);
        }}
      />
      {/* benches and lamp posts */}
      <Recycler
        world={world}
        count={10}
        spacing={42}
        parts={[
          { geometry: r.box, material: r.wood, local: local([0, 0.42, 0], [1.6, 0.06, 0.45]), castShadow: true },
          { geometry: r.box, material: r.wood, local: local([0, 0.55, 0.22], [1.6, 0.4, 0.05]) },
          { geometry: r.box, material: r.iron, local: local([-0.7, 0, 0], [0.06, 0.45, 0.45]) },
          { geometry: r.box, material: r.iron, local: local([0.7, 0, 0], [0.06, 0.45, 0.45]) },
        ]}
        gen={(it, i) => {
          const sd = side(i);
          it.x = sd * 6.6;
          it.rotY = sd < 0 ? Math.PI / 2 : -Math.PI / 2;
        }}
      />
      <Recycler
        world={world}
        count={18}
        spacing={22}
        parts={[
          { geometry: r.cyl, material: r.iron, local: local([0, 0, 0], [0.07, 3.6, 0.07]), castShadow: true },
          { geometry: r.box, material: r.lamp, local: local([0, 3.55, 0], [0.32, 0.4, 0.32]) },
          { geometry: r.box, material: r.iron, local: local([0, 3.95, 0], [0.42, 0.08, 0.42]) },
        ]}
        gen={(it, i) => {
          it.x = side(i) * 5.7;
        }}
      />
      {/* white paddock fence in the fields */}
      <Recycler
        world={world}
        count={50}
        spacing={5}
        jitter={false}
        parts={[
          { geometry: r.box, material: r.fence, local: local([0, 0, 0], [0.12, 1.1, 0.12]) },
          { geometry: r.box, material: r.fence, local: local([0, 0.75, -5], [0.06, 0.1, 10.05]) },
          { geometry: r.box, material: r.fence, local: local([0, 0.4, -5], [0.06, 0.1, 10.05]) },
        ]}
        gen={(it, i) => {
          it.x = i % 2 ? 17 : -17;
        }}
      />
      {/* bridges: railings, deck beams and stone piers */}
      <CoursePlaced
        course={course}
        items={bridge.posts}
        parts={[
          { geometry: r.box, material: r.wood, local: local([0, 0, 0], [0.12, 1.05, 0.12]), castShadow: true },
          { geometry: r.box, material: r.wood, local: local([0, 0.95, -1.25], [0.08, 0.1, 2.55]) },
          { geometry: r.box, material: r.wood, local: local([0, 0.5, -1.25], [0.06, 0.08, 2.55]) },
          { geometry: r.box, material: r.stone, local: local([0, -0.6, -1.25], [0.5, 0.62, 2.55]) },
        ]}
      />
      <CoursePlaced course={course} items={bridge.piers} parts={[{ geometry: r.box, material: r.stone, local: local([0, 0, 0], [8.5, 1, 1.6]) }]} />
    </group>
  );
}

// ───────────────────────── BMX: Extreme Stunts ─────────────────────────
function graffitiTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const R = (() => {
    let s = seed * 7919 + 13;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  })();
  ctx.fillStyle = ['#2a2d34', '#3a3f47', '#d7d2c8'][seed % 3];
  ctx.fillRect(0, 0, 512, 256);
  const pal = ['#ff3cac', '#2bd2ff', '#ffd23f', '#7cff4f', '#ff6b35', '#9b5cff', '#ffffff'];
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = pal[Math.floor(R() * pal.length)];
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    const x = R() * 512;
    const y = R() * 256;
    if (R() < 0.5) ctx.ellipse(x, y, 20 + R() * 70, 10 + R() * 40, R() * 3, 0, Math.PI * 2);
    else {
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) ctx.quadraticCurveTo(x + (R() - 0.5) * 260, y + (R() - 0.5) * 160, x + (R() - 0.5) * 300, y + (R() - 0.5) * 180);
      ctx.lineWidth = 8 + R() * 18;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
      continue;
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bannerTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2231a';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#fff';
  ctx.font = '900 italic 86px system-ui, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TI CYCLES · RIDE YOUR WAY', 512, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Skatepark({ world, course }) {
  const r = useMemo(() => {
    const qp = new THREE.Shape();
    const R = 2.4;
    qp.moveTo(0, 0);
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * (Math.PI / 2);
      qp.lineTo(R - Math.cos(a) * R + 0, R - Math.sin(a) * R * -1 - R + R - Math.cos(Math.PI / 2 - a) * 0);
    }
    // simpler explicit quarter-pipe profile: concave curve from (0,0) up to (R,R)
    const prof = new THREE.Shape();
    prof.moveTo(0, 0);
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * (Math.PI / 2);
      prof.lineTo(Math.sin(a) * R, R - Math.cos(a) * R);
    }
    prof.lineTo(R + 0.8, R);
    prof.lineTo(R + 0.8, 0);
    prof.closePath();
    const quarter = new THREE.ExtrudeGeometry(prof, { depth: 8, bevelEnabled: false, curveSegments: 16 });
    quarter.translate(0, 0, -8);
    const M = (o) => new THREE.MeshStandardMaterial(o);
    return {
      quarter,
      box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
      concrete: M({ color: '#bdb8ae', roughness: 0.75 }),
      coping: M({ color: '#c9ccd2', metalness: 0.9, roughness: 0.25 }),
      pole: M({ color: '#2a2b30', metalness: 0.6, roughness: 0.4 }),
      flood: M({ color: '#fff6e0', emissive: '#fff2cc', emissiveIntensity: 2.2, toneMapped: false }),
      walls: [0, 1, 2].map((k) => M({ map: graffitiTexture(k + 1), roughness: 0.8 })),
      banner: M({ map: bannerTexture(), roughness: 0.5, emissive: '#e2231a', emissiveIntensity: 0.15 }),
      skyMat: new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }),
    };
  }, []);
  const skyline = useMemo(() => {
    const n = 110;
    const mesh = new THREE.InstancedMesh(r.box, r.skyMat, n);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const R = rand(280, 340);
      o.position.set(Math.sin(a) * R, -40, -Math.cos(a) * R);
      o.rotation.y = -a;
      o.scale.set(rand(14, 30), rand(50, 150), rand(14, 26));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set('#2d2350').offsetHSL(0, 0, rand(-0.03, 0.05)));
    }
    return mesh;
  }, [r]);
  return (
    <group>
      <Backdrop course={course} sink={0}>
        <primitive object={skyline} />
      </Backdrop>
      {/* continuous quarter pipes on both sides */}
      {[-1, 1].map((sd) => (
        <Recycler
          key={sd}
          world={world}
          count={52}
          spacing={8}
          jitter={false}
          parts={[
            { geometry: r.quarter, material: r.concrete, castShadow: true },
            { geometry: r.cyl, material: r.coping, local: local([2.4, 2.4, -4], [0.05, 8, 0.05], [Math.PI / 2, 0, 0]) },
          ]}
          gen={(it) => {
            it.x = sd * 7.6;
            it.rotY = sd < 0 ? Math.PI : 0;
            it.flatGround = true;
            if (sd < 0) it.z -= 8;
          }}
        />
      ))}
      {/* graffiti walls behind the pipes */}
      {[0, 1, 2].map((k) => (
        <Recycler
          key={k}
          world={world}
          count={16}
          spacing={24}
          parts={[{ geometry: r.box, material: r.walls[k], local: local([0, 0, 0], [0.4, 4.2, 7.8]) }]}
          gen={(it, i) => {
            it.x = side(i + k) * 11.6;
            it.flatGround = true;
          }}
        />
      ))}
      {/* floodlight towers */}
      <Recycler
        world={world}
        count={10}
        spacing={42}
        parts={[
          { geometry: r.box, material: r.pole, local: local([0, 0, 0], [0.3, 13, 0.3]), castShadow: true },
          { geometry: r.box, material: r.pole, local: local([0, 13, 0], [2.4, 1.1, 0.5]) },
          { geometry: r.box, material: r.flood, local: local([0, 13.1, -0.27], [2.2, 0.9, 0.05]) },
        ]}
        gen={(it, i) => {
          it.x = side(i) * 14;
          it.rotY = side(i) < 0 ? -0.5 : 0.5;
          it.flatGround = true;
        }}
      />
      {/* TI CYCLES banners on the pipe decks */}
      <Recycler
        world={world}
        count={8}
        spacing={60}
        parts={[{ geometry: r.box, material: r.banner, local: local([0, 3.2, 0], [0.08, 0.7, 6]) }]}
        gen={(it, i) => {
          it.x = side(i) * 10.9;
          it.flatGround = true;
        }}
      />
    </group>
  );
}

export default function LevelScenery({ level, world, course }) {
  const id = level.visuals.scenery;
  if (id === 'mountain') return <Mountain world={world} course={course} visuals={level.visuals} />;
  if (id === 'cityspeed') return <CitySpeed world={world} course={course} />;
  if (id === 'park') return <Park world={world} course={course} level={level} />;
  return <Skatepark world={world} course={course} />;
}
