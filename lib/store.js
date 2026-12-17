import { create } from 'zustand';
import { DEFAULT_RIDER } from './riders';
import { LEVELS, getLevel, nextLevel } from './levels';

const readBest = () => {
  try {
    return Number(localStorage.getItem('ti-ride-best') || 0);
  } catch {
    return 0;
  }
};

const readAudio = () => {
  try {
    return { musicVolume: 0.55, sfxVolume: 0.8, muted: false, ...JSON.parse(localStorage.getItem('ti-ride-audio') || '{}') };
  } catch {
    return { musicVolume: 0.55, sfxVolume: 0.8, muted: false };
  }
};
const saveAudio = (s) => {
  try {
    localStorage.setItem('ti-ride-audio', JSON.stringify({ musicVolume: s.musicVolume, sfxVolume: s.sfxVolume, muted: s.muted }));
  } catch {}
};

// progress = { unlocked: [levelId], levels: { [levelId]: { completed, bestScore, bestTime, stars, bestPct } } }
// every level is open from the start; completion, stars and best scores are still tracked
const ALL_LEVELS = LEVELS.map((l) => l.id);
const DEFAULT_PROGRESS = { unlocked: ALL_LEVELS, levels: {} };
const readProgress = () => {
  try {
    const p = JSON.parse(localStorage.getItem('ti-ride-progress') || 'null');
    return p && p.levels ? { ...p, unlocked: ALL_LEVELS } : DEFAULT_PROGRESS;
  } catch {
    return DEFAULT_PROGRESS;
  }
};
const saveProgress = (p) => {
  try {
    localStorage.setItem('ti-ride-progress', JSON.stringify(p));
  } catch {}
};

// Screens: loading → menu → bike → (levels | env) → playing → (levelComplete | gameover)
// mode: 'levels' (career, finite courses) or 'endless' (original endless ride)
export const useStore = create((set, get) => ({
  screen: 'loading',
  mode: 'levels',
  showHowTo: false,
  bikeId: 'hercules-roadeo-draugr',
  riderId: (() => {
    try {
      return (typeof window !== 'undefined' && localStorage.getItem('ti-ride-rider')) || DEFAULT_RIDER;
    } catch {
      return DEFAULT_RIDER;
    }
  })(),
  envId: 'city',
  levelId: LEVELS[0].id,
  // 'tp' = Wide (chase view behind the rider, the default) | 'fp' = Zoom (close first-person view
  // over the bars). The choice is remembered.
  cameraMode: (() => {
    try {
      return (typeof window !== 'undefined' && localStorage.getItem('ti-ride-camera')) === 'fp' ? 'fp' : 'tp';
    } catch {
      return 'tp';
    }
  })(),
  runId: 0,
  paused: false,
  muted: false,
  musicVolume: 0.55,
  sfxVolume: 0.8,
  showSettings: false,
  results: null,
  levelResult: null,
  best: 0,
  progress: DEFAULT_PROGRESS,

  setScreen: (screen) => set({ screen, paused: false, showSettings: false }),
  setMode: (mode) => set({ mode }),
  setShowHowTo: (showHowTo) => set({ showHowTo }),
  setBike: (bikeId) => set({ bikeId }),
  setRider: (riderId) => {
    try {
      localStorage.setItem('ti-ride-rider', riderId);
    } catch {}
    set({ riderId });
  },
  setEnv: (envId) => set({ envId }),
  setLevel: (levelId) => set({ levelId }),
  toggleCamera: () => {
    const cameraMode = get().cameraMode === 'fp' ? 'tp' : 'fp';
    try {
      localStorage.setItem('ti-ride-camera', cameraMode);
    } catch {}
    set({ cameraMode });
  },
  setPaused: (paused) => set({ paused }),
  toggleMute: () => {
    set({ muted: !get().muted });
    saveAudio(get());
  },
  setMusicVolume: (musicVolume) => {
    set({ musicVolume });
    saveAudio(get());
  },
  setSfxVolume: (sfxVolume) => {
    set({ sfxVolume });
    saveAudio(get());
  },
  setShowSettings: (showSettings) => set({ showSettings }),
  loadBest: () => set({ best: readBest(), progress: readProgress(), ...readAudio() }),

  isUnlocked: (levelId) => get().progress.unlocked.includes(levelId),

  startRun: () => set({ screen: 'playing', runId: get().runId + 1, paused: false, results: null, levelResult: null, showSettings: false }),

  endRun: (results) => {
    const best = Math.max(get().best, results.score);
    try {
      localStorage.setItem('ti-ride-best', String(best));
    } catch {}
    // a failed level attempt still records the best completion percentage
    if (get().mode === 'levels' && typeof results.pct === 'number') {
      const prog = structuredClone(get().progress);
      const rec = prog.levels[get().levelId] || {};
      rec.bestPct = Math.max(rec.bestPct || 0, results.pct);
      prog.levels[get().levelId] = rec;
      saveProgress(prog);
      set({ progress: prog });
    }
    set({ screen: 'gameover', results: { ...results, best, isBest: results.score >= best && results.score > 0 } });
  },

  completeLevel: (r) => {
    const id = get().levelId;
    const prog = structuredClone(get().progress);
    const rec = prog.levels[id] || {};
    const firstClear = !rec.completed;
    rec.completed = true;
    rec.bestPct = 100;
    rec.bestScore = Math.max(rec.bestScore || 0, r.score);
    rec.bestTime = rec.bestTime ? Math.min(rec.bestTime, r.time) : r.time;
    rec.stars = Math.max(rec.stars || 0, r.stars);
    prog.levels[id] = rec;
    const nxt = nextLevel(id);
    let unlockedNext = null;
    if (nxt && !prog.unlocked.includes(nxt.id)) {
      prog.unlocked.push(nxt.id);
      unlockedNext = nxt.id;
    }
    saveProgress(prog);
    set({ progress: prog, screen: 'levelComplete', levelResult: { ...r, levelId: id, firstClear, unlockedNext, record: rec } });
  },

  resetProgress: () => {
    saveProgress(DEFAULT_PROGRESS);
    set({ progress: DEFAULT_PROGRESS });
  },
}));

export const currentLevel = () => getLevel(useStore.getState().levelId);
