'use client';
// Studio turntable used behind the menu, bike selection and track selection screens.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import Bicycle from './bike/Bicycle';
import { useStore } from '@/lib/store';
import { getBike } from '@/lib/bikes';
import { BRAND } from '@/lib/brand';

export default function Showroom() {
  const bikeId = useStore((s) => s.bikeId);
  const riderId = useStore((s) => s.riderId);
  const screen = useStore((s) => s.screen);
  const bike = getBike(bikeId);
  const { camera, scene, size, gl } = useThree();
  const spin = useRef();
  const drag = useRef({ active: false, x: 0, vel: 0.25 });
  const speedRef = useRef(1.4);
  const pop = useRef(0);

  useEffect(() => {
    scene.background = null;
    scene.fog = null;
  }, [scene]);

  // pop-in animation whenever the selected bike changes
  useEffect(() => {
    pop.current = 0;
  }, [bikeId, riderId]);

  // drag to rotate
  useEffect(() => {
    const el = gl.domElement;
    const down = (e) => {
      drag.current.active = true;
      drag.current.x = e.clientX;
    };
    const move = (e) => {
      if (!drag.current.active) return;
      const dx = e.clientX - drag.current.x;
      drag.current.x = e.clientX;
      if (spin.current) spin.current.rotation.y += dx * 0.01;
      drag.current.vel = dx * 0.6;
    };
    const up = () => (drag.current.active = false);
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [gl]);

  const aspect = size.width / size.height;
  const wide = aspect > 1.15;
  const layout = useMemo(() => {
    // where the bike sits on screen for each menu
    if (!wide) return { x: 0, y: screen === 'bike' || screen === 'rider' ? 0.55 : 0.35, dist: Math.max(5, 2.9 / (0.63 * aspect)) };
    if (screen === 'menu') return { x: 0.95, y: 0.1, dist: 4.5 };
    if (screen === 'bike') return { x: 0.4, y: 0.15, dist: 4.5 };
    if (screen === 'rider') return { x: 0.45, y: -0.05, dist: 5 };
    return { x: 0, y: 0.95, dist: 5.6 };
  }, [wide, screen, aspect]);

  const target = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    camera.fov = 35;
    camera.near = 0.1;
    camera.far = 100;
    camera.updateProjectionMatrix();
  }, [camera]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const d = drag.current;
    if (!d.active) {
      d.vel += (0.25 - d.vel) * Math.min(1, dt * 1.5);
      if (spin.current) spin.current.rotation.y += d.vel * dt;
    }
    pop.current = Math.min(1, pop.current + dt * 2.2);
    if (spin.current) {
      const e = 1 - Math.pow(1 - pop.current, 3);
      spin.current.scale.setScalar(0.85 + 0.15 * e);
      spin.current.position.y = (1 - e) * 0.25;
    }
    target.set(-layout.x, 0.55 - layout.y + 0.32, layout.dist);
    camera.position.lerp(target, Math.min(1, dt * 3));
    camera.lookAt(-layout.x, 0.55 - layout.y, 0);
  });

  return (
    <group>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} color="#fff4e6" />
      <directionalLight position={[-4, 3, -3]} intensity={1.4} color="#9ec5ff" />
      <spotLight position={[0, 6, 0]} angle={0.5} penumbra={0.8} intensity={30} color="#ffffff" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={2} position={[-4, 1.5, 2]} rotation-y={Math.PI / 3} scale={[2, 4, 1]} />
        <Lightformer form="rect" intensity={2.5} position={[4, 1.5, 2]} rotation-y={-Math.PI / 3} scale={[2, 4, 1]} color={BRAND.colors.primary} />
        <Lightformer form="ring" intensity={2} position={[0, 2, -5]} scale={3} />
      </Environment>

      {/* turntable */}
      <group position={[0, -0.02, 0]}>
        <mesh position={[0, -0.04, 0]} receiveShadow>
          <cylinderGeometry args={[1.2, 1.25, 0.08, 72]} />
          <meshPhysicalMaterial color="#101217" metalness={0.3} roughness={0.45} clearcoat={0.4} clearcoatRoughness={0.35} />
        </mesh>
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.13, 1.17, 96]} />
          <meshBasicMaterial color={BRAND.colors.primary} toneMapped={false} />
        </mesh>
      </group>
      <ContactShadows position={[0, 0.005, 0]} scale={4} blur={2.4} opacity={0.65} far={1.5} resolution={512} />

      <group ref={spin} rotation={[0, -0.6, 0]}>
        <Bicycle bike={bike} speedRef={speedRef} rider={screen === 'rider'} />
      </group>
    </group>
  );
}
