'use client';
// Energy tokens: instanced hex coins + rings + additive halo sprites.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { glowTexture } from '@/lib/textures';

export const TOKEN_POOL = 60;
const _o = new THREE.Object3D();
const _v = { x: 0, y: 0, z: 0, yaw: 0 };

export default function Tokens({ world }) {
  const coin = useRef();
  const ring = useRef();
  const res = useMemo(() => {
    const coinGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.09, 6).rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({ color: '#FFB81C', emissive: '#ff8a00', emissiveIntensity: 0.65, metalness: 0.85, roughness: 0.25 });
    const ringGeo = new THREE.TorusGeometry(0.42, 0.025, 8, 36);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false });
    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TOKEN_POOL * 3), 3));
    const haloMat = new THREE.PointsMaterial({ map: glowTexture(), size: 1.6, color: '#ffc94a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, opacity: 0.75 });
    const halo = new THREE.Points(haloGeo, haloMat);
    halo.frustumCulled = false;
    return { coinGeo, coinMat, ringGeo, ringMat, halo };
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const hp = res.halo.geometry.attributes.position.array;
    for (let i = 0; i < TOKEN_POOL; i++) {
      const tk = world.tokens[i];
      if (!tk.active) {
        _o.scale.setScalar(0);
        _o.position.set(0, -50, 0);
        hp[i * 3 + 1] = -50;
      } else {
        const bob = Math.sin(t * 3 + tk.z * 0.3) * 0.08;
        const c = world.course;
        if (c && !c.flat) {
          c.toView(tk.x, -tk.z, _v);
          _o.position.set(_v.x, _v.y + tk.y + bob, _v.z);
        } else _o.position.set(tk.x, tk.y + bob, tk.z);
        _o.rotation.set(0, t * 2.6 + i, 0);
        _o.scale.setScalar(1);
        hp[i * 3] = _o.position.x;
        hp[i * 3 + 1] = _o.position.y;
        hp[i * 3 + 2] = _o.position.z;
      }
      _o.updateMatrix();
      coin.current.setMatrixAt(i, _o.matrix);
      ring.current.setMatrixAt(i, _o.matrix);
    }
    coin.current.instanceMatrix.needsUpdate = true;
    ring.current.instanceMatrix.needsUpdate = true;
    res.halo.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={coin} args={[res.coinGeo, res.coinMat, TOKEN_POOL]} castShadow frustumCulled={false} />
      <instancedMesh ref={ring} args={[res.ringGeo, res.ringMat, TOKEN_POOL]} frustumCulled={false} />
      <primitive object={res.halo} />
    </group>
  );
}
