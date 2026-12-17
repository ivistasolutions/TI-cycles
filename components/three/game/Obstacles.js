'use client';
// Obstacle definitions (collision boxes) + pooled 3D models.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { stripeTexture } from '@/lib/textures';

// hw/hd: half width/depth (m). h: height the rider must clear by jumping.
export const DEFS = {
  barrier: { hw: 1.15, hd: 0.3, h: 1.25, weight: 1 },
  cone: { hw: 1.1, hd: 0.3, h: 0.72, weight: 1, jumpable: true },
  pothole: { hw: 0.9, hd: 0.85, h: 0.15, weight: 0.8, jumpable: true, flat: true },
  car: { hw: 1.0, hd: 2.0, h: 1.6, weight: 0.9, move: 7 },
  log: { hw: 1.3, hd: 0.32, h: 0.62, weight: 1, jumpable: true },
  rock: { hw: 1.1, hd: 0.9, h: 1.5, weight: 1 },
  fence: { hw: 1.25, hd: 0.2, h: 1.3, weight: 0.8 },
  mud: { hw: 1.15, hd: 1.5, h: 0.15, weight: 0.9, flat: true, mud: true, jumpable: true },
  barrel: { hw: 1.0, hd: 0.45, h: 1.15, weight: 1 },
  ramp: { hw: 1.2, hd: 1.6, h: 0, ramp: true, height: 0.9, weight: 0 },
  // career levels
  kicker: { hw: 1.25, hd: 1.5, h: 0, ramp: true, height: 0.8, weight: 0 },
  hazard: { hw: 1.2, hd: 0.45, h: 1.0, weight: 1 },
  logfence: { hw: 1.3, hd: 0.25, h: 1.25, weight: 0.9 },
  crate: { hw: 1.0, hd: 0.6, h: 1.4, weight: 0.7 },
  bus: { hw: 1.2, hd: 5.2, h: 3, weight: 0.45, move: 9 },
  jersey: { hw: 1.25, hd: 0.35, h: 0.85, weight: 0.8 },
  puddle: { hw: 1.2, hd: 1.6, h: 0.15, weight: 0.8, flat: true, mud: true, jumpable: true, water: true },
  branch: { hw: 1.2, hd: 0.35, h: 0.45, weight: 1, jumpable: true },
  funbox: { hw: 1.25, hd: 1.4, h: 0.55, weight: 1, jumpable: true },
  rail: { hw: 1.2, hd: 0.2, h: 0.6, weight: 0.9, jumpable: true },
};

export const OBSTACLE_POOL = 26;

function useShared() {
  return useMemo(() => {
    const M = (o) => new THREE.MeshStandardMaterial(o);
    const stripe = stripeTexture('#d8231b', '#f5f5f2', true);
    const stripeMat = M({ map: stripe, roughness: 0.45 });
    stripe.repeat.set(3, 0.5);
    const chevron = stripeTexture('#111111', '#FFB81C', true).clone();
    chevron.wrapS = chevron.wrapT = THREE.RepeatWrapping;
    chevron.repeat.set(2, 2);
    chevron.needsUpdate = true;
    return {
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
      cone: new THREE.ConeGeometry(0.22, 0.72, 18).translate(0, 0.36, 0),
      disc: new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2),
      ring: new THREE.RingGeometry(0.85, 1, 28).rotateX(-Math.PI / 2),
      dodeca: new THREE.DodecahedronGeometry(1, 1),
      torus: new THREE.TorusGeometry(0.33, 0.02, 6, 24).rotateX(Math.PI / 2),
      stripeMat,
      white: M({ color: '#f2f2ef', roughness: 0.5 }),
      orange: M({ color: '#ff6a13', roughness: 0.45 }),
      black: M({ color: '#141518', roughness: 0.7 }),
      steel: M({ color: '#9ea4ad', metalness: 0.9, roughness: 0.3 }),
      pit: M({ color: '#151617', roughness: 1 }),
      pitRim: M({ color: '#5a5b5e', roughness: 1 }),
      mud: new THREE.MeshPhysicalMaterial({ color: '#3f2a18', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1 }),
      mudRim: M({ color: '#6b4a2c', roughness: 1 }),
      bark: M({ color: '#5d4230', roughness: 0.95 }),
      woodEnd: M({ color: '#c49a6c', roughness: 0.9 }),
      wood: M({ color: '#8a6440', roughness: 0.9 }),
      rockGrey: M({ color: '#7f7d78', roughness: 0.95, flatShading: true }),
      rockRed: M({ color: '#a4552f', roughness: 0.95, flatShading: true }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#1d2a36', roughness: 0.08, metalness: 0.4, clearcoat: 1 }),
      tail: new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false }),
      drumBlue: M({ color: '#1f5fa8', metalness: 0.5, roughness: 0.4 }),
      drumRed: M({ color: '#c42a1d', metalness: 0.5, roughness: 0.4 }),
      rampMat: M({ map: chevron, roughness: 0.6 }),
      rampSide: M({ color: '#3a3d42', metalness: 0.6, roughness: 0.45 }),
      hazardMat: M({ map: chevron.clone(), roughness: 0.6 }),
      concreteBlock: M({ color: '#a7a39b', roughness: 0.9 }),
      crateMat: M({ map: crateTexture(), roughness: 0.85 }),
      dirt: M({ color: '#6e5036', roughness: 1 }),
      plank: M({ color: '#9a7350', roughness: 0.85 }),
      water: new THREE.MeshPhysicalMaterial({ color: '#4b7d8e', roughness: 0.05, clearcoat: 1, metalness: 0.2 }),
      busPaint: new THREE.MeshPhysicalMaterial({ color: '#e2231a', metalness: 0.4, roughness: 0.35, clearcoat: 1 }),
      jerseyMat: M({ color: '#d8d4cc', roughness: 0.85 }),
      boxPaint: M({ color: '#3c4b6e', roughness: 0.6 }),
      carPaint: ['#e8e8e8', '#1b4f8c', '#b81d24', '#2b2d31', '#c9c2b5', '#2f6d4c'].map(
        (c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 })
      ),
    };
  }, []);
}

function crateTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#9b7447';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    x.fillStyle = i % 2 ? '#a77d4e' : '#8f6a40';
    x.fillRect(0, i * 43, 256, 41);
  }
  x.strokeStyle = '#5c4027';
  x.lineWidth = 16;
  x.strokeRect(8, 8, 240, 240);
  x.beginPath();
  x.moveTo(16, 16);
  x.lineTo(240, 240);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const kickerGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(1.5, 0);
  s.quadraticCurveTo(0.2, 0.1, -1.3, 0.8);
  s.lineTo(-1.5, 0.8);
  s.lineTo(-1.6, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.5, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 2, curveSegments: 10 });
  g.rotateY(-Math.PI / 2);
  g.translate(1.25, 0, 0);
  return g;
})();

const rampGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(1.6, 0);
  s.lineTo(-1.6, 0);
  s.lineTo(-1.6, 0.9);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false });
  g.rotateY(-Math.PI / 2);
  g.translate(1.2, 0, 0);
  return g;
})();

function Model({ type, r, idx, envId }) {
  const B = (pos, scale, mat, extra = {}, key) => <mesh key={key} geometry={r.box} position={pos} scale={scale} material={mat} castShadow receiveShadow {...extra} />;
  const C = (pos, scale, mat, extra = {}, key) => <mesh key={key} geometry={r.cyl} position={pos} scale={scale} material={mat} castShadow {...extra} />;
  switch (type) {
    case 'barrier':
      return (
        <group>
          {[-1, 1].map((s) => (
            <group key={s}>
              {B([s * 1.0, 0.6, 0], [0.1, 1.2, 0.1], r.white)}
              {B([s * 1.0, 0.03, 0], [0.5, 0.06, 0.6], r.black)}
            </group>
          ))}
          {B([0, 1.0, 0], [2.3, 0.32, 0.06], r.stripeMat)}
          {B([0, 0.55, 0], [2.3, 0.26, 0.06], r.stripeMat)}
          <mesh geometry={r.cyl} position={[0, 1.27, 0]} scale={[0.07, 0.07, 0.07]} material={r.tail} />
        </group>
      );
    case 'cone':
      return (
        <group>
          {[-0.75, 0, 0.75].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh geometry={r.cone} material={r.orange} castShadow />
              {C([0, 0.42, 0], [0.135, 0.1, 0.135], r.white)}
              {B([0, 0.02, 0], [0.46, 0.04, 0.46], r.black)}
            </group>
          ))}
        </group>
      );
    case 'pothole':
      return (
        <group>
          <mesh geometry={r.disc} material={r.pitRim} position={[0, 0.006, 0]} scale={[0.95, 1, 0.95]} receiveShadow />
          <mesh geometry={r.disc} material={r.pit} position={[0, 0.01, 0]} scale={[0.78, 1, 0.74]} />
          {B([0.5, 0.03, 0.55], [0.12, 0.05, 0.1], r.pitRim)}
          {B([-0.55, 0.03, -0.4], [0.1, 0.05, 0.14], r.pitRim)}
        </group>
      );
    case 'mud':
      return (
        <group>
          <mesh geometry={r.disc} material={r.mudRim} position={[0, 0.006, 0]} scale={[1.2, 1, 1.6]} receiveShadow />
          <mesh geometry={r.disc} material={r.mud} position={[0, 0.012, 0]} scale={[1.0, 1, 1.4]} />
        </group>
      );
    case 'car': {
      const paint = r.carPaint[idx % r.carPaint.length];
      return (
        <group>
          <RoundedBox args={[1.9, 0.72, 4.0]} radius={0.18} smoothness={3} position={[0, 0.62, 0]} material={paint} castShadow />
          <RoundedBox args={[1.62, 0.62, 2.1]} radius={0.16} smoothness={3} position={[0, 1.22, 0.25]} material={r.glass} castShadow />
          {[
            [-0.86, -1.3],
            [0.86, -1.3],
            [-0.86, 1.3],
            [0.86, 1.3],
          ].map(([x, z], k) => C([x, 0.34, z], [0.34, 0.24, 0.34], r.black, { rotation: [0, 0, Math.PI / 2] }, k))}
          {B([-0.68, 0.78, 2.0], [0.4, 0.14, 0.04], r.tail)}
          {B([0.68, 0.78, 2.0], [0.4, 0.14, 0.04], r.tail)}
          {B([0, 0.45, 2.02], [0.5, 0.12, 0.02], r.white)}
        </group>
      );
    }
    case 'log':
      return (
        <group>
          {C([0, 0.3, 0], [0.3, 2.6, 0.3], r.bark, { rotation: [0, 0, Math.PI / 2] })}
          {C([1.31, 0.3, 0], [0.27, 0.02, 0.27], r.woodEnd, { rotation: [0, 0, Math.PI / 2] })}
          {C([-1.31, 0.3, 0], [0.27, 0.02, 0.27], r.woodEnd, { rotation: [0, 0, Math.PI / 2] })}
          {C([0.4, 0.55, 0.05], [0.06, 0.35, 0.06], r.bark, { rotation: [0.3, 0, -0.5] })}
        </group>
      );
    case 'rock': {
      const mat = envId === 'adventure' ? r.rockRed : r.rockGrey;
      return (
        <group>
          <mesh geometry={r.dodeca} material={mat} position={[0, 0.6, 0]} scale={[1.0, 0.85, 0.85]} rotation={[0.3, 0.5, 0]} castShadow />
          <mesh geometry={r.dodeca} material={mat} position={[0.65, 0.35, 0.3]} scale={[0.5, 0.45, 0.5]} rotation={[0.8, 0.1, 0]} castShadow />
          <mesh geometry={r.dodeca} material={mat} position={[-0.7, 0.3, -0.2]} scale={[0.45, 0.4, 0.45]} castShadow />
        </group>
      );
    }
    case 'fence':
      return (
        <group>
          {[-1.15, 0, 1.15].map((x) => B([x, 0.6, 0], [0.12, 1.2, 0.12], r.wood, {}, x))}
          {B([0, 0.95, 0], [2.5, 0.14, 0.07], r.wood)}
          {B([0, 0.55, 0], [2.5, 0.14, 0.07], r.wood)}
          {B([0, 1.25, 0.05], [1.0, 0.3, 0.03], r.stripeMat)}
        </group>
      );
    case 'barrel':
      return (
        <group>
          {[-0.5, 0.5].map((x, k) => (
            <group key={x} position={[x, 0, k * 0.15]}>
              {C([0, 0.48, 0], [0.32, 0.96, 0.32], k ? r.drumRed : r.drumBlue)}
              <mesh geometry={r.torus} material={r.steel} position={[0, 0.32, 0]} />
              <mesh geometry={r.torus} material={r.steel} position={[0, 0.66, 0]} />
            </group>
          ))}
        </group>
      );
    case 'ramp':
      return (
        <group>
          <mesh geometry={rampGeo} material={r.rampSide} castShadow receiveShadow />
          <mesh material={r.rampMat} position={[0, 0.452, 0]} rotation={[-Math.PI / 2 + Math.atan2(0.9, 3.2), 0, 0]} receiveShadow>
            <planeGeometry args={[2.38, Math.hypot(3.2, 0.9)]} />
          </mesh>
        </group>
      );
    case 'kicker':
      return envId === 'bmx-stunts' ? (
        <group>
          <mesh geometry={kickerGeo} material={r.steel} castShadow receiveShadow />
          <mesh material={r.rampMat} position={[0, 0.42, -0.05]} rotation={[-Math.PI / 2 + 0.29, 0, 0]}>
            <planeGeometry args={[2.3, 2.9]} />
          </mesh>
        </group>
      ) : (
        <group>
          <mesh geometry={kickerGeo} material={r.dirt} castShadow receiveShadow />
          {[-0.75, 0, 0.75].map((x) => B([x, 0.5, -1.0], [0.6, 0.05, 1.4], r.plank, { rotation: [0.5, 0, 0] }, x))}
        </group>
      );
    case 'hazard':
      return (
        <group>
          {B([0, 0.45, 0], [2.3, 0.9, 0.7], r.concreteBlock)}
          <mesh material={r.hazardMat} position={[0, 0.48, 0.352]}>
            <planeGeometry args={[2.25, 0.8]} />
          </mesh>
          <mesh material={r.hazardMat} position={[0, 0.48, -0.352]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.25, 0.8]} />
          </mesh>
        </group>
      );
    case 'logfence':
      return (
        <group>
          {[-1.2, 1.2].map((x) => C([x, 0.65, 0], [0.12, 1.3, 0.12], r.bark, {}, x))}
          {[0.45, 0.85, 1.2].map((y) => C([0, y, 0], [0.13, 2.6, 0.13], r.bark, { rotation: [0, 0, Math.PI / 2] }, y))}
        </group>
      );
    case 'crate':
      return (
        <group>
          {B([-0.5, 0.45, 0], [0.9, 0.9, 0.9], r.crateMat)}
          {B([0.5, 0.45, 0.1], [0.9, 0.9, 0.9], r.crateMat)}
          {B([0.05, 1.33, 0.05], [0.85, 0.85, 0.85], r.crateMat, { rotation: [0, 0.3, 0] })}
        </group>
      );
    case 'bus':
      return (
        <group>
          <RoundedBox args={[2.4, 2.6, 10.4]} radius={0.2} smoothness={3} position={[0, 1.6, 0]} material={r.busPaint} castShadow />
          {B([0, 1.85, 0], [2.42, 0.8, 9.2], r.glass)}
          {B([-0.8, 1.0, 5.21], [0.45, 0.25, 0.04], r.tail)}
          {B([0.8, 1.0, 5.21], [0.45, 0.25, 0.04], r.tail)}
          {[-3.6, 3.4].flatMap((z) => [-1.1, 1.1].map((x) => C([x, 0.5, z], [0.5, 0.3, 0.5], r.black, { rotation: [0, 0, Math.PI / 2] }, `${x}${z}`)))}
        </group>
      );
    case 'jersey':
      return (
        <group>
          {B([0, 0.15, 0], [2.5, 0.3, 0.7], r.jerseyMat)}
          {B([0, 0.5, 0], [2.5, 0.45, 0.32], r.jerseyMat)}
          {B([0, 0.78, 0], [2.5, 0.12, 0.34], r.stripeMat)}
        </group>
      );
    case 'puddle':
      return (
        <group>
          <mesh geometry={r.disc} material={r.mudRim} position={[0, 0.006, 0]} scale={[1.25, 1, 1.7]} receiveShadow />
          <mesh geometry={r.disc} material={r.water} position={[0, 0.012, 0]} scale={[1.08, 1, 1.5]} />
        </group>
      );
    case 'branch':
      return (
        <group>
          {C([0, 0.18, 0], [0.13, 2.5, 0.13], r.bark, { rotation: [0.15, 0.2, Math.PI / 2] })}
          {C([0.5, 0.3, 0.2], [0.05, 0.9, 0.05], r.bark, { rotation: [0.9, 0, -0.6] })}
          {C([-0.6, 0.28, -0.15], [0.05, 0.7, 0.05], r.bark, { rotation: [-0.8, 0, 0.5] })}
        </group>
      );
    case 'funbox':
      return (
        <group>
          {B([0, 0.27, 0], [2.4, 0.55, 1.4], r.boxPaint)}
          <mesh material={r.rampMat} position={[0, 0.28, 1.15]} rotation={[-Math.PI / 2 + 0.5, 0, 0]}>
            <planeGeometry args={[2.4, 1.1]} />
          </mesh>
          {C([0, 0.56, -0.7], [0.03, 2.4, 0.03], r.steel, { rotation: [0, 0, Math.PI / 2] })}
        </group>
      );
    case 'rail':
      return (
        <group>
          {C([0, 0.58, 0], [0.04, 2.5, 0.04], r.steel, { rotation: [0, 0, Math.PI / 2] })}
          {[-1.0, 1.0].map((x) => C([x, 0.29, 0], [0.035, 0.58, 0.035], r.steel, {}, x))}
          {[-1.0, 1.0].map((x) => B([x, 0.02, 0], [0.3, 0.04, 0.3], r.black, {}, 'f' + x))}
        </group>
      );
    default:
      return null;
  }
}

function Slot({ i, slot, types, r, envId, register }) {
  const group = useRef();
  const children = useRef({});
  register(i, { group, children });
  return (
    <group ref={group} visible={false}>
      {types.map((t) => (
        <group key={t} ref={(el) => (children.current[t] = el)} visible={false}>
          <Model type={t} r={r} idx={i} envId={envId} />
        </group>
      ))}
    </group>
  );
}

const _o = { x: 0, y: 0, z: 0, yaw: 0 };

export default function Obstacles({ env, world }) {
  const r = useShared();
  const course = world.course;
  const refs = useRef([]);
  const register = (i, v) => (refs.current[i] = v);
  const types = useMemo(() => Array.from(new Set(env.obstacles)), [env]);

  useFrame(() => {
    for (let i = 0; i < OBSTACLE_POOL; i++) {
      const o = world.obstacles[i];
      const ref = refs.current[i];
      if (!ref || !ref.group.current) continue;
      const g = ref.group.current;
      g.visible = o.active;
      if (!o.active) continue;
      for (const t of types) {
        const c = ref.children.current[t];
        if (c) c.visible = t === o.type;
      }
      if (course && !course.flat) {
        course.toView(o.x, -o.z, _o);
        g.position.set(_o.x, _o.y, _o.z);
      } else {
        g.position.set(o.x, 0, o.z);
        _o.yaw = 0;
      }
      if (o.knock > 0) {
        g.position.y += o.knockY;
        g.rotation.set(o.knockRx, _o.yaw, o.knockRz);
      } else {
        g.rotation.set(0, _o.yaw, 0);
      }
    }
  });

  return (
    <group>
      {Array.from({ length: OBSTACLE_POOL }, (_, i) => (
        <Slot key={i} i={i} slot={world.obstacles[i]} types={types} r={r} envId={env.id} register={register} />
      ))}
    </group>
  );
}
