'use client';
// Bicycle = real GLB model when supplied in lib/bikes.js, otherwise the placeholder.
import { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import ProceduralBike from './ProceduralBike';
import Rider from './Rider';
import RealRider from './RealRider';
import { getStyle } from './geometry';

class ModelBoundary extends Component {
  constructor(p) {
    super(p);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.warn('[TI Ride] Could not load bike model, using placeholder:', err?.message);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function GLBBike({ bike, animRef }) {
  const { scene } = useGLTF(bike.model);
  const wheels = useRef([]);
  const object = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    // auto-fit: scale to target length, sit on the ground, centre on X/Z
    const fit = bike.modelFit || {};
    root.rotation.y = fit.rotationY || 0;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const scale = (fit.length || 1.75) / Math.max(size.x, size.z);
    const wrap = new THREE.Group();
    wrap.add(root);
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(root);
    const c = b2.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -b2.min.y, -c.z);
    return wrap;
  }, [scene, bike.modelFit]);

  useEffect(() => {
    const names = bike.modelFit?.wheelNodes || [];
    wheels.current = names.map((n) => object.getObjectByName(n)).filter(Boolean);
  }, [object, bike.modelFit]);

  useFrame(() => {
    for (const w of wheels.current) w.rotation.x = -animRef.current.wheel;
  });

  return <primitive object={object} />;
}

class RiderBoundary extends Component {
  constructor(p) {
    super(p);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.warn('[TI Ride] Realistic rider unavailable, using simple rider:', err?.message);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * speedRef: { current: number } in m/s – drives wheels, cranks and the rider's cadence.
 * poseRef:  { current: { stand, lean, steer } } – rider posture (0..1), optional.
 * onStroke: called on every quarter crank turn with { kind: 'stroke' | 'tick', speed }.
 */
export default function Bicycle({ bike, speedRef, poseRef, rider = true, onStroke, fpRef, eyeRef }) {
  const animRef = useRef({ wheel: 0, crank: 0, effort: 0, stand: 0, lean: 0, steer: 0, steerAngle: 0, speed: 0 });
  const frameRef = useRef();
  const lastQuarter = useRef(0);
  const st = getStyle(bike.placeholder?.style);
  const scale = bike.model ? 1 : st.scale || 1;
  const R = st.wheelR * scale;

  useFrame((state, dt) => {
    const sp = speedRef ? speedRef.current : 0;
    const a = animRef.current;
    a.wheel += (sp / R) * dt;
    // cranks only turn while the rider pedals (freewheel when coasting)
    const pedal = poseRef?.current ? poseRef.current.pedal ?? 1 : 1;
    a.crank += sp * 0.62 * dt * pedal;
    a.effort += (Math.min(1, sp / 18) - a.effort) * Math.min(1, dt * 3);
    const pose = poseRef?.current;
    a.stand = pose ? pose.stand : 0;
    a.lean = pose ? pose.lean : 0;
    a.steer = pose ? pose.steer : 0;
    a.speed = sp;
    a.pedal = pose?.pedal ?? 1;
    a.jolt = pose?.jolt || 0;
    a.accel = pose?.accel || 0;
    a.brake = pose?.brake || 0;
    const steerTarget = pose?.steerAngle || 0;
    a.steerAngle += (steerTarget - a.steerAngle) * Math.min(1, dt * 10);

    // out of the saddle the bike rocks side to side under the rider; at speed it buzzes a little
    const f = frameRef.current;
    if (f) {
      f.rotation.z = Math.sin(a.crank) * 0.085 * a.stand;
      const buzz = Math.min(1, Math.max(0, (sp - 18) / 20)) * 0.0022;
      f.position.y = buzz ? (Math.sin(state.clock.elapsedTime * 63) + Math.sin(state.clock.elapsedTime * 97)) * buzz : 0;
    }
    if (onStroke) {
      const q = Math.floor(a.crank / (Math.PI / 2));
      if (q !== lastQuarter.current) {
        lastQuarter.current = q;
        onStroke({ kind: q % 2 === 0 ? 'stroke' : 'tick', speed: sp });
      }
    }
  });

  const placeholder = <ProceduralBike bike={bike} animRef={animRef} />;
  const simpleRider = <Rider bike={bike} animRef={animRef} />;

  return (
    <group scale={scale}>
      <group ref={frameRef}>
        {bike.model ? (
          <ModelBoundary fallback={placeholder}>
            <Suspense fallback={placeholder}>
              <GLBBike bike={bike} animRef={animRef} />
            </Suspense>
          </ModelBoundary>
        ) : (
          placeholder
        )}
      </group>
      {rider && (
        // if the chosen rider's body can't load, use the default body with the same looks,
        // and only then the simple built-in rider
        <RiderBoundary
          fallback={
            <RiderBoundary fallback={simpleRider}>
              <Suspense fallback={simpleRider}>
                <RealRider bike={bike} animRef={animRef} frameRef={frameRef} fpRef={fpRef} eyeRef={eyeRef} fallbackBody />
              </Suspense>
            </RiderBoundary>
          }
        >
          <Suspense fallback={simpleRider}>
            <RealRider bike={bike} animRef={animRef} frameRef={frameRef} fpRef={fpRef} eyeRef={eyeRef} />
          </Suspense>
        </RiderBoundary>
      )}
    </group>
  );
}
