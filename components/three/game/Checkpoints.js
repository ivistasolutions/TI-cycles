'use client';
// Glowing blue/purple checkpoint portals and the finish gate, placed along the course.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const portalVert = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const portalFrag = /* glsl */ `
  uniform float uTime; uniform float uPassed; uniform vec3 uA; uniform vec3 uB; uniform float uFinish;
  varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    vec2 uv = vUv;
    vec3 col = mix(uA, uB, uv.y + 0.15 * sin(uv.x * 6.0 + uTime));
    // rising energy streaks
    float streak = smoothstep(0.75, 1.0, sin(uv.x * 40.0 + sin(uv.y * 3.0 + uTime) * 2.0)) * 0.5;
    float flow = fract(uv.y * 2.0 - uTime * 0.6);
    streak *= smoothstep(0.0, 0.5, flow) * (1.0 - flow);
    // sparkles
    vec2 g = floor(vec2(uv.x * 60.0, uv.y * 40.0 - uTime * 6.0));
    float sp = step(0.985, h(g)) * (0.6 + 0.4 * sin(uTime * 10.0 + h(g) * 30.0));
    float edge = smoothstep(0.0, 0.12, uv.x) * smoothstep(0.0, 0.12, 1.0 - uv.x);
    float a = (0.16 + streak + sp * 1.5) * edge * (1.0 - 0.75 * uPassed);
    col = mix(col, vec3(0.4, 1.0, 0.55), uPassed * 0.8);
    if (uFinish > 0.5) {
      float chk = mod(floor(uv.x * 18.0) + floor(uv.y * 12.0 - uTime * 2.0), 2.0);
      col = mix(col, vec3(1.0, 0.85, 0.3), 0.6) + chk * 0.08;
    }
    gl_FragColor = vec4(col * 1.6, a);
  }`;

function finishTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const x = c.getContext('2d');
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 5; j++) {
      x.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      x.fillRect(i * 32, j * 32, 32, 32);
    }
  x.fillStyle = '#e2231a';
  x.fillRect(200, 18, 624, 124);
  x.fillStyle = '#fff';
  x.font = '900 italic 92px system-ui, Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('FINISH', 512, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Gate({ finish, state }) {
  const ref = useRef();
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: portalVert,
        fragmentShader: portalFrag,
        uniforms: {
          uTime: { value: 0 },
          uPassed: { value: 0 },
          uFinish: { value: finish ? 1 : 0 },
          uA: { value: new THREE.Color(finish ? '#ffb81c' : '#2b6cff') },
          uB: { value: new THREE.Color(finish ? '#ff3c3c' : '#b44dff') },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    [finish]
  );
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: finish ? '#ffcf5a' : '#6a7dff', toneMapped: false }), [finish]);
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1c1f26', metalness: 0.8, roughness: 0.35 }), []);
  const banner = useMemo(() => (finish ? new THREE.MeshStandardMaterial({ map: finishTexture(), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.15 }) : null), [finish]);
  state.ref = ref;
  state.mat = mat;
  state.glow = glow;
  return (
    <group ref={ref} visible={false}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 5.4, 0, 0]}>
          <mesh material={metal} position={[0, 2.4, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.34, 4.8, 16]} />
          </mesh>
          {[0.8, 2.0, 3.2, 4.4].map((y) => (
            <mesh key={y} material={glow} position={[0, y, 0]}>
              <torusGeometry args={[0.33, 0.05, 8, 24]} />
            </mesh>
          ))}
          <mesh material={glow} position={[0, 4.95, 0]}>
            <sphereGeometry args={[0.32, 18, 12]} />
          </mesh>
        </group>
      ))}
      <mesh material={metal} position={[0, 4.9, 0]} castShadow>
        <boxGeometry args={[11.2, 0.35, 0.45]} />
      </mesh>
      <mesh material={glow} position={[0, 4.68, 0]}>
        <boxGeometry args={[10.4, 0.06, 0.48]} />
      </mesh>
      {banner && (
        <mesh material={banner} position={[0, 5.45, 0]}>
          <boxGeometry args={[9.5, 1.3, 0.2]} />
        </mesh>
      )}
      <mesh material={mat} position={[0, 2.4, 0]}>
        <planeGeometry args={[10.4, 4.7]} />
      </mesh>
    </group>
  );
}

/** distances: [{ d, finish }]; passed flags are read from `passedRef.current[i]` */
export default function Checkpoints({ course, gates, passedRef }) {
  const states = useMemo(() => gates.map(() => ({})), [gates]);
  const o = useMemo(() => ({ x: 0, y: 0, z: 0, yaw: 0 }), []);
  useFrame((st, dt) => {
    gates.forEach((g, i) => {
      const S = states[i];
      const grp = S.ref?.current;
      if (!grp) return;
      const s = g.d - course.d0;
      grp.visible = s > -12 && s < 380;
      if (!grp.visible) return;
      course.toView(0, s, o);
      grp.position.set(o.x, o.y, o.z);
      grp.rotation.y = o.yaw;
      S.mat.uniforms.uTime.value = st.clock.elapsedTime;
      const passed = passedRef.current[i] ? 1 : 0;
      S.mat.uniforms.uPassed.value += (passed - S.mat.uniforms.uPassed.value) * Math.min(1, dt * 4);
      if (passed && !g.finish) S.glow.color.lerp(new THREE.Color('#5dff8a'), Math.min(1, dt * 4));
    });
  });
  return gates.map((g, i) => <Gate key={i} finish={g.finish} state={states[i]} />);
}
