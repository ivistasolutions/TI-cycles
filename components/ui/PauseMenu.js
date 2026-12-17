'use client';
import { useStore } from '@/lib/store';
import { AudioPanel } from './AudioSettings';

export default function PauseMenu() {
  const setPaused = useStore((s) => s.setPaused);
  const startRun = useStore((s) => s.startRun);
  const setScreen = useStore((s) => s.setScreen);
  const mode = useStore((s) => s.mode);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
      <div className="glass anim-pop w-full max-w-sm rounded-2xl p-7 text-center">
        <div className="font-display text-4xl">Paused</div>
        <div className="mt-6 flex flex-col gap-3">
          <button className="btn-primary rounded-xl py-3.5 font-display text-lg" onClick={() => setPaused(false)}>
            Resume
          </button>
          <button className="btn-ghost glass-light rounded-xl py-3 font-semibold" onClick={startRun}>
            Restart Ride
          </button>
          {mode === 'levels' && (
            <button className="btn-ghost glass-light rounded-xl py-3 font-semibold" onClick={() => setScreen('levels')}>
              Level Select
            </button>
          )}
          <button className="btn-ghost glass-light rounded-xl py-3 font-semibold" onClick={() => setScreen('menu')}>
            Main Menu
          </button>
        </div>
        <div className="mt-5 rounded-2xl bg-white/5">
          <AudioPanel inline />
        </div>
      </div>
    </div>
  );
}
