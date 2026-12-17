'use client';
// TEMPORARY placeholder bicycle, built from primitives so the game runs without
// product 3D files. Replace per bike by setting `model` in lib/bikes.js.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getStyle, placeBetween } from './geometry';
import { labelTexture } from '@/lib/textures';

const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const cylLow = new THREE.CylinderGeometry(1, 1, 1, 8);
const box = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(1, 20, 14);

function useMaterials(p) {
  return useMemo(() => {
    const paint = new THREE.MeshPhysicalMaterial({ color: p.frame, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 });
    const accent = new THREE.MeshPhysicalMaterial({ color: p.accent, metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
    const alloy = new THREE.MeshStandardMaterial({ color: '#c6cad1', metalness: 1, roughness: 0.26 });
    const dark = new THREE.MeshStandardMaterial({ color: '#17191d', metalness: 0.55, roughness: 0.42 });
    const rubber = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.93, metalness: 0 });
    const rim = new THREE.MeshStandardMaterial({ color: p.rims || '#1a1c20', metalness: 0.85, roughness: 0.3 });
    const saddle = new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: 0.55, metalness: 0.1 });
    const rotor = new THREE.MeshStandardMaterial({ color: '#d9dce2', metalness: 1, roughness: 0.18 });
    const spokes = new THREE.LineBasicMaterial({ color: '#b7bcc4', transparent: true, opacity: 0.85 });
    const decal = new THREE.MeshBasicMaterial({ map: labelTexture(p.decal || '', p.decalColor || p.accent), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const rear = p.rear ? new THREE.MeshPhysicalMaterial({ color: p.rear, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }) : paint;
    const fork = p.fork ? new THREE.MeshPhysicalMaterial({ color: p.fork, metalness: 0.5, roughness: 0.3, clearcoat: 1 }) : paint;
    const guard = p.guard ? new THREE.MeshPhysicalMaterial({ color: p.guard, metalness: 0.2, roughness: 0.35, clearcoat: 0.8 }) : paint;
    const wire = new THREE.MeshStandardMaterial({ color: '#d4d7dc', metalness: 1, roughness: 0.3, wireframe: true });
    const mesh = new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.8, roughness: 0.4, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    const reflector = new THREE.MeshStandardMaterial({ color: '#ff9a1f', emissive: '#ff7a00', emissiveIntensity: 0.35, roughness: 0.3 });
    const battery = new THREE.MeshPhysicalMaterial({ color: '#15171a', metalness: 0.3, roughness: 0.35, clearcoat: 0.7 });
    return { paint, accent, alloy, dark, rubber, rim, saddle, rotor, spokes, decal, rear, fork, guard, wire, mesh, reflector, battery };
  }, [p.frame, p.accent, p.rims, p.decal, p.decalColor, p.rear, p.fork, p.guard]);
}

function Tube({ a, b, r, material, geometry = cyl }) {
  const ref = useRef();
  const props = useMemo(() => {
    const o = new THREE.Object3D();
    placeBetween(o, a, b);
    return { position: o.position.clone(), quaternion: o.quaternion.clone(), scale: [r, o.scale.y, r] };
  }, [a, b, r]);
  return <mesh ref={ref} geometry={geometry} material={material} castShadow {...props} />;
}

function spokeGeometry(R, hubR = 0.03, count = 32) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const side = i % 2 ? 1 : -1;
    const ha = a + (side * Math.PI) / 9; // tangential lacing look
    pts.push(side * 0.028, Math.sin(ha) * hubR, Math.cos(ha) * hubR, 0, Math.sin(a) * R, Math.cos(a) * R);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

function Wheel({ s, m, position, wheelRef, disc, knobby }) {
  const R = s.wheelR;
  const geos = useMemo(() => {
    const tyre = new THREE.TorusGeometry(R - s.tyre, s.tyre, 12, 64);
    const rim = new THREE.TorusGeometry(R - s.tyre * 2 - s.rimDepth * 0.4, s.rimDepth * 0.55, 8, 64);
    const spokes = spokeGeometry(R - s.tyre * 2 - s.rimDepth, 0.032, 32);
    let knobs = null;
    if (knobby) {
      knobs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.01, 0.026), m.rubber, 56);
      const o = new THREE.Object3D();
      for (let i = 0; i < 56; i++) {
        const a = (i / 56) * Math.PI * 2;
        const off = i % 2 ? 0.018 : -0.018;
        o.position.set(off, Math.sin(a) * (R - 0.006), Math.cos(a) * (R - 0.006));
        o.rotation.set(-a, 0, 0);
        o.updateMatrix();
        knobs.setMatrixAt(i, o.matrix);
      }
      knobs.castShadow = true;
    }
    return { tyre, rim, spokes, knobs };
  }, [R, s.tyre, s.rimDepth, knobby, m.rubber]);

  return (
    <group position={position}>
      <group ref={wheelRef}>
        <group rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={geos.tyre} material={m.rubber} castShadow />
          <mesh geometry={geos.rim} material={m.rim} />
        </group>
        <lineSegments geometry={geos.spokes} material={m.spokes} />
        {geos.knobs && <primitive object={geos.knobs} />}
        <mesh geometry={cyl} material={m.alloy} rotation={[0, 0, Math.PI / 2]} scale={[0.03, 0.11, 0.03]} />
        {disc && <mesh geometry={cyl} material={m.rotor} rotation={[0, 0, Math.PI / 2]} position={[-0.06, 0, 0]} scale={[0.08, 0.003, 0.08]} />}
      </group>
      {disc && <mesh geometry={box} material={m.dark} position={[-0.07, 0.07, 0.06]} scale={[0.03, 0.05, 0.07]} />}
    </group>
  );
}

function Fender({ r, start, arc, material }) {
  const geo = useMemo(() => new THREE.TorusGeometry(r, 0.016, 6, 40, arc), [r, arc]);
  return (
    <group rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={geo} material={material} rotation={[0, 0, start]} scale={[1, 1, 2.4]} castShadow />
    </group>
  );
}

function StepTube({ points, r, material }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, r, 12, false), [points, r]);
  return <mesh geometry={geo} material={material} castShadow />;
}

function Battery({ s, dtFront, m }) {
  const props = useMemo(() => {
    const a = s.BB.clone().lerp(dtFront, 0.22);
    const b = s.BB.clone().lerp(dtFront, 0.72);
    const dir = b.clone().sub(a).normalize();
    const up = new THREE.Vector3(0, dir.z, -dir.y).multiplyScalar(-1); // perpendicular, toward the seat tube side
    if (up.y < 0) up.negate();
    const mid = a.clone().lerp(b, 0.5).addScaledVector(up, s.tube * 1.25 + 0.045);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return { position: mid, quaternion: q, len: a.distanceTo(b) };
  }, [s, dtFront]);
  return (
    <group position={props.position} quaternion={props.quaternion}>
      <mesh geometry={box} material={m.battery} scale={[0.085, props.len, 0.085]} castShadow />
      <mesh geometry={box} material={m.dark} position={[0, props.len / 2 - 0.02, 0]} scale={[0.09, 0.03, 0.09]} />
    </group>
  );
}

// Front end turns about the head-tube axis with the rider's steering input.
function Steer({ s, animRef, children }) {
  const ref = useRef();
  const { pivot, axis } = useMemo(() => ({ pivot: s.HTtop.clone(), axis: s.HTtop.clone().sub(s.HTbot).normalize() }), [s]);
  useFrame(() => {
    if (ref.current) ref.current.quaternion.setFromAxisAngle(axis, animRef.current.steerAngle || 0);
  });
  return (
    <group ref={ref} position={pivot}>
      <group position={pivot.clone().negate()}>{children}</group>
    </group>
  );
}

function CableTube({ points, material, r = 0.0045 }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, r, 6, false), [points, r]);
  return <mesh geometry={geo} material={material} />;
}

// little LCD bike computer that shows the live speed
function BikeComputer({ animRef, position, rotation }) {
  const ref = useRef(0);
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 96;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.ctx = c.getContext('2d');
    return t;
  }, []);
  const screen = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [tex]);
  const body = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1c1d21', roughness: 0.5 }), []);
  useFrame((st) => {
    if (st.clock.elapsedTime - ref.current < 0.2) return;
    ref.current = st.clock.elapsedTime;
    const ctx = tex.userData.ctx;
    const v = (animRef.current.speed || 0) * 2.4;
    ctx.fillStyle = '#b9c7b0';
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = '#1d2418';
    ctx.font = 'bold 46px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(v.toFixed(1), 118, 54);
    ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
    ctx.fillText('KM/H', 118, 78);
    ctx.textAlign = 'left';
    ctx.fillText('TI', 8, 78);
    tex.needsUpdate = true;
  });
  return (
    <group position={position} rotation={rotation}>
      <mesh material={body}>
        <boxGeometry args={[0.062, 0.022, 0.078]} />
      </mesh>
      <mesh material={screen} position={[0, 0.0115, 0.002]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.05, 0.04]} />
      </mesh>
    </group>
  );
}

// Lever blade pivots towards the grip while braking.
function BrakeLever({ l, animRef, material }) {
  const ref = useRef();
  const local = useMemo(() => ({ a: l.a.clone().sub(l.body), b: l.b.clone().sub(l.body) }), [l]);
  useFrame(() => {
    if (ref.current) ref.current.rotation.x = (animRef.current.brake || 0) * 0.45;
  });
  return (
    <group ref={ref} position={l.body}>
      <Tube a={local.a} b={local.b} r={0.0065} material={material} />
    </group>
  );
}

// Handlebar, stem, grips, brake levers, cables, shifter and computer.
function Cockpit({ s, m, p, animRef }) {
  const V = (vec, x = 0) => vec.clone().setX(x);
  const parts = useMemo(() => {
    const y = s.stemEnd.y;
    const z = s.stemEnd.z;
    const htMid = s.HTbot.clone().lerp(s.HTtop, 0.55);
    const geared = p.style === 'mtb' || p.style === 'ebike' || p.style === 'hybrid';
    const levers = [];
    const cables = [];
    for (const sd of [-1, 1]) {
      if (s.swept) {
        const g = s.grip.clone().setX(sd * s.grip.x);
        const pivot = g.clone().add(new THREE.Vector3(-sd * 0.01, -0.005, -0.03));
        levers.push({ sd, body: pivot, a: pivot.clone().add(new THREE.Vector3(0, -0.02, 0)), b: g.clone().add(new THREE.Vector3(sd * 0.015, -0.04, 0.1)) });
        cables.push([pivot.clone(), pivot.clone().add(new THREE.Vector3(-sd * 0.05, 0.05, -0.08)), new THREE.Vector3(sd * 0.06, y + 0.02, z - 0.12), new THREE.Vector3(sd * 0.03, htMid.y, s.HTtop.z - 0.05), new THREE.Vector3(sd * 0.04, s.HTbot.y - 0.08, s.HTbot.z + 0.02)]);
      } else {
        const x0 = sd * (s.barHalf - 0.165);
        const body = new THREE.Vector3(x0, y + 0.006, z - 0.02);
        levers.push({ sd, body, a: new THREE.Vector3(x0 + sd * 0.012, y - 0.004, z - 0.042), b: new THREE.Vector3(sd * (s.barHalf - 0.055), y - 0.03, z - 0.07) });
        const end = sd > 0 ? new THREE.Vector3(sd * 0.075, s.FA.y + 0.14, s.FA.z + 0.06) : new THREE.Vector3(sd * 0.035, s.HTbot.y - 0.1, s.HTbot.z + 0.05);
        cables.push([body.clone().add(new THREE.Vector3(0, 0.01, -0.01)), new THREE.Vector3(x0 - sd * 0.06, y + 0.06, z - 0.12), new THREE.Vector3(sd * 0.06, y - 0.01, z - 0.17), new THREE.Vector3(sd * 0.035, htMid.y, s.HTtop.z - 0.07), end]);
        if (geared && sd > 0) {
          const sh = new THREE.Vector3(sd * (s.barHalf - 0.2), y - 0.018, z + 0.005);
          cables.push([sh, sh.clone().add(new THREE.Vector3(-0.05, 0.05, -0.1)), new THREE.Vector3(0.02, y + 0.01, z - 0.19), new THREE.Vector3(0.025, htMid.y - 0.02, s.HTtop.z - 0.06), new THREE.Vector3(0.03, s.HTbot.y - 0.12, s.HTbot.z + 0.06)]);
        }
      }
    }
    return { levers, cables, geared };
  }, [s, p.style]);

  const y = s.stemEnd.y;
  const z = s.stemEnd.z;
  return (
    <group>
      {/* stem with faceplate, spacers and top cap */}
      <Tube a={s.HTtop} b={s.stemEnd} r={0.018} material={m.dark} />
      <mesh geometry={box} material={m.dark} position={[0, y, z - 0.012]} scale={[0.05, 0.042, 0.02]} />
      {[0.012, 0.026].map((d) => (
        <mesh key={d} geometry={cyl} material={m.alloy} position={s.HTtop.clone().add(new THREE.Vector3(0, d, -0.004))} scale={[0.021, 0.01, 0.021]} />
      ))}
      <mesh geometry={cyl} material={m.dark} position={s.HTtop.clone().add(new THREE.Vector3(0, 0.035, -0.006))} scale={[0.019, 0.006, 0.019]} />
      {s.swept ? (
        [-1, 1].map((sd) => {
          const mid = new THREE.Vector3(sd * 0.18, y, z + 0.08);
          const grip = s.grip.clone().setX(sd * s.grip.x);
          return (
            <group key={sd}>
              <Tube a={V(s.stemEnd, 0)} b={mid} r={0.012} material={m.alloy} />
              <Tube a={mid} b={grip} r={0.012} material={m.alloy} />
              <Tube a={grip} b={grip.clone().add(new THREE.Vector3(sd * 0.02, 0, 0.11))} r={0.02} material={m.rubber} />
            </group>
          );
        })
      ) : (
        <group>
          <Tube a={V(s.stemEnd, -s.barHalf)} b={V(s.stemEnd, s.barHalf)} r={0.0125} material={m.dark} />
          <Tube a={V(s.stemEnd, -0.05)} b={V(s.stemEnd, 0.05)} r={0.016} material={m.dark} />
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <Tube a={V(s.stemEnd, sd * (s.barHalf - 0.125))} b={V(s.stemEnd, sd * (s.barHalf + 0.004))} r={0.0185} material={m.rubber} />
              <Tube a={V(s.stemEnd, sd * (s.barHalf - 0.135))} b={V(s.stemEnd, sd * (s.barHalf - 0.12))} r={0.02} material={m.alloy} />
            </group>
          ))}
        </group>
      )}
      {/* brake levers */}
      {parts.levers.map((l) => (
        <group key={l.sd}>
          <mesh geometry={box} material={m.dark} position={l.body} scale={[0.03, 0.026, 0.05]} />
          <BrakeLever l={l} animRef={animRef} material={s.swept ? m.alloy : m.dark} />
        </group>
      ))}
      {parts.geared && !s.swept && <mesh geometry={box} material={m.dark} position={[s.barHalf - 0.2, y - 0.018, z + 0.005]} scale={[0.04, 0.028, 0.04]} />}
      {/* cables */}
      {parts.cables.map((pts, k) => (
        <CableTube key={k} points={pts} material={m.dark} />
      ))}
      <BikeComputer animRef={animRef} position={s.swept ? [0, y + 0.03, z - 0.02] : [-0.075, y + 0.026, z - 0.006]} rotation={[0.35, 0, 0]} />
    </group>
  );
}

export default function ProceduralBike({ bike, animRef }) {
  const p = bike.placeholder;
  const s = getStyle(p.style);
  const m = useMaterials(p);
  const rearWheel = useRef();
  const frontWheel = useRef();
  const crank = useRef();
  const pedalL = useRef();
  const pedalR = useRef();

  const pts = useMemo(() => {
    const V = (vec, x = 0) => vec.clone().setX(x);
    const lerp = (a, b, t) => a.clone().lerp(b, t);
    const ttFront = lerp(s.HTtop, s.HTbot, 0.18);
    const dtFront = lerp(s.HTbot, s.HTtop, 0.12);
    const axis = s.FA.clone().sub(s.HTbot);
    const forkMid = lerp(s.HTbot, s.FA, 0.45);
    return { V, ttFront, dtFront, axis, forkMid };
  }, [s]);

  useFrame(() => {
    const a = animRef.current;
    if (rearWheel.current) rearWheel.current.rotation.x = -a.wheel;
    if (frontWheel.current) frontWheel.current.rotation.x = -a.wheel;
    if (crank.current) crank.current.rotation.x = -a.crank;
    const R = 0.17;
    const c = Math.cos(a.crank);
    const sn = Math.sin(a.crank);
    if (pedalR.current) pedalR.current.position.set(0.15, s.BB.y - R * c, s.BB.z + R * sn);
    if (pedalL.current) pedalL.current.position.set(-0.15, s.BB.y + R * c, s.BB.z - R * sn);
  });

  const { V, ttFront, dtFront, forkMid } = pts;
  const t = s.tube;

  return (
    <group>
      {/* main triangle */}
      <Tube a={s.HTbot} b={s.HTtop.clone().add(new THREE.Vector3(0, 0.02, -0.005))} r={t * 1.45} material={m.paint} />
      {s.TTrear && <Tube a={s.TTrear} b={ttFront} r={t * 0.95} material={m.paint} />}
      {s.stepCurve && <StepTube points={s.stepCurve} r={t * 1.1} material={m.paint} />}
      <Tube a={s.BB} b={dtFront} r={t * 1.25} material={m.paint} />
      <Tube a={s.BB} b={s.STtop} r={t * 1.05} material={m.rear} />
      {/* rear triangle */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <Tube a={V(s.BB, sd * 0.035)} b={V(s.RA, sd * 0.065)} r={t * 0.6} material={m.rear} />
          <Tube a={V(s.SSjoin, sd * 0.022)} b={V(s.RA, sd * 0.065)} r={t * 0.5} material={m.rear} />
        </group>
      ))}
      {/* bottom bracket shell */}
      <mesh geometry={cyl} material={m.paint} position={s.BB} rotation={[0, 0, Math.PI / 2]} scale={[0.035, 0.09, 0.035]} castShadow />
      {/* head tube accent band */}
      <mesh geometry={cyl} material={m.accent} position={s.HTbot.clone().lerp(s.HTtop, 0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), s.HTtop.clone().sub(s.HTbot).normalize())} scale={[t * 1.5, 0.05, t * 1.5]} />

      {/* brand decal on both sides of the down tube */}
      {[1, -1].map((sd) => {
        const mid = s.BB.clone().lerp(dtFront, 0.52);
        const dir = dtFront.clone().sub(s.BB).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
        const len = s.BB.distanceTo(dtFront) * 0.62;
        return (
          <group key={sd} position={mid} quaternion={q}>
            <mesh material={m.decal} position={[sd * (t * 1.25 + 0.002), 0, 0]} rotation={[0, (sd * Math.PI) / 2, 0]}>
              <planeGeometry args={[len, len / 8]} />
            </mesh>
          </group>
        );
      })}

      <Steer s={s} animRef={animRef}>
      {/* fork */}
      {s.fork === 'suspension' ? (
        <group>
          <mesh geometry={box} material={m.dark} position={s.HTbot} scale={[0.16, 0.04, 0.06]} castShadow />
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <Tube a={V(s.HTbot, sd * 0.065)} b={V(forkMid, sd * 0.065)} r={0.016} material={m.alloy} />
              <Tube a={V(forkMid.clone().lerp(s.HTbot, 0.1), sd * 0.065)} b={V(s.FA, sd * 0.065)} r={0.024} material={m.fork} />
            </group>
          ))}
          <Tube a={V(forkMid.clone().lerp(s.HTbot, 0.05), -0.065)} b={V(forkMid.clone().lerp(s.HTbot, 0.05), 0.065)} r={0.014} material={m.dark} />
        </group>
      ) : (
        [-1, 1].map((sd) => <Tube key={sd} a={V(s.HTbot, sd * 0.03)} b={V(s.FA, sd * 0.055)} r={0.015} material={m.fork} />)
      )}

        <Wheel s={s} m={m} position={s.FA} wheelRef={frontWheel} disc={s.disc} knobby={s.fork === 'suspension'} />
        {s.mudguards && (
          <group position={s.FA}>
            <Fender r={s.wheelR + 0.045} start={-0.3} arc={2.2} material={m.guard} />
          </group>
        )}
        {s.basket && (
          <group position={[0, s.stemEnd.y - 0.08, s.FA.z - 0.12]}>
            <mesh material={m.wire}>
              <boxGeometry args={[0.4, 0.26, 0.3, 6, 4, 5]} />
            </mesh>
            <mesh material={m.mesh}>
              <boxGeometry args={[0.39, 0.25, 0.29]} />
            </mesh>
          </group>
        )}
        {s.basket && [-1, 1].map((sd) => <Tube key={sd} a={new THREE.Vector3(sd * 0.12, s.stemEnd.y - 0.21, s.FA.z - 0.08)} b={V(s.FA, sd * 0.06)} r={0.006} material={m.alloy} />)}
      </Steer>

      {/* seatpost + saddle */}
      <Tube a={s.STtop} b={s.saddle} r={0.014} material={m.alloy} />
      <mesh geometry={sphere} material={m.saddle} position={s.saddle.clone().add(new THREE.Vector3(0, 0.025, 0.01))} scale={s.sprung ? [0.11, 0.04, 0.14] : [0.072, 0.026, 0.14]} castShadow />

      <Steer s={s} animRef={animRef}>
        <Cockpit s={s} m={m} p={p} animRef={animRef} />
      </Steer>

      {/* drivetrain */}
      <group ref={crank} position={s.BB}>
        <mesh geometry={cyl} material={m.dark} position={[0.075, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.1, 0.006, 0.1]} castShadow />
        <mesh geometry={cyl} material={m.alloy} position={[0.07, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.075, 0.004, 0.075]} />
        <mesh geometry={box} material={m.dark} position={[0.095, -0.085, 0]} scale={[0.014, 0.19, 0.028]} castShadow />
        <mesh geometry={box} material={m.dark} position={[-0.085, 0.085, 0]} scale={[0.014, 0.19, 0.028]} castShadow />
      </group>
      <mesh ref={pedalR} geometry={box} material={m.dark} scale={[0.09, 0.018, 0.07]} castShadow />
      <mesh ref={pedalL} geometry={box} material={m.dark} scale={[0.09, 0.018, 0.07]} castShadow />
      <mesh geometry={cyl} material={m.alloy} position={V(s.RA, 0.055)} rotation={[0, 0, Math.PI / 2]} scale={[0.045, 0.03, 0.045]} />
      {/* chain runs */}
      <Tube a={new THREE.Vector3(0.075, s.BB.y + 0.1, s.BB.z)} b={new THREE.Vector3(0.06, s.RA.y + 0.045, s.RA.z)} r={0.005} material={m.dark} geometry={cylLow} />
      <Tube a={new THREE.Vector3(0.075, s.BB.y - 0.1, s.BB.z)} b={new THREE.Vector3(0.06, s.RA.y - 0.045, s.RA.z)} r={0.005} material={m.dark} geometry={cylLow} />
      {!s.chainGuard ? <mesh geometry={box} material={m.dark} position={[0.07, s.RA.y - 0.08, s.RA.z - 0.01]} scale={[0.02, 0.1, 0.05]} /> : null}

      {/* wheels */}
      <Wheel s={s} m={m} position={s.RA} wheelRef={rearWheel} disc={s.disc} knobby={s.fork === 'suspension'} />

      {/* roadster extras */}
      {s.mudguards && (
        <>
          <group position={s.RA}>
            <Fender r={s.wheelR + 0.045} start={0.9} arc={2.4} material={m.guard} />
          </group>
        </>
      )}
      {s.chainGuard && (
        <group>
          <mesh geometry={box} material={m.guard} position={[0.11, s.BB.y + 0.01, (s.BB.z + s.RA.z) / 2 - 0.04]} scale={[0.012, 0.15, s.RA.z - s.BB.z + 0.1]} castShadow />
          <mesh geometry={cyl} material={m.guard} position={[0.112, s.BB.y, s.BB.z]} rotation={[0, 0, Math.PI / 2]} scale={[0.12, 0.012, 0.12]} castShadow />
        </group>
      )}
      {s.battery && <Battery s={s} dtFront={dtFront} m={m} />}
      {s.battery && <mesh geometry={cyl} material={m.dark} position={s.RA} rotation={[0, 0, Math.PI / 2]} scale={[0.075, 0.1, 0.075]} castShadow />}
      {/* spoke reflectors, as on the product photos */}
      {(p.style !== 'kids') && [s.RA, s.FA].map((c, k) => (
        <mesh key={k} geometry={box} material={m.reflector} position={[0.01, c.y + s.wheelR * 0.55, c.z]} scale={[0.008, 0.03, 0.09]} />
      ))}
      {s.carrier && (
        <group>
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <Tube a={new THREE.Vector3(sd * 0.08, 0.8, s.STtop.z + 0.02)} b={new THREE.Vector3(sd * 0.08, 0.8, s.RA.z + 0.22)} r={0.008} material={m.paint} />
              <Tube a={new THREE.Vector3(sd * 0.08, 0.8, s.RA.z + 0.05)} b={V(s.RA, sd * 0.075)} r={0.007} material={m.paint} />
            </group>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <Tube key={i} a={new THREE.Vector3(-0.08, 0.8, s.STtop.z + 0.06 + i * 0.15)} b={new THREE.Vector3(0.08, 0.8, s.STtop.z + 0.06 + i * 0.15)} r={0.006} material={m.paint} />
          ))}
        </group>
      )}
    </group>
  );
}

