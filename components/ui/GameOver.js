'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { BRAND } from '@/lib/brand';
import { sfx } from '@/lib/audio';

const fmtTime = (s) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;

const Stat = ({ label, value, accent }) => (
  <div className="rounded-xl bg-white/5 px-4 py-3">
    <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">{label}</div>
    <div className={`font-display text-2xl tabular-nums ${accent || ''}`}>{value}</div>
  </div>
);

export default function GameOver() {
  const r = useStore((s) => s.results);
  const startRun = useStore((s) => s.startRun);
  const setScreen = useStore((s) => s.setScreen);
  const mode = useStore((s) => s.mode);
  const levelMode = mode === 'levels' && typeof r?.pct === 'number';

  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat) return;
      if (e.key === 'Enter' || e.code === 'Space') startRun();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startRun]);

  if (!r) return null;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
      <div className="glass anim-pop w-full max-w-lg rounded-3xl p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <div className="skew-tag bg-brand px-3 py-1">
            <span className="font-display text-sm">{BRAND.title}</span>
          </div>
          <div className="text-xs uppercase tracking-[0.2em] text-white/50">{r.envName}</div>
        </div>
        <div className="mt-5 font-display text-5xl sm:text-6xl leading-none">{levelMode ? (r.reason === 'time' ? 'Time’s Up' : 'Crashed Out') : 'Ride Over'}</div>
        <div className="mt-2 text-white/60">
          on the <span className="text-white font-semibold">{r.bikeName}</span>
        </div>

        <div className="mt-6 flex items-end gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/50">Final score</div>
            <div className="font-display text-6xl sm:text-7xl leading-none text-gold tabular-nums">{r.score.toLocaleString('en-IN')}</div>
          </div>
          {r.isBest && <div className="anim-pop mb-2 rounded-full bg-gold px-3 py-1 text-xs font-black uppercase tracking-wider text-ink">New best!</div>}
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Stat label="Distance" value={r.distance >= 1000 ? `${(r.distance / 1000).toFixed(2)}km` : `${r.distance}m`} />
          <Stat label="Tokens" value={r.tokens} accent="text-gold" />
          <Stat label="Time" value={fmtTime(r.time)} />
          {levelMode ? <Stat label="Completed" value={`${r.pct}%`} accent="text-gold" /> : <Stat label="Best" value={r.best.toLocaleString('en-IN')} />}
        </div>

        <div className="mt-7 flex flex-col sm:flex-row gap-3">
          <button
            className="btn-primary flex-1 rounded-xl py-4 font-display text-xl"
            onClick={() => {
              sfx.click();
              startRun();
            }}
          >
            {levelMode ? 'Retry Level' : 'Play Again'}
          </button>
          <button className="btn-ghost glass-light rounded-xl px-5 py-4 font-semibold" onClick={() => setScreen(levelMode ? 'levels' : 'bike')}>
            {levelMode ? 'Levels' : 'Change Bike'}
          </button>
          <button className="btn-ghost glass-light rounded-xl px-5 py-4 font-semibold" onClick={() => setScreen('menu')}>
            Menu
          </button>
        </div>
        <div className="mt-5 text-center text-xs text-white/40">{BRAND.tagline}</div>
      </div>
    </div>
  );
}
