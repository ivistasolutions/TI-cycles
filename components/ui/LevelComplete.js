'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { getLevel, nextLevel } from '@/lib/levels';
import { bikesOfType, getBike } from '@/lib/bikes';
import { BRAND } from '@/lib/brand';
import { sfx } from '@/lib/audio';
import { Stars } from './LevelSelect';

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const Stat = ({ label, value, accent }) => (
  <div className="rounded-xl bg-white/5 px-4 py-3">
    <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">{label}</div>
    <div className={`font-display text-2xl tabular-nums ${accent || ''}`}>{value}</div>
  </div>
);

export default function LevelComplete() {
  const r = useStore((s) => s.levelResult);
  const startRun = useStore((s) => s.startRun);
  const setScreen = useStore((s) => s.setScreen);
  const setLevel = useStore((s) => s.setLevel);
  const setBike = useStore((s) => s.setBike);
  const bikeId = useStore((s) => s.bikeId);

  const level = getLevel(r?.levelId);
  const nxt = nextLevel(level.id);

  const playNext = () => {
    if (!nxt) return;
    sfx.click();
    setLevel(nxt.id);
    if (getBike(bikeId).type !== nxt.type) {
      const b = bikesOfType(nxt.type)[0];
      if (b) setBike(b.id);
    }
    startRun();
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat) return;
      if (e.key === 'Enter') (nxt ? playNext : startRun)();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!r) return null;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
      <div className="glass anim-pop w-full max-w-xl rounded-3xl p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <div className="skew-tag bg-brand px-3 py-1">
            <span className="font-display text-sm">{BRAND.title}</span>
          </div>
          <div className="text-xs uppercase tracking-[0.2em] text-white/50">Level {level.order}</div>
        </div>
        <div className="mt-5 font-display text-4xl sm:text-5xl leading-none">Level Complete!</div>
        <div className="mt-2 text-white/65">
          {level.name} on the <span className="font-semibold text-white">{r.bikeName}</span>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/50">Score</div>
            <div className="font-display text-6xl leading-none text-gold tabular-nums">{r.score.toLocaleString('en-IN')}</div>
            <div className="mt-1 text-xs text-white/50">includes +{r.timeBonus.toLocaleString('en-IN')} time bonus</div>
          </div>
          <div className="anim-pop">
            <Stars n={r.stars} size="h-9 w-9" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Stat label="Completion" value="100%" accent="text-gold" />
          <Stat label="Time" value={fmt(r.time)} />
          <Stat label="Time left" value={fmt(Math.max(0, r.timeLeft))} />
          <Stat label="Tokens" value={r.tokens} accent="text-gold" />
        </div>

        {r.unlockedNext && (
          <div className="mt-5 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
            <span className="font-black uppercase tracking-wider text-gold">Unlocked:</span> Level {getLevel(r.unlockedNext).order} · {getLevel(r.unlockedNext).name}
          </div>
        )}
        {!nxt && <div className="mt-5 rounded-xl bg-white/5 px-4 py-3 text-sm text-white/80">You’ve conquered every TI Cycles level. Replay any level to beat your best.</div>}

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          {nxt && (
            <button className="btn-primary flex-1 rounded-xl py-4 font-display text-xl" onClick={playNext}>
              Next Level →
            </button>
          )}
          <button
            className={`${nxt ? 'btn-ghost glass-light font-semibold' : 'btn-primary flex-1 font-display text-xl'} rounded-xl px-5 py-4`}
            onClick={() => {
              sfx.click();
              startRun();
            }}
          >
            Replay
          </button>
          <button className="btn-ghost glass-light rounded-xl px-5 py-4 font-semibold" onClick={() => setScreen('levels')}>
            Levels
          </button>
        </div>
      </div>
    </div>
  );
}
