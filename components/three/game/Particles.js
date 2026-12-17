'use client';
// Pooled GPU point particles: token bursts, crash sparks, dust and mud splashes.
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { glowTexture } from '@/lib/textures';

const MAX = 600;

export default function Particles({ world }) {
  const gl = useThree((s) => s.gl);
  const sys = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX * 3);
    const col = new Float32Array(MAX * 3);
    const size = new Float32Array(MAX);
    const alpha = new Float32Array(MAX);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, uScale: { value: 300 } },
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        varying vec3 vColor; varying float vAlpha; uniform float uScale;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = max(0.1, -mv.z);
          gl_PointSize = min(aSize * uScale / dist, 48.0 * uScale / 300.0);
          vColor = aColor;
          vAlpha = aAlpha * smoothstep(1.2, 3.0, dist); // no giant blobs right in front of the lens
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; varying vec3 vColor; varying float vAlpha;
        void main(){
          vec4 t = texture2D(map, gl_PointCoord);
          gl_FragColor = vec4(vColor * 1.4, t.a * vAlpha);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    const p = Array.from({ length: MAX }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 0.3, g: 0, r: 1, gC: 1, b: 1, additive: true }));
    return { geo, mat, points, p, cursor: 0 };
  }, []);

  useEffect(() => {
    world.emit = (x, y, z, count, color, opts = {}) => {
      const c = new THREE.Color(color);
      const { speed = 4, up = 2, life = 0.7, size = 0.35, gravity = 6, spread = 1 } = opts;
      for (let i = 0; i < count; i++) {
        const k = sys.cursor;
        sys.cursor = (sys.cursor + 1) % MAX;
        const q = sys.p[k];
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const sp = speed * (0.4 + Math.random() * 0.6);
        q.vx = Math.sin(ph) * Math.cos(th) * sp * spread;
        q.vy = Math.abs(Math.cos(ph)) * sp * 0.6 + up * Math.random();
        q.vz = Math.sin(ph) * Math.sin(th) * sp * spread;
        q.life = q.max = life * (0.6 + Math.random() * 0.4);
        q.size = size * (0.6 + Math.random() * 0.8);
        q.g = gravity;
        const pos = sys.geo.attributes.position.array;
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        const col = sys.geo.attributes.aColor.array;
        col[k * 3] = c.r;
        col[k * 3 + 1] = c.g;
        col[k * 3 + 2] = c.b;
      }
    };
    return () => {
      world.emit = () => {};
    };
  }, [world, sys]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const dz = world.dz || 0;
    const pos = sys.geo.attributes.position.array;
    const size = sys.geo.attributes.aSize.array;
    const alpha = sys.geo.attributes.aAlpha.array;
    sys.mat.uniforms.uScale.value = 300 * gl.getPixelRatio();
    for (let k = 0; k < MAX; k++) {
      const q = sys.p[k];
      if (q.life <= 0) {
        alpha[k] = 0;
        continue;
      }
      q.life -= dt;
      q.vy -= q.g * dt;
      pos[k * 3] += q.vx * dt;
      pos[k * 3 + 1] = Math.max(0.02, pos[k * 3 + 1] + q.vy * dt);
      pos[k * 3 + 2] += q.vz * dt + dz;
      const t = Math.max(0, q.life / q.max);
      alpha[k] = t;
      size[k] = q.size * (0.5 + (1 - t) * 0.8);
    }
    sys.geo.attributes.position.needsUpdate = true;
    sys.geo.attributes.aSize.needsUpdate = true;
    sys.geo.attributes.aAlpha.needsUpdate = true;
    sys.geo.attributes.aColor.needsUpdate = true;
  });

  return <primitive object={sys.points} />;
}
