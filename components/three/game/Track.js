'use client';
// Road + ground planes with scrolling textures (the world never really moves).
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { roadTexture, groundTexture } from '@/lib/textures';
import { game, ROAD_HALF } from '@/lib/gameState';

const LENGTH = 420;
const NEAR = 25;

export default function Track({ env }) {
  const { roadMat, groundMat, edgeMat, curbMat } = useMemo(() => {
    const rt = roadTexture(env.road);
    rt.repeat.set(1, LENGTH / 9);
    const gt = groundTexture(env.ground);
    gt.repeat.set(700 / 10, LENGTH / 10);
    const roadMat = new THREE.MeshStandardMaterial({ map: rt, roughness: env.road === 'dirt' ? 0.95 : 0.82, metalness: 0 });
    const groundMat = new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 });
    const edgeColor = env.id === 'city' ? '#9d9a93' : env.id === 'nature' ? '#7d7466' : '#8a5e3d';
    const edgeMat = new THREE.MeshStandardMaterial({ color: edgeColor, roughness: 0.95 });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.7 });
    return { roadMat, groundMat, edgeMat, curbMat };
  }, [env]);

  useFrame(() => {
    roadMat.map.offset.y = (game.distance / 9) % 1;
    groundMat.map.offset.y = (game.distance / 10) % 1;
  });

  const midZ = NEAR - LENGTH / 2;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, midZ]} material={roadMat} receiveShadow>
        <planeGeometry args={[ROAD_HALF * 2, LENGTH]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, midZ]} material={groundMat} receiveShadow>
        <planeGeometry args={[700, LENGTH]} />
      </mesh>
      {/* shoulders / curbs: uniform along Z so they never need to scroll */}
      {[-1, 1].map((s) => (
        <group key={s}>
          {env.id === 'city' ? (
            <mesh position={[s * (ROAD_HALF + 0.12), 0.07, midZ]} material={curbMat} receiveShadow castShadow>
              <boxGeometry args={[0.24, 0.14, LENGTH]} />
            </mesh>
          ) : (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s * (ROAD_HALF + 0.35), -0.005, midZ]} material={edgeMat} receiveShadow>
              <planeGeometry args={[0.7, LENGTH]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
