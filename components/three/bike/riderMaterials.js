// Materials for the realistic rider: skin, TI CYCLES team kit (black jersey with red
// brush-stroke panels + logo, black bibs, fingerless gloves, black socks, white shoes).
import * as THREE from 'three';

let logoTex = null;
function logoTexture() {
  if (logoTex) return logoTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 italic 92px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TI CYCLES', 256, 68);
  logoTex = new THREE.CanvasTexture(c);
  logoTex.colorSpace = THREE.SRGBColorSpace;
  logoTex.anisotropy = 4;
  return logoTex;
}

const NOISE = /* glsl */ `
  float h3(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ return vn(p)*0.55 + vn(p*2.1)*0.3 + vn(p*4.3)*0.15; }
`;

function withRestPosition(shader) {
  shader.vertexShader = 'varying vec3 vRest;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position;');
}

/**
 * One body material: skin + team kit chosen per pixel from smooth signed-distance fields baked
 * into the mesh (_KIT0 = jersey, shorts, gloves, socks; _KIT1 = hair, beard), so garment edges
 * are clean instead of following the polygons.
 * body: measurements in model space (metres) from the skeleton.
 */
export function createRiderMaterials(body, opts) {
  const uniforms = {
    uRed: { value: new THREE.Color(opts?.kitColor || '#e2231a') },
    uSkin: { value: new THREE.Color(opts?.skinColor || '#9a6649') },
    uHair: { value: new THREE.Color(opts?.hairColor || '#0d0a08') },
    uBeard: { value: new THREE.Color(opts?.beardColor || '#1a110c') },
    uBeardAmt: { value: opts?.beard ?? 1 },
    uBase: { value: new THREE.Color(opts?.kitBase || '#08080a') },
    uLogo: { value: logoTexture() },
    uSideX: { value: body.sideX },
    uHipY: { value: body.hipY },
    uShoulderY: { value: body.shoulderY },
    uFrontZ: { value: body.spineZ - 0.035 },
    uBackZ: { value: body.spineZ + 0.035 },
    uFP: { value: 0 },
    uFPNear: { value: 0.42 },
    uNeckY: { value: body.neckY || 1.4 },
    uArmX: { value: body.armX || 0.3 },
    uArmCut: { value: 0.74 },
  };
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.5,
    sheen: 0.3,
    sheenColor: new THREE.Color('#b88f80'),
    sheenRoughness: 0.5,
    side: THREE.DoubleSide, // cut-away garments in first person show a dark inside, like a sleeve
    shadowSide: THREE.BackSide,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      'attribute vec4 _kit0; attribute vec3 _kit1; varying vec4 vKit0; varying vec3 vKit1; varying vec3 vRest; varying vec3 vRestN;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position; vRestN = normal; vKit0 = _kit0; vKit1 = _kit1;');
    shader.fragmentShader =
      `varying vec4 vKit0; varying vec3 vKit1; varying vec3 vRest; varying vec3 vRestN;
       uniform vec3 uRed, uSkin, uHair, uBeard, uBase; uniform float uBeardAmt; uniform sampler2D uLogo; uniform float uFP, uArmX, uFPNear, uNeckY, uArmCut;
       uniform float uSideX, uHipY, uShoulderY, uFrontZ, uBackZ;
       ${NOISE}
       float edge(float d){ float w = fwidth(d) * 0.8 + 0.0004; return smoothstep(-w, w, d); }
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
          if (vKit1.z > 0.0) discard; // bare foot hidden inside the shoe
          vec3 rp = vRest;
          float mJ = edge(vKit0.x), mS = edge(vKit0.y), mG = edge(vKit0.z), mK = edge(vKit0.w);
          float mH = edge(vKit1.x), mB = edge(vKit1.y);
          // first person: the head and neck are never drawn; anything closer to the lens than
          // uFPNear (upper back, shoulders) is cut away so the view over the bars stays clear
          if (uFP > 0.5) {
            if (vRest.y > uNeckY && abs(vRest.x) < uArmX) discard;
            // the arms are never cut: they run out of the frame edges like in a real POV. The torso
            // and hips right under the lens are cut away (dark inside, double-sided material)
            float ax0 = abs(vRest.x);
            bool isArm = ax0 > uArmX * uArmCut && (vRest.y > uHipY + 0.05 || ax0 > 0.3);
            if (!isArm && length(vViewPosition) < uFPNear) discard;
          }
          // skin with subtle pores/tone variation
          vec3 col = uSkin * (0.92 + 0.14 * fbm(rp * 260.0));
          float kitRough = 0.5;
          // stubble beard and short dark hair
          float stub = fbm(rp * 900.0);
          col = mix(col, mix(uSkin * 0.45, uBeard, 0.55 + 0.45 * stub), mB * 0.92 * uBeardAmt);
          col = mix(col, uHair * (0.7 + 0.6 * fbm(rp * vec3(400.0, 90.0, 400.0))), mH);
          kitRough = mix(kitRough, 0.88, max(mH, mB * uBeardAmt));
          // jersey: black with red brush-stroke panels, logo front & back, black collar/cuffs
          float ax = abs(rp.x);
          float streak = fbm(vec3(rp.x * 5.0, (rp.y + rp.x * 0.9) * 48.0, rp.z * 5.0));
          float grain = fbm(rp * 140.0);
          float sidePanel = smoothstep(0.0, 0.022, ax - uSideX + (streak - 0.5) * 0.075);
          float sweep = smoothstep(0.0, 0.03, (uHipY + 0.2 - rp.y) - rp.x * 0.85 + (streak - 0.5) * 0.09) * step(rp.z, uFrontZ + 0.03);
          float shoulder = smoothstep(0.0, 0.035, rp.y - (uShoulderY - 0.02) + (streak - 0.5) * 0.07) * smoothstep(0.12, 0.17, ax);
          float redAmt = clamp(max(max(sidePanel, sweep * 0.95), shoulder * 0.9), 0.0, 1.0) * (0.72 + 0.28 * streak);
          vec3 kit = mix(uBase, uRed, redAmt);
          vec2 uvF = vec2((-rp.x + 0.085) / 0.17, (rp.y - (uShoulderY - 0.2)) / 0.0425);
          vec2 uvB = vec2((rp.x + 0.11) / 0.22, (rp.y - (uShoulderY - 0.15)) / 0.055);
          float lf = (rp.z < uFrontZ && uvF.x > 0.0 && uvF.x < 1.0 && uvF.y > 0.0 && uvF.y < 1.0) ? texture2D(uLogo, uvF).a : 0.0;
          float lb = (rp.z > uBackZ && uvB.x > 0.0 && uvB.x < 1.0 && uvB.y > 0.0 && uvB.y < 1.0) ? texture2D(uLogo, uvB).a : 0.0;
          kit = mix(kit, vec3(0.93), max(lf, lb));
          kit = mix(vec3(0.025), kit, smoothstep(0.012, 0.02, vKit0.x));
          kit *= 0.92 + 0.16 * grain;
          col = mix(col, kit, mJ);
          kitRough = mix(kitRough, 0.62, mJ);
          // bib shorts with a gripper band
          vec3 sh = mix(vec3(0.075, 0.075, 0.085), vec3(0.022, 0.022, 0.026), smoothstep(0.012, 0.022, vKit0.y));
          col = mix(col, sh, mS);
          kitRough = mix(kitRough, 0.42, mS);
          // black knit gloves with red back panels and cuffs
          float knit = 0.75 + 0.5 * abs(sin(rp.x * 900.0) * sin(rp.z * 900.0 + rp.y * 600.0));
          vec3 glove = vec3(0.035, 0.035, 0.04) * knit;
          float back = smoothstep(0.55, 0.8, vRestN.y) * step(0.55, 0.5 + 0.5 * sin(rp.x * 140.0));
          float cuff = 1.0 - smoothstep(0.0, 0.025, vKit0.z);
          glove = mix(glove, uRed * (0.85 + 0.15 * knit), max(back, cuff));
          col = mix(col, glove, mG);
          kitRough = mix(kitRough, 0.8, mG);
          // socks
          col = mix(col, vec3(0.03, 0.03, 0.034), mK);
          kitRough = mix(kitRough, 0.85, mK);
          if (!gl_FrontFacing) { col = mix(vec3(0.02), col, 0.15); kitRough = 0.95; }
          diffuseColor.rgb = col;`
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = kitRough;');
  };
  mat.customProgramCacheKey = () => 'ti-rider-body-2';

  mat.userData.uniforms = uniforms;
  return {
    body: mat,
    shoes: new THREE.MeshPhysicalMaterial({ color: opts?.shoeColor || '#f2f3f5', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    soles: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.6 }),
  };
}

/** Vented road helmet sized from the head (built in head-bone space). */
export function createHelmet(fit, color = '#111214') {
  const group = new THREE.Group();
  const [cx, cy, cz] = fit.center;
  const [rx, ry, rz] = fit.radii;

  // vent pattern as alpha cut-outs
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#000';
  const vents = 9;
  for (let i = 0; i < vents; i++) {
    const u = (i + 0.5) / vents;
    for (const half of [0, 0.5]) {
      const x = (u * 0.5 + half) * 512;
      ctx.beginPath();
      ctx.ellipse(x, 92, 11, 50 - Math.abs(i - 4) * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const alpha = new THREE.CanvasTexture(c);

  const shellGeo = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, 1.78);
  // aero tail: stretch the back and pull its lower edge down a touch
  const p = shellGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const y = p.getY(i);
    if (z > 0) {
      p.setZ(i, z * (1 + 0.22 * z));
      p.setY(i, y - 0.08 * z * z);
    }
    // flatten the front a little so the brim sits on the forehead
    if (z < -0.6) p.setY(i, y + 0.05 * (-z - 0.6));
  }
  shellGeo.computeVertexNormals();

  const outer = new THREE.Mesh(
    shellGeo,
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.18, alphaMap: alpha, alphaTest: 0.5, side: THREE.DoubleSide })
  );
  const inner = new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: 0.95, side: THREE.DoubleSide }));
  inner.scale.setScalar(0.94);
  const shell = new THREE.Group();
  shell.add(outer, inner);
  shell.scale.set(rx + 0.026, ry + 0.05, rz + 0.04);
  shell.position.set(cx, cy - 0.012, cz + 0.012);
  shell.rotation.x = 0.12;
  outer.castShadow = true;
  group.add(shell);

  // chin straps
  const strapMat = new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.8 });
  const chin = new THREE.Vector3(0, fit.eyes[1] - 0.125, fit.eyes[2] + 0.03);
  for (const s of [-1, 1]) {
    for (const zOff of [-0.02, 0.035]) {
      const a = new THREE.Vector3(s * (rx + 0.008), fit.eyes[1] - 0.01, cz + zOff);
      const dir = chin.clone().sub(a);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 6), strapMat);
      m.scale.y = dir.length();
      m.position.copy(a).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      group.add(m);
    }
  }
  return group;
}

/** Simple eyeballs (white, brown iris, pupil) looking forward (-Z). */
export function createEye() {
  const g = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.0118, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#e9e4dc', roughness: 0.15, clearcoat: 1 }));
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0056, 24), new THREE.MeshStandardMaterial({ color: '#3a2416', roughness: 0.3 }));
  iris.position.z = -0.0116;
  iris.rotation.y = Math.PI;
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0025, 16), new THREE.MeshBasicMaterial({ color: '#050505' }));
  pupil.position.z = -0.0118;
  pupil.rotation.y = Math.PI;
  g.add(white, iris, pupil);
  return g;
}

/**
 * A tapered ponytail that hangs from the back of the helmet (riders with `ponytail: true`).
 * Built in model space from the head fit; its pivot is at the hair tie so it can swing.
 */
export function createPonytail(fit, color = '#0b0807') {
  const [cx, cy, cz] = fit.center;
  const [, ry, rz] = fit.radii;
  const root = new THREE.Vector3(cx, cy - ry * 0.55, cz + rz * 0.9);
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.035, 0.045),
    new THREE.Vector3(0, -0.11, 0.07),
    new THREE.Vector3(0, -0.19, 0.06),
    new THREE.Vector3(0, -0.24, 0.045),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubular = 24;
  const radial = 10;
  const geo = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const ring = Math.floor(i / (radial + 1));
    const t = ring / tubular;
    curve.getPointAt(t, c);
    // full near the tie, swelling a little, then tapering to a point
    const r = 0.03 * (0.75 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.6) * 0.5)) * (1 - Math.pow(t, 2.2) * 0.92);
    v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(r).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  // strand texture
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#d0d0d0';
  ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 64;
    ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${0.08 + Math.random() * 0.15})`;
    ctx.lineWidth = 0.6 + Math.random();
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 6, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  const mat = new THREE.MeshStandardMaterial({ color, map: tex, roughness: 0.75 });
  mat.color.multiplyScalar(1.6);
  const group = new THREE.Group();
  group.position.copy(root);
  const tail = new THREE.Mesh(geo, mat);
  tail.castShadow = true;
  group.add(tail);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 20), new THREE.MeshStandardMaterial({ color: '#202124', roughness: 0.6 }));
  tie.position.set(0, -0.012, 0.016);
  tie.rotation.x = Math.PI / 2 - 0.9;
  group.add(tie);
  return group;
}
