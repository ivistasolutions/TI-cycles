'use client';
import { Suspense, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '@/lib/store';
import { input, game } from '@/lib/gameState';
import { setMuted, setVolumes, unlockAudio, music, ride } from '@/lib/audio';
import { useGLTF } from '@react-three/drei';
import { RIDER_URL } from './three/bike/RealRider';
import { getEnvironment } from '@/lib/environments';
import { getLevel } from '@/lib/levels';
import LevelSelect from './ui/LevelSelect';
import LevelComplete from './ui/LevelComplete';
import Showroom from './three/Showroom';
import GameScene from './three/game/GameScene';
import LoadingScreen from './ui/LoadingScreen';
import MainMenu from './ui/MainMenu';
import HowToPlay from './ui/HowToPlay';
import RiderSelect from './ui/RiderSelect';
import BikeSelect from './ui/BikeSelect';
import EnvironmentSelect from './ui/EnvironmentSelect';
import HUD from './ui/HUD';
import TouchControls from './ui/TouchControls';
import PauseMenu from './ui/PauseMenu';
import GameOver from './ui/GameOver';
import { Wordmark } from './ui/Brand';
import { AudioButton } from './ui/AudioSettings';

// load the rider while the loading screen is up
useGLTF.preload(RIDER_URL);
useGLTF.preload('/models/rider-female.glb');

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
};

function useKeyboard() {
  useEffect(() => {
    const down = (e) => {
      const { screen, paused, setPaused } = useStore.getState();
      const playing = screen === 'playing';
      const k = KEYMAP[e.code];
      if (k) {
        input[k] = true;
        if (playing) e.preventDefault();
      }
      if (e.code === 'Space') {
        if (playing) e.preventDefault();
        if (!e.repeat && playing && !paused) input.jump = true;
      }
      if ((e.code === 'Escape' || e.code === 'KeyP') && playing && game.phase !== 'over' && game.phase !== 'finished') setPaused(!paused);
      if (e.code === 'KeyC' && playing && !e.repeat) useStore.getState().toggleCamera();
    };
    const up = (e) => {
      const k = KEYMAP[e.code];
      if (k) input[k] = false;
    };
    const blur = () => {
      Object.keys(input).forEach((k) => (input[k] = false));
      const { screen, setPaused } = useStore.getState();
      if (screen === 'playing' && game.phase === 'running') setPaused(true);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);
}

const MIN_LOADING_MS = 1600;

export default function GameApp() {
  const screen = useStore((s) => s.screen);
  const setScreen = useStore((s) => s.setScreen);
  const showHowTo = useStore((s) => s.showHowTo);
  const runId = useStore((s) => s.runId);
  const paused = useStore((s) => s.paused);
  const muted = useStore((s) => s.muted);
  const envId = useStore((s) => s.envId);
  const levelIdSel = useStore((s) => s.levelId);
  const loadBest = useStore((s) => s.loadBest);
  const { progress, active } = useProgress();
  const [canvasReady, setCanvasReady] = useState(false);
  const [minTimeDone, setMinTimeDone] = useState(false);
  const [fading, setFading] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [dpr, setDpr] = useState(1.5);

  useKeyboard();
  const musicVolume = useStore((s) => s.musicVolume);
  const sfxVolume = useStore((s) => s.sfxVolume);
  useEffect(() => {
    setMuted(muted);
  }, [muted]);
  useEffect(() => {
    setVolumes({ music: musicVolume, sfx: sfxVolume });
  }, [musicVolume, sfxVolume]);

  // Browsers only allow audio after a user gesture: unlock on the first one.
  useEffect(() => {
    const unlock = () => unlockAudio();
    const evts = ['pointerdown', 'keydown', 'touchstart'];
    evts.forEach((e) => window.addEventListener(e, unlock, { passive: true }));
    return () => evts.forEach((e) => window.removeEventListener(e, unlock));
  }, []);

  // music follows the screen; ducked while paused
  useEffect(() => {
    if (screen === 'loading') return;
    const st = useStore.getState();
    if (screen === 'playing') music.play('race', st.mode === 'levels' ? getLevel(st.levelId).music : {});
    else music.play('menu');
    if (screen !== 'playing') ride.stop();
  }, [screen]);
  useEffect(() => {
    music.setDuck(paused ? 0.35 : 1);
  }, [paused]);
  useEffect(() => {
    loadBest();
    const t = setTimeout(() => setMinTimeDone(true), MIN_LOADING_MS);
    return () => clearTimeout(t);
  }, [loadBest]);

  const ready = canvasReady && minTimeDone && !active;
  useEffect(() => {
    if (ready && screen === 'loading') {
      setScreen('menu');
      setFading(true);
      const t = setTimeout(() => setShowLoader(false), 750);
      return () => clearTimeout(t);
    }
  }, [ready, screen, setScreen]);

  const inGame = screen === 'playing' || screen === 'gameover' || screen === 'levelComplete';
  const env = getEnvironment(envId);
  const bg =
    screen === 'levels'
      ? `radial-gradient(900px 500px at 50% 30%, ${getLevel(levelIdSel).ui.to}40, transparent 70%), linear-gradient(160deg, ${getLevel(levelIdSel).ui.from} 0%, #0b0d12 75%)`
      : screen === 'env'
      ? `radial-gradient(900px 500px at 50% 35%, ${env.ui.to}55, transparent 70%), linear-gradient(160deg, ${env.ui.from} 0%, #0b0d12 75%)`
      : 'radial-gradient(1000px 650px at 70% 45%, rgba(226,35,26,0.28), transparent 65%), radial-gradient(800px 500px at 10% 100%, rgba(255,184,28,0.10), transparent 60%), linear-gradient(180deg, #151821 0%, #0b0d12 100%)';

  return (
    <div className="fixed inset-0 overflow-hidden select-none" style={{ background: inGame ? '#0b0d12' : bg, transition: 'background 0.6s ease' }}>
      <Canvas
        shadows
        dpr={[1, dpr]}
        camera={{ fov: 35, position: [0, 1, 4.5], near: 0.1, far: 1500 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.0;
          if (typeof window !== 'undefined') window.__tiGL = gl;
          setCanvasReady(true);
        }}
        className="!absolute inset-0"
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.75)} />
        <Suspense fallback={null}>{inGame ? <GameScene key={runId} /> : <Showroom />}</Suspense>
      </Canvas>

      {/* persistent top-right controls on menu screens */}
      {!inGame && screen !== 'loading' && (
        <div className="absolute right-4 top-4 sm:right-8 sm:top-7 z-20 flex items-center gap-3">
          <AudioButton />
          {screen === 'menu' && <Wordmark size="sm" />}
        </div>
      )}

      {screen === 'menu' && <MainMenu />}
      {screen === 'rider' && <RiderSelect />}
      {screen === 'bike' && <BikeSelect />}
      {screen === 'env' && <EnvironmentSelect />}
      {screen === 'levels' && <LevelSelect />}
      {screen === 'levelComplete' && <LevelComplete />}
      {screen === 'playing' && (
        <>
          <HUD />
          <TouchControls />
          {paused && <PauseMenu />}
        </>
      )}
      {screen === 'gameover' && <GameOver />}
      {showHowTo && <HowToPlay />}
      {showLoader && <LoadingScreen progress={ready ? 100 : Math.max(progress, minTimeDone ? 90 : 60)} fading={fading} />}
    </div>
  );
}
