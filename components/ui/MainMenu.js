'use client';
import { useStore } from '@/lib/store';
import { LEVELS } from '@/lib/levels';
import { BRAND } from '@/lib/brand';
import { sfx } from '@/lib/audio';
import { GameTitle } from './Brand';

export default function MainMenu() {
  const setScreen = useStore((s) => s.setScreen);
  const setShowHowTo = useStore((s) => s.setShowHowTo);
  const best = useStore((s) => s.best);
  const setMode = useStore((s) => s.setMode);
  const progress = useStore((s) => s.progress);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-end md:justify-center px-6 pb-10 md:pb-0 md:px-16 lg:px-24">
      <div className="pointer-events-auto max-w-xl anim-rise">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full glass-light px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-white/80">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" /> {BRAND.company}
        </div>
        <GameTitle />
        <p className="mt-5 text-lg sm:text-xl text-white/75">{BRAND.tagline}</p>

        <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap gap-3">
          <button
            className="btn-primary rounded-xl px-8 py-4 font-display text-xl text-white"
            onClick={() => {
              sfx.unlock();
              sfx.click();
              setMode('levels');
              setScreen('rider');
            }}
          >
            Play Levels
          </button>
          <button
            className="btn-ghost glass-light rounded-xl px-7 py-4 font-display text-lg text-white"
            onClick={() => {
              sfx.unlock();
              sfx.click();
              setMode('endless');
              setScreen('rider');
            }}
          >
            Endless Ride
          </button>
          <button
            className="btn-ghost glass-light rounded-xl px-8 py-4 font-semibold text-white/90"
            onClick={() => {
              sfx.unlock();
              sfx.click();
              setShowHowTo(true);
            }}
          >
            How to Play
          </button>
        </div>

        <div className="mt-6 flex items-center gap-3 text-sm text-white/60">
          <span className="font-semibold uppercase tracking-[0.2em] text-[11px] text-white/45">Career</span>
          <div className="flex gap-1.5">
            {LEVELS.map((l) => (
              <span key={l.id} title={l.name} className={`h-2 w-8 rounded-full ${progress.levels[l.id]?.completed ? 'bg-gold' : progress.unlocked.includes(l.id) ? 'bg-white/40' : 'bg-white/10'}`} />
            ))}
          </div>
          <span>
            {LEVELS.filter((l) => progress.levels[l.id]?.completed).length}/{LEVELS.length} levels
          </span>
        </div>

        {best > 0 && (
          <div className="mt-6 text-sm text-white/55">
            Personal best: <span className="font-bold text-gold">{best.toLocaleString('en-IN')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
