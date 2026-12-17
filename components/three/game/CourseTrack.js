'use client';
// Road ribbon + terrain strip that follow a career level's course (curves, hills, side
// hills, river valleys). Rebuilt every frame from path coordinates, so the world bends
// and rolls around the rider. Mixed road surfaces are blended per vertex.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { roadSurface, groundSurface } from '@/lib/levelTextures';
import { game } from '@/lib/gameState';

const BEHIND = 30;
const AHEAD = 400;
const ROAD_STEP = 2;
// terrain rows: every 2 m close to the rider (matches the road rows exactly), 5 m further out
const GROUND_ROWS = (() => {
  const r = [];
  for (let s = -30; s < 70; s += 2) r.push(s);
  for (let s = 70; s <= 400; s += 5) r.push(s);
  return r;
})();
const GROUND_HALF = 150;
const GROUND_COLS = 41;

function gridIndex(rows, cols) {
  const idx = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      idx.push(a, b, d, b, e, d); // counter-clockwise seen from above
    }
  }
  return idx;
}

function makeRoadMaterial(level) {
  const v = level.visuals;
  const main = roadSurface(v.road);
  const mixed = level.surface === 'mixed';
  const mat = new THREE.MeshStandardMaterial({
    map: main.map,
    normalMap: main.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: v.road === 'trail' ? 0.92 : v.road === 'concrete' ? 0.7 : 0.82,
    metalness: 0,
    polygonOffset: true, // the road always wins against the terrain underneath
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  if (mixed) {
    const gravel = roadSurface('gravel');
    const planks = roadSurface('planks');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.mapGravel = { value: gravel.map };
      shader.uniforms.mapPlanks = { value: planks.map };
      shader.vertexShader = 'attribute float surface; varying float vSurface;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurface = surface;');
      shader.fragmentShader =
        'uniform sampler2D mapGravel; uniform sampler2D mapPlanks; varying float vSurface;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec4 gC = texture2D(mapGravel, vMapUv);
          vec4 pC = texture2D(mapPlanks, vMapUv);
          float wG = clamp(1.0 - abs(vSurface - 1.0), 0.0, 1.0);
          float wP = clamp(vSurface - 1.0, 0.0, 1.0);
          float wA = clamp(1.0 - vSurface, 0.0, 1.0);
          diffuseColor.rgb = sampledDiffuseColor.rgb * wA + gC.rgb * wG + pC.rgb * wP;`
        );
    };
    mat.customProgramCacheKey = () => 'mixed-road';
  }
  return mat;
}

export default function CourseTrack({ level, course }) {
  const roadRef = useRef();
  const groundRef = useRef();
  const waterRefs = useRef([]);
  const farRef = useRef();
  const minH = useMemo(() => {
    let m = Infinity;
    for (let d = 0; d < course.length + 600; d += 5) m = Math.min(m, course.H(d));
    return m;
  }, [course]);
  const v = level.visuals;
  const half = (v.roadWidth || 9) / 2;

  const res = useMemo(() => {
    // road ribbon: 3 columns (left edge, centre, right edge)
    const rRows = Math.floor((BEHIND + AHEAD) / ROAD_STEP) + 1;
    const rCols = 3;
    const road = new THREE.BufferGeometry();
    road.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rRows * rCols * 3), 3));
    road.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(rRows * rCols * 2), 2));
    road.setAttribute('surface', new THREE.BufferAttribute(new Float32Array(rRows * rCols), 1));
    road.setIndex(gridIndex(rRows, rCols));

    // terrain strip
    const gRows = GROUND_ROWS.length;
    const ground = new THREE.BufferGeometry();
    ground.setAttribute('position', new THREE.BufferAttribute(new Float32Array(gRows * GROUND_COLS * 3), 3));
    ground.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(gRows * GROUND_COLS * 2), 2));
    ground.setIndex(gridIndex(gRows, GROUND_COLS));
    // denser columns near the road
    const cols = [];
    for (let c = 0; c < GROUND_COLS; c++) {
      const t = (c / (GROUND_COLS - 1)) * 2 - 1;
      cols.push(Math.sign(t) * (half + 0.4 + (GROUND_HALF - half) * Math.pow(Math.abs(t), 1.6)) * (Math.abs(t) < 1e-6 ? 0 : 1));
    }
    const g = groundSurface(v.ground);
    const groundMat = new THREE.MeshStandardMaterial({ map: g.map, normalMap: g.normalMap, roughness: 0.96 });
    const farMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(v.fog.color).multiplyScalar(0.85), roughness: 1 });
    return { road, rRows, rCols, ground, gRows, cols, roadMat: makeRoadMaterial(level), groundMat, farMat };
  }, [level, half, v]);

  const tmp = useMemo(() => ({ o: { x: 0, y: 0, z: 0, yaw: 0 } }), []);

  useFrame(() => {
    const o = tmp.o;
    // road
    const rp = res.road.attributes.position.array;
    const ru = res.road.attributes.uv.array;
    const rs = res.road.attributes.surface.array;
    for (let r = 0; r < res.rRows; r++) {
      const s = -BEHIND + r * ROAD_STEP;
      const D = course.d0 + s;
      const surf = course.surfaceAt(D);
      for (let c = 0; c < res.rCols; c++) {
        const ox = (c - 1) * half;
        course.toView(ox, s, o);
        const i = r * res.rCols + c;
        rp[i * 3] = o.x;
        rp[i * 3 + 1] = o.y + 0.02;
        rp[i * 3 + 2] = o.z;
        ru[i * 2] = c / 2;
        ru[i * 2 + 1] = D / 9;
        rs[i] = surf;
      }
    }
    res.road.attributes.position.needsUpdate = true;
    res.road.attributes.uv.needsUpdate = true;
    res.road.attributes.surface.needsUpdate = true;
    res.road.computeVertexNormals();
    res.road.computeBoundingSphere();

    // terrain
    const gp = res.ground.attributes.position.array;
    const gu = res.ground.attributes.uv.array;
    for (let r = 0; r < res.gRows; r++) {
      const s = GROUND_ROWS[r];
      const D = course.d0 + s;
      for (let c = 0; c < GROUND_COLS; c++) {
        const ox = res.cols[c];
        course.toView(ox, s, o, true);
        const i = r * GROUND_COLS + c;
        gp[i * 3] = o.x;
        gp[i * 3 + 1] = ox === 0 ? course.heightAhead(s) - 0.3 : Math.abs(ox) < half + 0.5 ? course.heightAhead(s) - 0.04 : o.y - 0.03;
        gp[i * 3 + 2] = o.z;
        gu[i * 2] = ox / 10;
        gu[i * 2 + 1] = D / 10;
      }
    }
    // under a bridge the strip follows the valley floor everywhere
    for (let r = 0; r < res.gRows; r++) {
      const s = GROUND_ROWS[r];
      if (!course.onBridge(course.d0 + s) && !course.onBridge(course.d0 + s - 15) && !course.onBridge(course.d0 + s + 15)) continue;
      for (let c = 0; c < GROUND_COLS; c++) {
        const ox = res.cols[c];
        course.toView(ox, s, o, true);
        gp[(r * GROUND_COLS + c) * 3 + 1] = o.y - 0.03;
      }
    }
    res.ground.attributes.position.needsUpdate = true;
    res.ground.attributes.uv.needsUpdate = true;
    res.ground.computeVertexNormals();
    res.ground.computeBoundingSphere();

    if (farRef.current) farRef.current.position.y = minH - course.h0 - 3;

    // river water planes under bridges
    (level.course.bridges || []).forEach(([from, to, depth], k) => {
      const w = waterRefs.current[k];
      if (!w) return;
      const mid = (from + to) / 2;
      const s = mid - course.d0;
      w.visible = s > -80 && s < AHEAD;
      if (!w.visible) return;
      course.toView(0, s, o);
      w.position.set(o.x, o.y - depth * 0.72, o.z);
      w.rotation.y = o.yaw;
    });
    void game;
  });

  return (
    <group>
      <mesh geometry={res.road} material={res.roadMat} receiveShadow frustumCulled={false} />
      <mesh geometry={res.ground} material={res.groundMat} receiveShadow frustumCulled={false} />
      {/* far apron so the horizon never shows a gap past the terrain strip */}
      <mesh ref={farRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -4, -200]} material={res.farMat}>
        <planeGeometry args={[2400, 1600]} />
      </mesh>
      {(level.course.bridges || []).map((b, k) => (
        <group key={k} ref={(el) => (waterRefs.current[k] = el)}>
          <mesh rotation-x={-Math.PI / 2}>
            <planeGeometry args={[160, b[1] - b[0] + 70]} />
            <meshPhysicalMaterial color="#3d7f97" roughness={0.08} metalness={0.1} clearcoat={1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
