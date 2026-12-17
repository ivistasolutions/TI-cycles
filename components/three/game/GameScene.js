'use client';
// The playable run: game loop, spawning, collisions, camera and player.
// Two modes share this scene:
//   • endless – the original infinite ride through City / Nature / Adventure
//   • levels  – career levels on a finite course with hills, curves, checkpoints,
//               a time limit and a finish line (see lib/levels.js, lib/course.js)
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Sky, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import Track from './Track';
import CourseTrack from './CourseTrack';
import Scenery from './Scenery';
import LevelScenery from './LevelScenery';
import Checkpoints from './Checkpoints';
import Obstacles, { DEFS, OBSTACLE_POOL } from './Obstacles';
import Tokens, { TOKEN_POOL } from './Tokens';
import Particles from './Particles';
import Bicycle from '../bike/Bicycle';
import { getStyle } from '../bike/geometry';
import { game, input, resetGame, LANES, PLAYER_LIMIT } from '@/lib/gameState';
import { useStore } from '@/lib/store';
import { sfx, ride, ambience } from '@/lib/audio';
import { getBike, bikeTitle } from '@/lib/bikes';
import { getEnvironment } from '@/lib/environments';
import { getLevel, starsFor } from '@/lib/levels';
import { buildCourse, FLAT_COURSE } from '@/lib/course';

const GRAVITY = 26;
const SPAWN_Z = -175;
const DESPAWN_Z = 14;
const PLAYER_HW = 0.3;
const PLAYER_HD = 0.85;
const TOKEN_VALUE = 25;
// first-person camera rig, relative to the rider's head (metres / radians / degrees)
// solved from the posed skeleton: bars ≈62% down the screen, full forearms + gloves in frame,
// knees rise into the bottom edge on each pedal stroke, horizon ≈15% from the top
// lens position relative to the rider's (seated) shoulder midpoint, in bike space: just above and
// behind the shoulders, at shoulder height and a few cm ahead of them, so the shoulders stay behind the lens and the full forearms run in from the lower corners to the gloves (like a helmet-cam POV)
const FP_CAM = { dy: 0.0, dz: -0.03, pitch: 0.6, hfov: 112 };

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const shuffle = (a) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function createWorld(course) {
  return {
    dz: 0,
    spawnZ: -70,
    lastRowRamp: false,
    course,
    obstacles: Array.from({ length: OBSTACLE_POOL }, () => ({ active: false, type: 'barrier', x: 0, z: 0, knock: 0, knockY: 0, knockRx: 0, knockRz: 0, hit: false })),
    tokens: Array.from({ length: TOKEN_POOL }, () => ({ active: false, x: 0, y: 1, z: 0 })),
    emit: () => {},
  };
}

function toast(text, kind = 'info') {
  game.toast = { text, kind, t: performance.now() };
}

export default function GameScene() {
  const bikeId = useStore((s) => s.bikeId);
  const envId = useStore((s) => s.envId);
  const mode = useStore((s) => s.mode);
  const levelId = useStore((s) => s.levelId);
  const bike = getBike(bikeId);
  const level = mode === 'levels' ? getLevel(levelId) : null;

  // a level looks like an environment to the shared components
  const env = useMemo(() => {
    if (!level) return getEnvironment(envId);
    return { id: level.id, name: level.name, ...level.visuals, obstacles: [...level.obstacles.types, ...(level.obstacles.ramp ? [level.obstacles.ramp] : [])] };
  }, [level, envId]);
  const course = useMemo(() => (level ? buildCourse(level.course) : FLAT_COURSE), [level]);
  const gates = useMemo(() => (level ? [...level.checkpoints.map((d) => ({ d })), { d: level.length, finish: true }] : []), [level]);
  const passedRef = useRef(gates.map(() => false));

  const world = useMemo(() => createWorld(course), [course]);
  const player = useRef();
  const speedRef = useRef(0);
  const camLook = useMemo(() => new THREE.Vector3(0, 1, -6), []);
  const camPos = useMemo(() => new THREE.Vector3(), []);
  const sunRef = useRef();
  const { camera, scene } = useThree();
  const overTimer = useRef(0);
  const dustTimer = useRef(0);
  const lastBeep = useRef(4);
  const lastWarn = useRef(99);
  const prevSupport = useRef(0);
  const maxSpeed = useRef(0);
  const poseRef = useRef({ stand: 0, lean: 0, steer: 0, steerAngle: 0, pedal: 0, jolt: 0, accel: 0, brake: 0 });
  const camSmooth = useRef(null);
  const boostRef = useRef({ on: false, fov: 0 });
  const fpRef = useRef(false);
  const eyeRef = useRef({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), valid: false });
  const vgPrev = useRef(0);
  const fpGeo = useMemo(() => {
    const st = getStyle(bike.placeholder?.style);
    return { gripY: st.grip.y, gripZ: st.grip.z, scale: bike.model ? 1 : st.scale || 1, swept: !!st.swept };
  }, [bike]);

  const tmp = useMemo(() => ({ o: { x: 0, y: 0, z: 0, yaw: 0 }, e: new THREE.Euler(0, 0, 0, 'YXZ'), q: new THREE.Quaternion(), v: new THREE.Vector3(), f: new THREE.Vector3(), u: new THREE.Vector3() }), []);
  const onStroke = useMemo(() => (e) => game.phase === 'running' && sfx.pedal(e.kind, e.speed), []);

  useEffect(() => {
    resetGame(bike.stats);
    game.toast = null;
    game.timeLeft = level ? level.timeLimit : 0;
    game.progress = 0;
    game.checkpoint = 0;
    game.trick = { active: false, yaw: 0, pitch: 0 };
    game.levelMode = !!level;
    passedRef.current = gates.map(() => false);
    course.setPlayer(0);
    camera.fov = 60;
    camera.near = 0.1;
    camera.far = 900;
    camera.position.set(3.2, 1.4, 3.2);
    camera.updateProjectionMatrix();
    if (sunRef.current) {
      scene.add(sunRef.current.target);
      sunRef.current.target.position.set(0, 0, -6);
    }
    return () => {
      ride.stop();
      ambience.stop();
      game.phase = 'idle';
      if (sunRef.current) scene.remove(sunRef.current.target);
    };
  }, [bike, camera, scene, level, gates, course]);

  // ── spawning ────────────────────────────────────────────────
  const freeObstacle = () => world.obstacles.find((o) => !o.active);
  const freeToken = () => world.tokens.find((t) => !t.active);

  const placeObstacle = (type, x, z) => {
    const o = freeObstacle();
    if (!o) return null;
    const d = DEFS[type];
    Object.assign(o, { active: true, type, x, z, hw: d.hw, hd: d.hd, h: d.h, move: d.move || 0, hit: false, knock: 0, knockY: 0, knockRx: 0, knockRz: 0 });
    return o;
  };
  const placeToken = (x, y, z) => {
    const t = freeToken();
    if (t) Object.assign(t, { active: true, x, y, z });
  };

  const weightedType = (types) => {
    const list = types.filter((t) => DEFS[t].weight > 0);
    const total = list.reduce((s, t) => s + DEFS[t].weight, 0);
    let r = Math.random() * total;
    for (const t of list) {
      r -= DEFS[t].weight;
      if (r <= 0) return t;
    }
    return list[0];
  };

  const rampType = level ? level.obstacles.ramp : env.obstacles.includes('ramp') ? 'ramp' : null;
  const rampChance = level ? level.obstacles.rampChance : 0.28;
  const difficulty = () => (level ? Math.min(1, game.distance / level.length) : Math.min(1, game.distance / 3500));

  const spawnRow = (z) => {
    const diff = difficulty();
    const types = env.obstacles.filter((t) => !DEFS[t].ramp);
    const lanes = shuffle([0, 1, 2]);

    // ramp / kicker rows: a jump with a high token arc behind it
    if (rampType && !world.lastRowRamp && Math.random() < rampChance) {
      const lane = lanes[0];
      placeObstacle(rampType, LANES[lane], z);
      const H = DEFS[rampType].height;
      const v0 = 8 + game.speed * 0.12 + (level?.tricks ? 2 : 0);
      const sp = Math.max(game.speed, 14);
      for (let k = 1; k <= 7; k++) {
        const t = k * 0.11;
        placeToken(LANES[lane], H + 0.9 + v0 * t - 0.5 * GRAVITY * t * t, z - DEFS[rampType].hd - sp * t);
      }
      if (Math.random() < 0.5) placeObstacle(weightedType(types), LANES[lanes[1]], z);
      world.lastRowRamp = true;
      return 1.7;
    }
    world.lastRowRamp = false;

    const count = Math.random() < 0.22 + diff * 0.5 ? 2 : 1;
    const blocked = lanes.slice(0, count);
    const free = lanes.slice(count);
    let jumpLane = -1;
    for (const lane of blocked) {
      const type = weightedType(types);
      const o = placeObstacle(type, LANES[lane], z);
      if (o && DEFS[type].jumpable && !DEFS[type].flat && jumpLane < 0) jumpLane = lane;
    }
    if (jumpLane >= 0 && Math.random() < 0.55) {
      for (let k = -2; k <= 2; k++) placeToken(LANES[jumpLane], 1.0 + 0.9 * (1 - (k / 2.5) ** 2), z + k * 1.6);
    } else if (Math.random() < 0.75) {
      const lane = pick(free);
      const n = 4 + ((Math.random() * 3) | 0);
      for (let k = 0; k < n; k++) placeToken(LANES[lane], 1.0, z + 6 + k * 2.4);
    }
    return 1;
  };

  const hitPlayer = (o, label) => {
    if (o) o.hit = true;
    if (game.invulnerable > 0) return;
    game.lives -= 1;
    game.invulnerable = 1.6;
    game.shake = 0.55;
    game.hitFlash = 1;
    game.speed *= 0.45;
    if (o && !DEFS[o.type].flat && !['car', 'rock', 'bus', 'hazard', 'crate'].includes(o.type)) {
      o.knock = 1;
      o.knockV = 6;
    }
    world.emit(game.x, game.y + 0.8, -0.4, 26, '#ffd27a', { speed: 6, up: 3, life: 0.6, size: 0.25, gravity: 12 });
    sfx.hit();
    toast(label || (game.lives > 0 ? 'OUCH! −1 LIFE' : 'CRASHED!'), 'bad');
  };

  const finishRun = (reason) => {
    game.phase = 'over';
    game.overReason = reason;
    overTimer.current = 0;
    ride.stop();
    sfx.finish();
    if (reason === 'time') toast("TIME'S UP!", 'bad');
  };

  // ── main loop (runs before everything else each frame) ─────
  useFrame((state, delta) => {
    const paused = useStore.getState().paused;
    if (paused) {
      world.dz = 0;
      return;
    }
    const dt = Math.min(delta, 1 / 30);
    const st = game.stats;

    if (game.phase === 'countdown') {
      game.countdown -= dt;
      const c = Math.ceil(game.countdown);
      if (c < lastBeep.current && c > 0) {
        lastBeep.current = c;
        sfx.beep(false);
      }
      if (game.countdown <= 0) {
        game.phase = 'running';
        game.speed = 0;
        sfx.start();
        ride.start();
        ambience.start(level ? level.ambience : env.id === 'city' ? 'city' : env.id === 'nature' ? 'forest' : 'desert');
        toast('GO! HOLD PEDAL', 'go');
      }
    }

    let dz = 0;
    let support = 0;
    const kappa = course.curvature();
    const slope = course.slope();
    if (game.phase === 'running') {
      game.time += dt;
      const base = level
        ? (15 * level.speedScale + Math.min(6, game.distance / 400)) * (0.9 + st.speed * 0.035)
        : (14 + Math.min(20, game.distance / 170)) * (0.9 + st.speed * 0.035);
      game.baseSpeed = base;
      // the bike only moves when the rider pedals: hold ↑ / PEDAL to ride, ↓ / BRAKE to stop,
      // let go to freewheel (rolling resistance + air drag slow you; descents speed you up)
      let top = base * 1.35;
      if (level) top *= THREE.MathUtils.clamp(1 - slope * 2.2, 0.7, 1.25);
      if (game.mudTimer > 0) {
        game.mudTimer -= dt;
        top = Math.min(top, base * 0.5);
      }
      game.topSpeed = top;
      if (input.down) {
        game.speed = Math.max(0, game.speed - 16 * dt);
      } else if (input.up) {
        const accel = game.speed < top ? (top - game.speed) * 0.6 + 2.5 : (top - game.speed) * 2;
        game.speed = Math.min(Math.max(game.speed, top * 1.05), game.speed + accel * dt);
        if (game.speed > top && game.mudTimer > 0) game.speed = top;
      } else {
        game.speed -= (0.55 + game.speed * 0.028 + (game.mudTimer > 0 ? 6 : 0)) * dt;
      }
      if (level && !input.down) game.speed -= slope * 9.8 * 0.75 * dt; // gravity along the slope
      game.speed = Math.max(0, game.speed);
      maxSpeed.current = Math.max(maxSpeed.current, game.speed);

      // steering (in the air on the BMX level, ←/→ spin the bike instead)
      const tricking = level?.tricks && !game.grounded;
      const handling = 0.8 + st.handling * 0.07;
      const steer = tricking ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
      game.vx += (steer * 9.5 * handling * Math.min(1, game.speed / 6) - game.vx) * Math.min(1, dt * 9);
      game.x += game.vx * dt;
      // corners push the rider towards the outside: steer through them
      if (level) game.x -= kappa * game.speed * game.speed * level.drift * dt;
      if (Math.abs(game.x) > PLAYER_LIMIT) {
        game.x = Math.sign(game.x) * PLAYER_LIMIT;
        game.vx = 0;
      }

      // ramps / kickers provide ground support
      for (const o of world.obstacles) {
        if (!o.active || !DEFS[o.type].ramp) continue;
        if (Math.abs(o.x - game.x) < o.hw + 0.1 && o.z > -o.hd && o.z < o.hd) {
          support = Math.max(support, (DEFS[o.type].height * (o.z + o.hd)) / (2 * o.hd));
        }
      }

      // vertical motion relative to the terrain (vg = ground's vertical speed under the bike)
      const vg = slope * game.speed;
      if (input.jump) {
        input.jump = false;
        if (game.grounded) {
          game.vy = vg + 6.4 + st.jump * 0.32;
          game.grounded = false;
          sfx.jump();
        }
      }
      if (game.grounded) {
        if (prevSupport.current > 0.55 && support < prevSupport.current - 0.25) {
          game.grounded = false;
          game.y = prevSupport.current;
          game.vy = vg + 8 + game.speed * 0.12 + (level?.tricks ? 2.5 : 0);
          game.rampAir = true;
          sfx.ramp();
        } else if (level && support === 0 && (vgPrev.current - vg) / dt > GRAVITY * 1.05 && game.speed > 12) {
          // crest of a hill at speed: the bike floats off the ground
          game.grounded = false;
          game.vy = vgPrev.current;
        } else if (support < game.y - 0.05) {
          game.grounded = false;
          game.vy = vg;
        } else {
          game.y = support;
          game.vy = vg;
        }
      }
      if (!game.grounded) {
        game.vy -= GRAVITY * dt;
        game.y += (game.vy - vg) * dt;
        game.airtime += dt;
        if (level?.tricks) {
          const tr = game.trick;
          tr.active = true;
          if (input.left) tr.yaw += 7.5 * dt;
          if (input.right) tr.yaw -= 7.5 * dt;
          if (input.down) tr.pitch += 6.8 * dt;
        }
        if (game.y <= support) {
          game.y = support;
          game.vy = vg;
          game.grounded = true;
          sfx.land();
          poseRef.current.jolt = Math.min(1, 0.5 + game.airtime * 0.8);
          game.airtime = 0;
          world.emit(game.x, 0.1, 0.3, 10, env.dust || '#d9d9d9', { speed: 2.5, up: 0.5, life: 0.5, size: 0.4, gravity: 2 });
          let bonus = game.rampAir ? 50 : 0;
          let label = game.rampAir ? 'BIG AIR' : '';
          if (level?.tricks && game.trick.active) {
            const tr = game.trick;
            const spins = Math.round(Math.abs(tr.yaw) / (Math.PI * 2));
            const flips = Math.round(Math.abs(tr.pitch) / (Math.PI * 2));
            const badYaw = Math.abs(wrapAngle(tr.yaw)) > 0.6;
            const badPitch = Math.abs(wrapAngle(tr.pitch)) > 0.7;
            if (badYaw || badPitch) {
              hitPlayer(null, 'BAILED! LAND STRAIGHT');
              bonus = 0;
              label = '';
            } else if (spins || flips) {
              const names = [];
              if (spins) names.push(`${spins * 360} SPIN`);
              if (flips) names.push(flips > 1 ? `${flips}× BACKFLIP` : 'BACKFLIP');
              bonus += spins * 150 + flips * 250 + (spins && flips ? 200 : 0);
              label = names.join(' + ');
              sfx.cheer();
            }
            tr.active = false;
            tr.yaw = 0;
            tr.pitch = 0;
          }
          if (bonus) {
            game.bonus = (game.bonus || 0) + bonus;
            toast(`${label} +${bonus}`, 'good');
          }
          game.rampAir = false;
        }
      }
      vgPrev.current = vg;
      prevSupport.current = support;

      dz = game.speed * dt;
      game.distance += dz;

      if (level) {
        // timer, checkpoints, finish line
        game.timeLeft -= dt;
        game.progress = Math.min(1, game.distance / level.length);
        const secs = Math.ceil(game.timeLeft);
        if (secs <= 10 && secs < lastWarn.current && secs > 0) {
          lastWarn.current = secs;
          sfx.warn();
        }
        gates.forEach((g, i) => {
          if (passedRef.current[i] || game.distance < g.d) return;
          passedRef.current[i] = true;
          if (g.finish) return;
          game.checkpoint = i + 1;
          game.timeLeft += level.checkpointBonus;
          sfx.checkpoint();
          toast(`CHECKPOINT ${i + 1}/${level.checkpoints.length}  +${level.checkpointBonus}s`, 'cp');
          for (const c of ['#5b7bff', '#b44dff', '#7ee8ff']) world.emit(rand(-3, 3), 1.5, -1, 24, c, { speed: 7, up: 3, life: 1, size: 0.4, gravity: 3 });
        });
        if (game.distance >= level.length) {
          game.phase = 'finished';
          overTimer.current = 0;
          ride.stop();
          sfx.fanfare();
          toast('FINISH!', 'go');
          for (const c of ['#ffd23f', '#ff3c3c', '#ffffff']) world.emit(rand(-3, 3), 2, -1, 40, c, { speed: 8, up: 5, life: 1.4, size: 0.45, gravity: 5 });
        } else if (game.timeLeft <= 0) {
          game.timeLeft = 0;
          finishRun('time');
        }
      } else {
        const lvl = 1 + Math.floor(game.distance / 500);
        if (lvl !== game.level) {
          if (game.level) toast(`LEVEL ${lvl} · SPEED UP`, 'info');
          game.level = lvl;
        }
      }
    } else if (game.phase === 'over' || game.phase === 'finished') {
      game.speed *= Math.max(0, 1 - dt * (game.phase === 'finished' ? 1.2 : 2.5));
      dz = game.speed * dt;
      if (level) game.distance += dz;
      overTimer.current += dt;
      const s = useStore.getState();
      const common = {
        score: Math.floor(game.score),
        distance: Math.floor(game.distance),
        tokens: game.tokens,
        time: game.time,
        maxSpeed: maxSpeed.current,
        bikeName: bikeTitle(bike),
        envName: env.name,
      };
      if (game.phase === 'over' && overTimer.current > 1.3 && s.screen === 'playing') {
        s.endRun({ ...common, pct: level ? Math.round(game.progress * 100) : undefined, reason: game.overReason || 'crash' });
      }
      if (game.phase === 'finished' && overTimer.current > 2.4 && s.screen === 'playing') {
        const timeBonus = Math.round(game.timeLeft) * 20;
        s.completeLevel({
          ...common,
          score: Math.floor(game.score) + timeBonus,
          timeBonus,
          timeLeft: game.timeLeft,
          stars: starsFor(level, game.timeLeft, game.tokens),
          levelName: level.name,
        });
      }
    }
    if (level) course.setPlayer(game.distance);
    world.dz = dz;
    speedRef.current = game.phase === 'countdown' ? 0 : game.grounded ? game.speed : game.speed * 0.5;

    // ── scroll + spawn ──
    world.spawnZ += dz;
    if (game.phase === 'running') {
      while (world.spawnZ > SPAWN_Z) {
        const ahead = game.distance - world.spawnZ;
        if (level && ahead > level.length - 45) {
          world.spawnZ -= 40;
          continue;
        }
        if (level && gates.some((g) => Math.abs(g.d - ahead) < 14)) {
          world.spawnZ -= 16; // keep checkpoint gates clear
          continue;
        }
        const diff = difficulty();
        const extra = spawnRow(world.spawnZ);
        const gap = level ? level.obstacles.gap : [32, 16];
        world.spawnZ -= THREE.MathUtils.lerp(gap[0], gap[1], diff) * extra + rand(0, 6);
      }
    }

    for (const o of world.obstacles) {
      if (!o.active) continue;
      o.z += dz - (o.move && game.phase === 'running' ? o.move * dt : 0);
      if (o.knock > 0) {
        o.knock += dt;
        o.knockY = Math.max(0, (o.knockV || 6) * (o.knock - 1) - 9 * (o.knock - 1) ** 2);
        o.knockRx = (o.knock - 1) * 6;
        o.knockRz = (o.knock - 1) * 3;
      }
      if (o.z > DESPAWN_Z) o.active = false;
    }
    for (const tk of world.tokens) {
      if (!tk.active) continue;
      tk.z += dz;
      if (tk.z > DESPAWN_Z) tk.active = false;
    }

    // ── collisions ──
    if (game.phase === 'running') {
      for (const o of world.obstacles) {
        if (!o.active || o.hit || DEFS[o.type].ramp) continue;
        if (Math.abs(o.x - game.x) > o.hw + PLAYER_HW) continue;
        if (Math.abs(o.z) > o.hd + PLAYER_HD) continue;
        if (DEFS[o.type].mud) {
          if (game.y < 0.2) {
            o.hit = true;
            game.mudTimer = 1.3;
            const water = DEFS[o.type].water;
            sfx.mud(water);
            toast(water ? 'SPLASH! SLOWED DOWN' : 'MUD! SLOWED DOWN', 'warn');
            world.emit(game.x, 0.2, 0, 22, water ? '#9fd3e6' : '#6b4a2c', { speed: 3.5, up: 2.5, life: 0.7, size: 0.35, gravity: 10 });
          }
          continue;
        }
        if (game.y < o.h) hitPlayer(o);
      }
      for (const tk of world.tokens) {
        if (!tk.active) continue;
        if (Math.abs(tk.x - game.x) < 0.95 && Math.abs(tk.z) < 1.1 && Math.abs(tk.y - (game.y + 0.9)) < 1.1) {
          tk.active = false;
          game.tokens += 1;
          course.toView(tk.x, -tk.z, tmp.o);
          world.emit(tmp.o.x, tmp.o.y + tk.y, tmp.o.z, 28, '#ffc23a', { speed: 5, up: 1.5, life: 0.65, size: 0.3, gravity: 4 });
          world.emit(tmp.o.x, tmp.o.y + tk.y, tmp.o.z, 8, '#ffffff', { speed: 3, up: 1, life: 0.4, size: 0.45, gravity: 0 });
          sfx.token();
        }
      }
      game.score = Math.floor(game.distance) + game.tokens * TOKEN_VALUE + (game.bonus || 0);
      if (game.lives <= 0) finishRun('crash');
    }

    // dust & mud thrown up by the tyres
    const dirtLike = env.id === 'adventure' || (level && (level.surface === 'dirt' || (level.surface === 'mixed' && course.surfaceAt(game.distance) === 1)));
    if (dirtLike && game.grounded && game.speed > 6 && game.phase === 'running') {
      dustTimer.current -= dt;
      if (dustTimer.current <= 0) {
        dustTimer.current = 0.03;
        const dust = env.dust || '#b8916a';
        world.emit(game.x + rand(-0.1, 0.1), 0.12, 0.6, 1, dust, { speed: 1, up: 1.2, life: 0.9, size: 0.6, gravity: -0.5, spread: 0.6 });
        if (level?.surface === 'dirt' && Math.random() < 0.6) {
          // mud clods flicked forward/up by the front tyre: visible from the saddle
          world.emit(game.x + rand(-0.25, 0.25), 0.35, -0.9, 1, '#4a3322', { speed: 2.5, up: 3.2, life: 0.55, size: 0.12, gravity: 14, spread: 0.8 });
        }
      }
    }

    game.invulnerable = Math.max(0, game.invulnerable - dt);
    game.hitFlash = Math.max(0, game.hitFlash - dt * 2.5);
    game.shake = Math.max(0, game.shake - dt * 1.6);

    // ── rider posture: seated → leaning (medium speed) → standing sprint (boost) ──
    const running = game.phase === 'running';
    // out of the saddle while powering up to speed (and on climbs); seated + tucked when cruising fast
    const boosting = running && input.up && game.grounded && game.speed > 1 && game.speed < (game.topSpeed || 20) * 0.78;
    if (boosting && !boostRef.current.on) sfx.boost();
    boostRef.current.on = boosting;
    game.boosting = boosting;
    const pose = poseRef.current;
    const standTarget = boosting || (level && slope > 0.06 && running && input.up) ? 1 : 0;
    pose.pedal += ((running && input.up ? 1 : 0) - pose.pedal) * Math.min(1, dt * 6);
    pose.brake += ((running && input.down && game.speed > 0.5 ? 1 : 0) - pose.brake) * Math.min(1, dt * 10);
    pose.accel += ((running && input.up && game.speed < (game.topSpeed || 20) * 0.9 ? 1 : 0) - pose.accel) * Math.min(1, dt * 4);
    // bumps: rough surfaces jolt the arms at speed; landings hit harder
    const roughSurf = level ? (level.surface === 'dirt' ? 1 : level.surface === 'mixed' ? (course.surfaceAt(game.distance) === 1 ? 0.8 : course.surfaceAt(game.distance) === 2 ? 0.5 : 0.25) : 0.3) : env.id === 'adventure' ? 0.9 : 0.25;
    if (running && game.grounded && game.speed > 6 && Math.random() < dt * game.speed * 0.12 * roughSurf) pose.jolt = Math.max(pose.jolt, 0.2 + Math.random() * 0.35 * roughSurf);
    pose.jolt = Math.max(0, pose.jolt - dt * 5);
    pose.stand += (standTarget - pose.stand) * Math.min(1, dt * (standTarget > pose.stand ? 3.2 : 2.4));
    const leanTarget = running ? THREE.MathUtils.clamp((game.speed - 15) / 14, 0, 1) : 0;
    pose.lean += (leanTarget - pose.lean) * Math.min(1, dt * 2);
    pose.steer = game.vx;
    pose.steerAngle = THREE.MathUtils.clamp(-game.vx * 0.022 - kappa * 8, -0.3, 0.3);
    boostRef.current.fov += ((boosting ? 1 : 0) - boostRef.current.fov) * Math.min(1, dt * 3);
    if (running) {
      const surf = level ? (level.surface === 'mixed' ? ['asphalt', 'gravel', 'planks'][course.surfaceAt(game.distance)] : level.surface) : env.id === 'adventure' ? 'dirt' : 'asphalt';
      ride.update(game.speed, { grounded: game.grounded, surface: surf, coasting: !input.up, boost: boosting });
    }

    // ── player transform ──
    const p = player.current;
    if (p) {
      p.position.set(game.x, game.y, 0);
      const lean = THREE.MathUtils.clamp(-game.vx * 0.04 - kappa * game.speed * game.speed * 0.025, -0.42, 0.42);
      p.rotation.z += (lean - p.rotation.z) * Math.min(1, dt * 10);
      const terrainPitch = Math.atan(slope);
      const pitch = game.grounded ? terrainPitch + (prevSupport.current > 0.02 ? 0.27 : 0) : THREE.MathUtils.clamp(Math.atan2(game.vy, Math.max(6, game.speed)) * 0.8, -0.35, 0.4);
      p.rotation.x += (pitch - p.rotation.x) * Math.min(1, dt * 8);
      p.rotation.y = -game.vx * 0.012;
      if (game.trick?.active) {
        p.rotation.y += game.trick.yaw;
        p.rotation.x += game.trick.pitch;
      }
      p.visible = game.invulnerable > 0 && game.phase === 'running' && !fpRef.current ? Math.floor(state.clock.elapsedTime * 14) % 2 === 0 : true;
    }
    // the intro countdown always shows the whole rider from outside; zoom view starts at GO
    fpRef.current = useStore.getState().cameraMode === 'fp' && game.phase !== 'over' && game.phase !== 'countdown';
  }, -1);

  // ── camera (after the rider is posed) + render ─────────────
  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const t = state.clock.elapsedTime;
    const o = tmp.o;
    const sf = THREE.MathUtils.clamp((game.speed - 10) / 30, 0, 1);
    const fp = fpRef.current && game.phase !== 'countdown';
    const paused = useStore.getState().paused;

    if (fp && !paused) {
      // first person: from the rider's eyes, looking down the trail over the bars
      // eyes of the rider: the camera rides with the head (pedalling sway, bumps, standing),
      // set a little behind the face so both arms, the cockpit and the legs are in frame
      const p = player.current;
      const stand = poseRef.current.stand;
      const aspect = state.size.width / state.size.height;
      const portrait = THREE.MathUtils.clamp((1.1 - aspect) / 0.6, 0, 1);
      p.updateMatrixWorld();
      const e = eyeRef.current;
      if (e.valid && e.shoulder) {
        // follow the shoulders: a slow-adapting seated reference sets the framing for each rider and
        // bike; live posture (pedalling rock, bumps, standing) only nudges it, so the hands,
        // forearms and knees stay in the same place on screen
        tmp.v.copy(e.shoulder);
        p.worldToLocal(tmp.v);
        if (!camSmooth.current) camSmooth.current = { live: tmp.v.clone(), seat: tmp.v.clone() };
        const cs = camSmooth.current;
        cs.live.lerp(tmp.v, 1 - Math.exp(-dt * 18));
        if ((e.stand || 0) < 0.15) cs.seat.lerp(tmp.v, 1 - Math.exp(-dt * 2));
        const cfg = (typeof window !== 'undefined' && window.__fpCfg) || FP_CAM;
        tmp.v.copy(cs.live).sub(cs.seat);
        tmp.v.x *= 0.5; tmp.v.y *= 0.3; tmp.v.z *= 0.2;
        tmp.v.add(cs.seat);
        tmp.v.x = tmp.v.x * 0.5;
        // upright city bikes (swept bars): the upper arms hang forward from the shoulders, so the lens
        // sits a little further forward and higher to keep the shoulders behind it
        tmp.v.y += cfg.dy + 0.06 * portrait + (fpGeo.swept ? 0.15 : 0);
        tmp.v.z += cfg.dz + 0.07 * portrait - (fpGeo.swept ? 0.1 : 0);
      } else {
        tmp.v.set(0, (fpGeo.gripY + 0.55) * fpGeo.scale + stand * 0.12, (fpGeo.gripZ + 0.75) * fpGeo.scale);
      }
      camPos.copy(p.localToWorld(tmp.v));
      const cfgP = (typeof window !== 'undefined' && window.__fpCfg) || FP_CAM;
      tmp.e.set(p.rotation.x * 0.85 - cfgP.pitch - (fpGeo.swept ? 0.08 : 0) - stand * 0.04, p.rotation.y, p.rotation.z * 0.45, 'YXZ');
      tmp.q.setFromEuler(tmp.e);
      camera.position.copy(camPos);
      camera.quaternion.slerp(tmp.q, cfgP.snap ? 1 : 1 - Math.exp(-dt * 14));
      // terrain chatter on dirt, gentle buzz at speed
      const rough = level?.surface === 'dirt' || level?.surface === 'mixed' ? 1 : 0.4;
      const amp = (0.004 + 0.006 * sf) * rough * (game.grounded ? 1 : 0.2);
      camera.position.x += Math.sin(t * 37) * amp;
      camera.position.y += Math.sin(t * 53 + 1.7) * amp;
      if (game.shake > 0) {
        camera.position.x += (Math.random() - 0.5) * game.shake * 0.12;
        camera.position.y += (Math.random() - 0.5) * game.shake * 0.1;
      }
      // keep the same horizontal field of view on every screen shape (wide-angle, like a POV cam)
      const cfgF = (typeof window !== 'undefined' && window.__fpCfg) || FP_CAM;
      const hfov = THREE.MathUtils.degToRad(cfgF.hfov + sf * 6 + boostRef.current.fov * 5);
      const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / (state.size.width / state.size.height))), 62, 108 + 16 * portrait);
      if (cfgF.snap) camera.fov = fov - 0.06;
      if (Math.abs(camera.fov - fov) > 0.05 || camera.near !== 0.05) {
        camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
        camera.near = 0.05;
        camera.updateProjectionMatrix();
      }
    } else if (!paused) {
      if (game.phase === 'countdown') {
        const k = 1 - Math.max(0, game.countdown) / 3;
        const e = k * k * (3 - 2 * k);
        camPos.set(THREE.MathUtils.lerp(3.4, 0, e), THREE.MathUtils.lerp(1.3, 1.95, e), THREE.MathUtils.lerp(2.6, 3.9, e));
        camera.position.lerp(camPos, Math.min(1, dt * 6));
        camLook.set(0, THREE.MathUtils.lerp(0.9, 1.1, e), THREE.MathUtils.lerp(0, -7, e));
      } else {
        const stand = poseRef.current.stand;
        course.toView(game.x * 0.6, -(3.9 + sf * 0.3 + stand * 0.12), o);
        camPos.set(o.x, o.y + 1.95 + game.y * 0.5 - sf * 0.12 + stand * 0.16, o.z);
        camera.position.lerp(camPos, 1 - Math.exp(-dt * 6));
        course.toView(game.x * 0.75, 8, o);
        tmp.v.set(o.x, o.y + 1.05 + game.y * 0.45, o.z);
        camLook.lerp(tmp.v, 1 - Math.exp(-dt * 8));
      }
      if (game.shake > 0) {
        camera.position.x += (Math.random() - 0.5) * game.shake * 0.5;
        camera.position.y += (Math.random() - 0.5) * game.shake * 0.4;
      }
      const hs = THREE.MathUtils.clamp((game.speed - 24) / 16, 0, 1);
      if (hs > 0 && game.phase === 'running') {
        camera.position.x += Math.sin(t * 23.0) * 0.008 * hs;
        camera.position.y += Math.sin(t * 31.0 + 1.3) * 0.007 * hs;
      }
      camera.lookAt(camLook);
      camera.rotation.z += -game.vx * 0.004;
      const fov = 58 + sf * 10 + boostRef.current.fov * 6;
      if (Math.abs(camera.fov - fov) > 0.05 || camera.near !== 0.15) {
        camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
        camera.near = 0.15;
        camera.updateProjectionMatrix();
      }
    }
    state.gl.render(state.scene, camera);
  }, 1);

  const S = env.sun;
  return (
    <group>
      <color attach="background" args={[env.background]} />
      <fog attach="fog" args={[env.fog.color, env.fog.near, env.fog.far]} />
      <Sky distance={800} sunPosition={env.sky.sun} turbidity={env.sky.turbidity} rayleigh={env.sky.rayleigh} mieCoefficient={env.sky.mieCoefficient} mieDirectionalG={env.sky.mieDirectionalG} />
      <hemisphereLight args={[env.hemi.sky, env.hemi.ground, env.hemi.intensity]} />
      <directionalLight
        ref={sunRef}
        position={S.position}
        intensity={S.intensity}
        color={S.color}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2} position={[0, 5, -5]} scale={[10, 3, 1]} color={env.hemi.sky} />
        <Lightformer intensity={1.2} position={[-5, 2, 2]} scale={[4, 4, 1]} rotation-y={Math.PI / 2} />
        <Lightformer intensity={1.2} position={[5, 2, 2]} scale={[4, 4, 1]} rotation-y={-Math.PI / 2} color={env.sun.color} />
        <Lightformer intensity={0.6} position={[0, -3, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color={env.hemi.ground} />
      </Environment>

      {level ? (
        <>
          <CourseTrack level={level} course={course} />
          <LevelScenery level={level} world={world} course={course} />
          <Checkpoints course={course} gates={gates} passedRef={passedRef} />
        </>
      ) : (
        <>
          <Track env={env} />
          <Scenery env={env} world={world} />
        </>
      )}
      <Obstacles env={env} world={world} />
      <Tokens world={world} />
      <Particles world={world} />

      <group ref={player}>
        <Bicycle bike={bike} speedRef={speedRef} poseRef={poseRef} onStroke={onStroke} fpRef={fpRef} eyeRef={eyeRef} rider />
      </group>
    </group>
  );
}
