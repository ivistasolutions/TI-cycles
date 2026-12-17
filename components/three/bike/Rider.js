'use client';
// Procedural cyclist with IK legs that follow the pedals and arms that hold the bars.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getStyle, placeBetween, solveIK } from './geometry';

const capsule = (r) => new THREE.CapsuleGeometry(r, 1, 4, 12);
const GEO = {
  thigh: capsule(0.068),
  shin: capsule(0.05),
  upperArm: capsule(0.045),
  forearm: capsule(0.038),
  torso: capsule(0.115),
  neck: capsule(0.04),
  head: new THREE.SphereGeometry(0.098, 24, 18),
  helmet: new THREE.SphereGeometry(0.118, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
  shoe: new THREE.BoxGeometry(0.09, 0.07, 0.25),
  pelvis: new THREE.SphereGeometry(0.13, 16, 12),
};

const L = { thigh: 0.46, shin: 0.48, upper: 0.31, fore: 0.31 };

export default function Rider({ bike, animRef }) {
  const s = getStyle(bike.placeholder?.style);
  const accent = bike.placeholder?.accent || '#E2231A';
  const mats = useMemo(
    () => ({
      jersey: new THREE.MeshStandardMaterial({ color: accent, roughness: 0.55, metalness: 0.05 }),
      jerseyDark: new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.6 }),
      skin: new THREE.MeshStandardMaterial({ color: '#b67a52', roughness: 0.65 }),
      helmet: new THREE.MeshPhysicalMaterial({ color: '#f4f5f7', roughness: 0.25, clearcoat: 1 }),
      shoe: new THREE.MeshStandardMaterial({ color: '#f1f1f1', roughness: 0.5 }),
    }),
    [accent]
  );

  const r = useRef({});
  const set = (k) => (el) => (r.current[k] = el);

  const tmp = useMemo(
    () => ({
      hipL: new THREE.Vector3(),
      hipR: new THREE.Vector3(),
      footL: new THREE.Vector3(),
      footR: new THREE.Vector3(),
      knee: new THREE.Vector3(),
      elbow: new THREE.Vector3(),
      shL: new THREE.Vector3(),
      shR: new THREE.Vector3(),
      gripL: new THREE.Vector3(),
      gripR: new THREE.Vector3(),
      pelvis: new THREE.Vector3(),
      chest: new THREE.Vector3(),
      head: new THREE.Vector3(),
      kneePole: new THREE.Vector3(0, 0.6, -1),
      elbowPoleL: new THREE.Vector3(-0.7, -1, 0.5),
      elbowPoleR: new THREE.Vector3(0.7, -1, 0.5),
    }),
    []
  );

  useFrame(() => {
    const a = animRef.current;
    const R = 0.17;
    const c = Math.cos(a.crank);
    const sn = Math.sin(a.crank);
    const bob = Math.sin(a.crank * 2) * 0.006 * Math.min(1, a.effort);
    const sway = Math.sin(a.crank) * 0.02 * a.effort;
    const t = tmp;
    const o = r.current;

    t.pelvis.copy(s.hip).setX(0).add({ x: sway * 0.3, y: bob, z: 0 });
    t.hipL.copy(t.pelvis).setX(-0.095 + sway * 0.3);
    t.hipR.copy(t.pelvis).setX(0.095 + sway * 0.3);
    t.footR.set(0.13, s.BB.y - R * c + 0.035, s.BB.z + R * sn);
    t.footL.set(-0.13, s.BB.y + R * c + 0.035, s.BB.z - R * sn);

    // legs
    for (const side of ['L', 'R']) {
      const hip = side === 'L' ? t.hipL : t.hipR;
      const foot = side === 'L' ? t.footL : t.footR;
      solveIK(hip, foot, L.thigh, L.shin, t.kneePole, t.knee);
      placeBetween(o['thigh' + side], hip, t.knee);
      placeBetween(o['shin' + side], t.knee, foot);
      o['shoe' + side].position.copy(foot).add({ x: 0, y: -0.005, z: -0.03 });
    }

    // torso
    t.chest.set(sway, s.shoulder.y + bob, s.shoulder.z);
    placeBetween(o.torso, t.pelvis.clone().add({ x: 0, y: 0.06, z: 0 }), t.chest);
    o.torso.scale.x = 1.35;
    o.torso.scale.z = 0.9;
    o.pelvis.position.copy(t.pelvis);

    // head
    const lean = new THREE.Vector3().subVectors(t.chest, t.pelvis).normalize();
    t.head.copy(t.chest).addScaledVector(lean, 0.1).add({ x: 0, y: 0.13, z: -0.07 });
    placeBetween(o.neck, t.chest, t.head);
    o.head.position.copy(t.head);
    o.helmet.position.copy(t.head).add({ x: 0, y: 0.015, z: 0.01 });
    o.helmet.rotation.x = -0.35 + (lean.z < 0 ? 0.25 : 0);

    // arms
    t.shL.set(-s.shoulder.x + sway, s.shoulder.y - 0.03 + bob, s.shoulder.z + 0.02);
    t.shR.set(s.shoulder.x + sway, s.shoulder.y - 0.03 + bob, s.shoulder.z + 0.02);
    t.gripL.set(-s.grip.x, s.grip.y + 0.02, s.grip.z);
    t.gripR.set(s.grip.x, s.grip.y + 0.02, s.grip.z);
    solveIK(t.shL, t.gripL, L.upper, L.fore, t.elbowPoleL, t.elbow);
    placeBetween(o.upperArmL, t.shL, t.elbow);
    placeBetween(o.forearmL, t.elbow, t.gripL);
    solveIK(t.shR, t.gripR, L.upper, L.fore, t.elbowPoleR, t.elbow);
    placeBetween(o.upperArmR, t.shR, t.elbow);
    placeBetween(o.forearmR, t.elbow, t.gripR);
  });

  const M = (k, geo, mat) => <mesh ref={set(k)} geometry={geo} material={mat} castShadow />;

  return (
    <group>
      {M('pelvis', GEO.pelvis, mats.jerseyDark)}
      {M('torso', GEO.torso, mats.jersey)}
      {M('neck', GEO.neck, mats.skin)}
      {M('head', GEO.head, mats.skin)}
      {M('helmet', GEO.helmet, mats.helmet)}
      {M('thighL', GEO.thigh, mats.jerseyDark)}
      {M('thighR', GEO.thigh, mats.jerseyDark)}
      {M('shinL', GEO.shin, mats.skin)}
      {M('shinR', GEO.shin, mats.skin)}
      {M('shoeL', GEO.shoe, mats.shoe)}
      {M('shoeR', GEO.shoe, mats.shoe)}
      {M('upperArmL', GEO.upperArm, mats.jersey)}
      {M('upperArmR', GEO.upperArm, mats.jersey)}
      {M('forearmL', GEO.forearm, mats.skin)}
      {M('forearmR', GEO.forearm, mats.skin)}
    </group>
  );
}
