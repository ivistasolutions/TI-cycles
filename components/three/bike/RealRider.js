'use client';
// Realistic rigged cyclist driven by full-body IK:
//  • feet locked to the pedals (with ankling), hands locked to the grips, fingers wrapped
//  • posture blends with speed: seated → leaning (medium) → out-of-the-saddle sprint (boost)
// Works with /models/rider.glb (MakeHuman rig, built by tools/build-rider.py) and with
// Mixamo-style rigs, so a commissioned photoreal character can replace it.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getStyle, solveIK } from './geometry';
import { createRiderMaterials, createHelmet, createEye, createPonytail } from './riderMaterials';
import { RIDER_MODELS, getRider } from '@/lib/riders';
import { useStore } from '@/lib/store';

export const RIDER_URL = '/models/rider.glb';

const CRANK = 0.17;
export const FP_NEAR = 0.3;
export const FP_UPRIGHT = 0.1; // first person: body parts closer than this to the lens are cut away
const PEDAL_X = 0.15;

// ── bone lookup (MakeHuman first, then Mixamo / generic names) ───────────────
function sideNames(S) {
  const mh = S === 'L' ? '.L' : '.R';
  const mx = S === 'L' ? 'Left' : 'Right';
  const fingersMH = [2, 3, 4, 5].map((f) => [1, 2, 3].map((k) => `finger${f}-${k}${mh}`));
  const fingersMX = ['Index', 'Middle', 'Ring', 'Pinky'].map((f) => [1, 2, 3].map((k) => `${mx}Hand${f}${k}`));
  return {
    upperArm: [`upperarm01${mh}`, `${mx}Arm`],
    foreArm: [`lowerarm01${mh}`, `${mx}ForeArm`],
    hand: [`wrist${mh}`, `${mx}Hand`],
    thigh: [`upperleg01${mh}`, `${mx}UpLeg`],
    shin: [`lowerleg01${mh}`, `${mx}Leg`],
    foot: [`foot${mh}`, `${mx}Foot`],
    ball: [[`toe2-1${mh}`, `toe3-1${mh}`, `toe4-1${mh}`], [`${mx}ToeBase`]],
    index: [`finger2-1${mh}`, `${mx}HandIndex1`],
    middle: [`finger3-1${mh}`, `${mx}HandMiddle1`],
    pinky: [`finger5-1${mh}`, `${mx}HandPinky1`],
    fingers: [fingersMH, fingersMX],
    thumb: [[1, 2, 3].map((k) => `finger1-${k}${mh}`), [1, 2, 3].map((k) => `${mx}HandThumb${k}`)],
  };
}
const CORE = {
  hips: ['root', 'Hips'],
  spine: [['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], ['Spine', 'Spine1', 'Spine2']],
  neck: [['neck01', 'neck02', 'neck03'], ['Neck']],
  head: ['head', 'Head'],
};

function indexBones(root) {
  const map = new Map();
  root.traverse((o) => {
    if (o.isBone) map.set(norm(o.name), o);
  });
  return { get: (n) => map.get(norm(n)) };
}
// GLTFLoader strips '.' and ':' from node names; Mixamo adds a 'mixamorig' prefix
const norm = (n) => n.replace(/[.:\s]/g, '').replace(/^mixamorig\d*/i, '').toLowerCase();
const pickOne = (map, names) => names.map((n) => map.get(n)).find(Boolean) || null;
function pickChain(map, variants) {
  for (const v of variants) {
    const list = (Array.isArray(v[0]) ? v.flat() : v).map((n) => map.get(n));
    if (list.every(Boolean)) return list;
  }
  return [];
}
function pickGroups(map, variants) {
  for (const v of variants) {
    const groups = v.map((g) => g.map((n) => map.get(n)).filter(Boolean)).filter((g) => g.length);
    if (groups.length) return groups;
  }
  return [];
}

// ── scratch objects ──────────────────────────────────────────────────────────
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _k = new THREE.Vector3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _wq = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const ID = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

function worldDelta(bone, dq) {
  bone.getWorldQuaternion(_wq);
  bone.parent.getWorldQuaternion(_pq);
  _wq.premultiply(dq);
  bone.quaternion.copy(_pq.invert().multiply(_wq));
  bone.updateMatrixWorld(true);
}
function setWorldQuat(bone, q) {
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(q));
  bone.updateMatrixWorld(true);
}
function aimBone(bone, from, to, target) {
  _a.subVectors(to, from).normalize();
  _b.subVectors(target, from).normalize();
  _q.setFromUnitVectors(_a, _b);
  worldDelta(bone, _q);
}
function twoBone(upper, lower, end, target, pole) {
  const A = upper.getWorldPosition(new THREE.Vector3());
  const B = lower.getWorldPosition(new THREE.Vector3());
  const C = end.getWorldPosition(new THREE.Vector3());
  const l1 = A.distanceTo(B);
  const l2 = B.distanceTo(C);
  solveIK(A, target, l1, l2, pole, _k);
  aimBone(upper, A, B, _k.clone());
  lower.getWorldPosition(B);
  end.getWorldPosition(C);
  aimBone(lower, B, C, target);
}
// rotation taking basis (a0,b0) to (a1,b1)
function basisRotation(a0, b0, a1, b1, out) {
  const x0 = a0.clone().normalize();
  const z0 = new THREE.Vector3().crossVectors(x0, b0).normalize();
  const y0 = new THREE.Vector3().crossVectors(z0, x0);
  const x1 = a1.clone().normalize();
  const z1 = new THREE.Vector3().crossVectors(x1, b1).normalize();
  const y1 = new THREE.Vector3().crossVectors(z1, x1);
  _m.makeBasis(x0, y0, z0);
  _m2.makeBasis(x1, y1, z1);
  _m2.multiply(_m.transpose());
  return out.setFromRotationMatrix(_m2);
}
const smooth = (t) => t * t * (3 - 2 * t);
const _tailQ = new THREE.Quaternion();
const _ptE = new THREE.Euler();

function useRiderRig(materialsOpts, url = RIDER_URL) {
  const gltf = useGLTF(url);
  return useMemo(() => {
    const root = cloneSkinned(gltf.scene);
    const bones = indexBones(root);
    const rig = {
      root,
      hips: pickOne(bones, CORE.hips),
      spine: pickChain(bones, CORE.spine),
      neck: pickChain(bones, CORE.neck),
      head: pickOne(bones, CORE.head),
      side: {},
    };
    for (const S of ['L', 'R']) {
      const n = sideNames(S);
      rig.side[S] = {
        upperArm: pickOne(bones, n.upperArm),
        foreArm: pickOne(bones, n.foreArm),
        hand: pickOne(bones, n.hand),
        thigh: pickOne(bones, n.thigh),
        shin: pickOne(bones, n.shin),
        foot: pickOne(bones, n.foot),
        ball: pickGroups(bones, n.ball.map((x) => [x]))[0] || [],
        index: pickOne(bones, n.index),
        middle: pickOne(bones, n.middle),
        pinky: pickOne(bones, n.pinky),
        fingers: pickGroups(bones, n.fingers),
        thumb: pickChain(bones, [n.thumb[0], n.thumb[1]]),
      };
    }

    // Face -Z like the bikes: rotate the whole model if its toes point +Z.
    root.updateMatrixWorld(true);
    const ankle = rig.side.L.foot.getWorldPosition(new THREE.Vector3());
    const toe = (rig.side.L.ball[0] || rig.side.L.foot).getWorldPosition(new THREE.Vector3());
    if (toe.z > ankle.z + 0.01) root.rotation.y = Math.PI;
    root.updateMatrixWorld(true);

    // rest pose
    const tracked = [];
    root.traverse((o) => o.isBone && tracked.push(o));
    rig.rest = tracked.map((b) => [b, b.quaternion.clone(), b.position.clone()]);

    // measurements in model space (root has no parent yet → world == model)
    const W = (b) => b.getWorldPosition(new THREE.Vector3());
    const L = rig.side.L;
    const R = rig.side.R;
    const hipMid = W(L.thigh).add(W(R.thigh)).multiplyScalar(0.5);
    const shoulderMid = W(L.upperArm).add(W(R.upperArm)).multiplyScalar(0.5);
    const avg = (list) => list.reduce((s, b) => s.add(W(b)), new THREE.Vector3()).multiplyScalar(1 / list.length);
    rig.m = {
      leg: W(L.thigh).distanceTo(W(L.shin)) + W(L.shin).distanceTo(W(L.foot)),
      arm: W(L.upperArm).distanceTo(W(L.foreArm)) + W(L.foreArm).distanceTo(W(L.hand)),
      hand: L.middle ? W(L.hand).distanceTo(W(L.middle)) : 0.09,
      shoulderHalf: W(L.upperArm).distanceTo(W(R.upperArm)) / 2,
      hipHalf: W(L.thigh).distanceTo(W(R.thigh)) / 2,
      hipMid,
      shoulderMid,
    };
    for (const S of ['L', 'R']) {
      const s = rig.side[S];
      const ballPt = s.ball.length ? avg(s.ball) : W(s.foot).add(new THREE.Vector3(0, -0.06, -0.13));
      s.ballOffset = ballPt.sub(W(s.foot));
      s.footRestQ = s.foot.getWorldQuaternion(new THREE.Quaternion());
      s.handRestQ = s.hand.getWorldQuaternion(new THREE.Quaternion());
      s.handFwd0 = (s.middle ? W(s.middle) : W(s.hand).add(new THREE.Vector3(S === 'L' ? -0.1 : 0.1, 0, 0))).sub(W(s.hand)).normalize();
      s.handSide0 = s.index && s.pinky ? W(s.pinky).sub(W(s.index)).normalize() : new THREE.Vector3(0, 0, 1);
    }
    rig.headRestQ = rig.head.getWorldQuaternion(new THREE.Quaternion());

    // materials + accessories (only for our MakeHuman-built rider)
    const fitNode = root.getObjectByName('Rider') || root;
    const fit = fitNode.userData?.headFit;
    if (fit) {
      const mats = createRiderMaterials({
        armX: rig.m.shoulderHalf * 1.15,
        neckY: shoulderMid.y + 0.02,
        sideX: rig.m.shoulderHalf * 0.62,
        hipY: hipMid.y,
        shoulderY: shoulderMid.y,
        spineZ: W(rig.spine[2] || rig.hips).z,
      }, materialsOpts);
      rig.bodyUniforms = mats.body.userData.uniforms;
      rig.hideInFP = [];
      root.traverse((o) => {
        if (o.isMesh && mats[o.material?.name]) {
          const name = o.material.name;
          o.material = mats[name];
        }
      });
      const headInv = new THREE.Matrix4().copy(rig.head.matrixWorld).invert();
      const helmet = createHelmet(fit, materialsOpts?.helmetColor);
      helmet.applyMatrix4(headInv);
      rig.head.add(helmet);
      rig.hideInFP.push(helmet);
      if (materialsOpts?.ponytail) {
        const tail = createPonytail(fit, materialsOpts.hairColor);
        tail.applyMatrix4(headInv);
        rig.head.add(tail);
        rig.hideInFP.push(tail);
        rig.ponytail = tail;
        rig.ponytailQ = tail.quaternion.clone();
      }
      for (const eyeName of ['eye.L', 'eye.R']) {
        const eb = bones.get(eyeName);
        if (!eb) continue;
        const eye = createEye();
        eye.position.copy(W(eb)).applyMatrix4(headInv);
        rig.head.add(eye);
        rig.hideInFP.push(eye);
      }
    }
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    return rig;
  }, [gltf, materialsOpts]);
}

/**
 * animRef.current: { crank, stand (0..1), lean (0..1), steer }
 * frameRef: bike frame group (pedals & grips live here; it may rock under the rider)
 */
export default function RealRider({ bike, animRef, frameRef, fpRef, eyeRef, riderId, fallbackBody = false }) {
  const storeRider = useStore((st) => st.riderId);
  const rider = getRider(riderId || storeRider);
  const opts = useMemo(
    () => ({
      skinColor: rider.skin,
      hairColor: rider.hair,
      beard: rider.beard,
      beardColor: rider.beardColor,
      kitBase: rider.kitBase,
      kitColor: rider.kitAccent,
      helmetColor: rider.helmet,
      shoeColor: rider.shoes,
      ponytail: rider.ponytail,
    }),
    [rider]
  );
  const rig = useRiderRig(opts, fallbackBody ? RIDER_URL : RIDER_MODELS[rider.body] || RIDER_URL);
  const holder = useRef();
  const st = getStyle(bike.placeholder?.style);
  const smoothed = useRef({ hip: null });

  // rider scale so that the legs fit the bike's saddle height
  const fit = useMemo(() => {
    const seatHip = new THREE.Vector3(0, st.saddle.y + 0.085, st.saddle.z + 0.02);
    const lowAnkle = new THREE.Vector3(0, st.BB.y - CRANK + 0.035 + 0.075, st.BB.z + 0.13);
    const reach = seatHip.distanceTo(lowAnkle);
    const scale = THREE.MathUtils.clamp(reach / (0.955 * rig.m.leg), 0.82, 1.18);
    return { seatHip, scale };
  }, [st, rig]);

  useEffect(() => {
    if (holder.current) holder.current.scale.setScalar(fit.scale);
  }, [fit]);

  const flat = !st.swept;
  const tmp = useMemo(
    () => ({
      hipT: new THREE.Vector3(),
      shT: new THREE.Vector3(),
      gripC: new THREE.Vector3(),
      pole: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      qq: new THREE.Quaternion(),
      contentQ: new THREE.Quaternion(),
      frameQ: new THREE.Quaternion(),
      ankle: {},
    }),
    []
  );

  useFrame((state) => {
    const h = holder.current;
    const frame = frameRef?.current;
    if (!h || !frame || !h.parent) return;
    const a = animRef.current;
    const content = h.parent;
    const s = fit.scale;
    const fpOn = !!fpRef?.current;
    // first person: a lighter "out of the saddle" (hips up a little, torso stays back) so the arms
    // and knees stay framed — the standing effort shows through the rocking frame and camera instead
    const stand = smooth(THREE.MathUtils.clamp(a.stand || 0, 0, 1)) * (fpOn ? 0.35 : 1);
    const lean = THREE.MathUtils.clamp(a.lean || 0, 0, 1);
    const crank = a.crank;
    const pedal = a.pedal ?? 1;
    const effort = THREE.MathUtils.clamp(a.effort || 0, 0, 1);
    const jolt = a.jolt || 0; // bumps / landings: elbows and shoulders absorb the hit
    const accel = a.accel || 0; // powering up: body drops forward, arms pull
    const brake = a.brake || 0; // braking: weight shifts back, fingers reach for the levers
    const t = performance.now() / 1000;
    // seated pedalling: the torso rocks gently with each stroke, more with effort
    const rock = Math.sin(crank) * 0.01 * pedal * (0.4 + effort) * (1 - stand);
    const bob = Math.sin(crank * 2) * 0.006 * pedal * (0.4 + effort);
    const buzz = Math.min(1, Math.max(0, ((a.speed || 0) - 18) / 15)) * 0.0035;
    // first person: sit a bit more upright (eyes back over the saddle) so the rider can see
    // their full forearms, hands and knees, as when looking down while riding
    const upright = fpOn && flat ? ((typeof window !== 'undefined' && window.__fpCfg?.upright) ?? FP_UPRIGHT) : 0;

    // 0. reset pose
    for (const [b, q, p] of rig.rest) {
      b.quaternion.copy(q);
      b.position.copy(p);
    }
    h.position.set(0, 0, 0);
    h.updateMatrixWorld(true);
    content.getWorldQuaternion(tmp.contentQ);
    frame.getWorldQuaternion(tmp.frameQ);
    frame.updateMatrixWorld(true);
    const toWorldFrame = (v) => frame.localToWorld(v);
    const toWorldContent = (v) => content.localToWorld(v);

    // 1. feet on pedals (frame space) with ankling
    const ankles = {};
    const footQ = {};
    for (const S of ['L', 'R']) {
      const sd = S === 'L' ? -1 : 1;
      const ang = S === 'L' ? crank + Math.PI : crank;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const pedal = new THREE.Vector3(sd * PEDAL_X, st.BB.y - CRANK * c + 0.03, st.BB.z + CRANK * sn);
      // toes dip through the bottom of the stroke, heel drops at the top; more toe-down when standing
      const pitch = 0.16 + 0.16 * Math.sin(ang + 0.9) + 0.22 * stand;
      tmp.q.setFromAxisAngle(X, -pitch);
      const ball = rig.side[S].ballOffset.clone().multiplyScalar(s).applyQuaternion(tmp.q);
      ankles[S] = pedal.sub(ball); // frame space
      footQ[S] = tmp.q.clone();
    }

    // 2. hip target (content space): seated on the saddle ↔ standing over the cranks
    const seat = fit.seatHip;
    const L = rig.m.leg * s;
    let standY = Infinity;
    const sway = Math.sin(crank) * 0.045 * stand;
    const standZ = st.BB.z - 0.02;
    for (const S of ['L', 'R']) {
      const an = ankles[S];
      const dx = an.x - (S === 'L' ? -1 : 1) * rig.m.hipHalf * s - sway;
      const dz = an.z - standZ;
      standY = Math.min(standY, an.y + Math.sqrt(Math.max(0, (0.975 * L) ** 2 - dx * dx - dz * dz)));
    }
    standY = Math.max(standY, seat.y + 0.07);
    tmp.hipT.set(sway + rock * 0.4, THREE.MathUtils.lerp(seat.y, standY, stand), THREE.MathUtils.lerp(seat.z, standZ, stand) + 0.02 * brake);

    // 3. pelvis tilt + place the rig so the hip joints sit on the target
    const tilt = (flat ? 0.32 : 0.12) - upright * 1.5 + 0.12 * lean + 0.35 * stand + 0.06 * accel;
    tmp.q.setFromAxisAngle(X, -tilt);
    tmp.qq.setFromAxisAngle(Z, -sway * 2.2);
    rig.hips.quaternion.premultiply(tmp.q).premultiply(tmp.qq);
    h.updateMatrixWorld(true);
    const hipNow = rig.side.L.thigh.getWorldPosition(new THREE.Vector3()).add(rig.side.R.thigh.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    const hipWanted = toWorldContent(tmp.hipT.clone());
    h.position.add(content.worldToLocal(hipWanted).sub(content.worldToLocal(hipNow)));
    h.updateMatrixWorld(true);

    // 4. torso: put the shoulders where the arms reach the grips with a natural elbow bend
    const gripL = new THREE.Vector3(-st.grip.x, st.grip.y, st.grip.z);
    const gripR = new THREE.Vector3(st.grip.x, st.grip.y, st.grip.z);
    tmp.gripC.copy(gripL).add(gripR).multiplyScalar(0.5);
    const spineBase = (rig.spine[0] || rig.hips).getWorldPosition(new THREE.Vector3());
    const P = content.worldToLocal(spineBase.clone());
    const shNow = rig.side.L.upperArm.getWorldPosition(new THREE.Vector3()).add(rig.side.R.upperArm.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    const T = spineBase.distanceTo(shNow) / content.getWorldScale(_v).x;
    const reach = rig.m.arm * s * (0.9 + upright - 0.1 * lean - 0.06 * stand - 0.05 * accel - 0.07 * jolt + 0.03 * brake);
    const halfW = rig.m.shoulderHalf * s;
    const Acen = Math.sqrt(Math.max(0.01, reach * reach - Math.max(0, Math.abs(st.grip.x) - halfW) ** 2));
    const Gy = tmp.gripC.y + 0.02;
    const Gz = tmp.gripC.z;
    const dy = Gy - P.y;
    const dz = Gz - P.z;
    const d = Math.hypot(dy, dz);
    let Sy;
    let Sz;
    if (d >= T + Acen) {
      Sy = P.y + (dy / d) * T;
      Sz = P.z + (dz / d) * T;
    } else if (d <= Math.abs(T - Acen)) {
      Sy = P.y + T;
      Sz = P.z;
    } else {
      const aa = (T * T - Acen * Acen + d * d) / (2 * d);
      const hh = Math.sqrt(Math.max(0, T * T - aa * aa));
      const by = P.y + (dy * aa) / d;
      const bz = P.z + (dz * aa) / d;
      // perpendicular with the larger height = the upper solution
      const c1y = by + (dz / d) * hh;
      const c1z = bz - (dy / d) * hh;
      const c2y = by - (dz / d) * hh;
      const c2z = bz + (dy / d) * hh;
      if (c1y > c2y) {
        Sy = c1y;
        Sz = c1z;
      } else {
        Sy = c2y;
        Sz = c2z;
      }
    }
    tmp.shT.set(sway * 0.4 + rock + Math.sin(t * 61) * buzz, Sy + bob - 0.035 * jolt * s + Math.sin(t * 47) * buzz, Sz);
    const shWanted = toWorldContent(tmp.shT.clone());
    const chain = rig.spine.length ? rig.spine : [rig.hips];
    for (let it = 0; it < 2; it++) {
      const base = chain[0].getWorldPosition(new THREE.Vector3());
      const cur = rig.side.L.upperArm.getWorldPosition(new THREE.Vector3()).add(rig.side.R.upperArm.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
      _q.setFromUnitVectors(cur.sub(base).normalize(), shWanted.clone().sub(base).normalize());
      const part = new THREE.Quaternion().slerp(_q, 1 / chain.length);
      for (const b of chain) worldDelta(b, part);
    }

    // 5. head: eyes on the road, neck shares the correction
    const look = new THREE.Quaternion().setFromAxisAngle(X, -0.08 - 0.08 * stand).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -(a.steer || 0) * 0.03));
    const headWanted = tmp.contentQ.clone().multiply(look).multiply(rig.headRestQ);
    if (rig.neck.length) {
      const now = rig.head.getWorldQuaternion(new THREE.Quaternion());
      const delta = headWanted.clone().multiply(now.invert());
      worldDelta(rig.neck[0], new THREE.Quaternion().slerp(delta, 0.5));
    }
    setWorldQuat(rig.head, headWanted);

    // 6. arms + hands + fingers (grips turn with the handlebar)
    const steerQ = new THREE.Quaternion().setFromAxisAngle(st.HTtop.clone().sub(st.HTbot).normalize(), a.steerAngle || 0);
    const steerPt = (v) => v.sub(st.HTtop).applyQuaternion(steerQ).add(st.HTtop);
    for (const S of ['L', 'R']) {
      const side = rig.side[S];
      const sd = S === 'L' ? -1 : 1;
      const grip = steerPt((S === 'L' ? gripL : gripR).clone());
      const out = new THREE.Vector3(sd, 0, 0);
      let fwd;
      let across;
      if (flat) {
        fwd = new THREE.Vector3(sd * 0.22, -0.32, -0.92);
        across = out.clone();
      } else {
        fwd = new THREE.Vector3(sd * 0.8, -0.35, -0.2);
        across = new THREE.Vector3(0, 0, 1);
      }
      fwd.normalize().applyQuaternion(steerQ);
      across.applyQuaternion(steerQ);
      // rotation in frame space, then to world
      const Rq = basisRotation(side.handFwd0, side.handSide0, fwd, across, new THREE.Quaternion());
      const palmDown = new THREE.Vector3(0, -1, 0).applyQuaternion(Rq);
      const wristT = grip.clone().addScaledVector(fwd, -rig.m.hand * s * 0.78).addScaledVector(palmDown, -0.028 * s);
      const wristW = toWorldFrame(wristT);
      tmp.pole.set(sd * (fpOn ? 0.22 : 0.42), -0.55, 0.6).applyQuaternion(tmp.frameQ);
      twoBone(side.upperArm, side.foreArm, side.hand, wristW, tmp.pole);
      setWorldQuat(side.hand, tmp.frameQ.clone().multiply(Rq).multiply(side.handRestQ));
      // wrap the fingers round the grip
      const axisW = across.clone().cross(fwd).cross(fwd).normalize(); // ≈ hinge axis
      const hinge = new THREE.Vector3().crossVectors(fwd, palmDown).normalize().applyQuaternion(tmp.frameQ);
      const fwdW = fwd.clone().applyQuaternion(tmp.frameQ);
      const palmW = palmDown.clone().applyQuaternion(tmp.frameQ);
      const test = fwdW.clone().applyAxisAngle(hinge, 0.3);
      const sign = test.dot(palmW) > fwdW.dot(palmW) ? 1 : -1;
      void axisW;
      const curl = [0.9, 1.15, 0.75];
      side.fingers.forEach((finger, fi) => {
        // index + middle fingers lift off the grip onto the brake lever when braking
        const ease = fi < 2 ? 1 - 0.7 * brake : 1;
        finger.forEach((b, k) => worldDelta(b, new THREE.Quaternion().setFromAxisAngle(hinge, sign * curl[k] * ease)));
      });
      side.thumb.forEach((b, k) => worldDelta(b, new THREE.Quaternion().setFromAxisAngle(fwdW, sign * sd * (k === 0 ? 0.35 : 0.45))));
    }

    // 7. legs: knees forward and slightly out, feet flat on the pedals
    for (const S of ['L', 'R']) {
      const side = rig.side[S];
      const sd = S === 'L' ? -1 : 1;
      const ankleW = toWorldFrame(ankles[S].clone());
      tmp.pole.set(sd * 0.12, 0.25, -1).applyQuaternion(tmp.contentQ);
      twoBone(side.thigh, side.shin, side.foot, ankleW, tmp.pole);
      setWorldQuat(side.foot, tmp.frameQ.clone().multiply(footQ[S]).multiply(side.footRestQ));
    }
    // 8. first-person: only forearms + hands render; expose the eye position for the camera
    const fp = !!fpRef?.current;
    if (rig.bodyUniforms) {
      rig.bodyUniforms.uFP.value = fp ? 1 : 0;
      const near = typeof window !== 'undefined' && window.__fpCfg?.near;
      rig.bodyUniforms.uFPNear.value = near ?? FP_NEAR;
    }
    if (rig.hideInFP) for (const o of rig.hideInFP) o.visible = !fp;
    // ponytail: streams back with speed, bounces with the pedal stroke and bumps, swings on turns
    if (rig.ponytail && !fp) {
      const sp = Math.min(1, (a.speed || 0) / 30);
      const lift = 0.15 + 0.85 * sp + Math.sin(t * 9.5) * 0.06 * sp + Math.sin(crank * 2) * 0.05 * pedal + jolt * 0.3;
      _tailQ.setFromEuler(_ptE.set(-lift, 0, Math.sin(t * 3.1) * 0.08 + (a.steer || 0) * 0.25));
      rig.ponytail.quaternion.copy(rig.ponytailQ).multiply(_tailQ);
    }
    if (eyeRef) {
      const e = eyeRef.current;
      rig.head.getWorldPosition(e.pos);
      rig.head.getWorldQuaternion(e.quat);
      // shoulder midpoint + posture for the first-person rig (the lens is placed relative to the shoulders)
      if (!e.shoulder) e.shoulder = new THREE.Vector3();
      rig.side.L.upperArm.getWorldPosition(e.shoulder);
      e.shoulder.add(rig.side.R.upperArm.getWorldPosition(tmp.sh || (tmp.sh = new THREE.Vector3()))).multiplyScalar(0.5);
      e.stand = a.stand || 0;
      e.valid = true;
    }
    void smoothed;
  });

  return (
    <group ref={holder}>
      <primitive object={rig.root} />
    </group>
  );
}

useGLTF.preload?.(RIDER_URL);
useGLTF.preload?.(RIDER_MODELS.female);
