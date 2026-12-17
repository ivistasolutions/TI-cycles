'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { LEVELS, getLevel } from '@/lib/levels';
import { getBike, bikesOfType, bikeTitle, TYPE_LABELS } from '@/lib/bikes';
import { sfx } from '@/lib/audio';

function Art({ id }) {
  if (id === 'mtb-mountain')
    return (
      <svg viewBox="0 0 300 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="lm" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6d48f" />
            <stop offset="1" stopColor="#cfe3c9" />
          </linearGradient>
        </defs>
        <rect width="300" height="160" fill="url(#lm)" />
        <circle cx="200" cy="44" r="18" fill="#fff6d8" />
        <path d="M0 95 L60 40 L110 80 L160 30 L230 85 L300 50 L300 160 L0 160Z" fill="#7f9ba3" />
        <path d="M150 38 L160 30 L171 40Z" fill="#fff" />
        <path d="M0 120 L80 85 L150 110 L230 82 L300 112 L300 160 L0 160Z" fill="#3e6b34" />
        {[18, 40, 62, 230, 252, 276].map((x, i) => (
          <path key={x} d={`M${x} ${130 - (i % 3) * 6} l11 -42 l11 42Z`} fill="#1f3d22" />
        ))}
        <path d="M120 160 Q150 120 150 112 Q150 120 180 160Z" fill="#6b4a2c" />
        <rect x="128" y="112" width="44" height="34" rx="4" fill="#7c4dff" opacity="0.35" />
      </svg>
    );
  if (id === 'road-city')
    return (
      <svg viewBox="0 0 300 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="lc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6a4a8c" />
            <stop offset="1" stopColor="#ffb26b" />
          </linearGradient>
        </defs>
        <rect width="300" height="160" fill="url(#lc)" />
        {[0, 26, 50, 90, 122, 170, 200, 240, 270].map((x, i) => (
          <rect key={x} x={x} y={30 + ((i * 29) % 50)} width={28} height={130} fill="#3b2f4f" />
        ))}
        {[10, 70, 140, 215].map((x) => (
          <g key={x} fill="#ffd98a">
            {[0, 1, 2, 3].map((r) => (
              <rect key={r} x={x + 4} y={60 + r * 14} width={6} height={6} />
            ))}
          </g>
        ))}
        <path d="M0 160 Q120 110 230 108 L250 110 Q180 118 140 160Z" fill="#2e2f36" />
        <path d="M60 160 Q150 120 238 109" stroke="#ffd23f" strokeWidth="2" fill="none" strokeDasharray="8 8" />
      </svg>
    );
  if (id === 'hybrid-nature')
    return (
      <svg viewBox="0 0 300 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect width="300" height="160" fill="#bfe3f5" />
        <path d="M0 100 Q75 70 150 92 T300 85 L300 160 L0 160Z" fill="#8db07a" />
        <path d="M0 125 Q90 105 180 120 T300 118 L300 160 L0 160Z" fill="#5f9a3f" />
        <path d="M0 140 L300 132 L300 146 L0 154Z" fill="#4e8aa6" />
        <rect x="110" y="126" width="90" height="6" fill="#8b6a48" />
        {[112, 128, 144, 160, 176, 192].map((x) => (
          <rect key={x} x={x} y="116" width="3" height="12" fill="#6e5236" />
        ))}
        {[30, 70, 240, 270].map((x) => (
          <g key={x}>
            <rect x={x - 2} y="88" width="4" height="22" fill="#5a4332" />
            <circle cx={x} cy="82" r="14" fill="#4c8a34" />
          </g>
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 300 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="lb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1b4d" />
          <stop offset="1" stopColor="#ff3cac" />
        </linearGradient>
      </defs>
      <rect width="300" height="160" fill="url(#lb)" />
      <rect x="0" y="70" width="300" height="40" fill="#3a3f47" />
      {[10, 60, 120, 180, 240].map((x, i) => (
        <circle key={x} cx={x + 20} cy={88} r={12} fill={['#2bd2ff', '#ffd23f', '#7cff4f', '#ff6b35', '#9b5cff'][i]} opacity="0.8" />
      ))}
      <path d="M0 160 L0 110 Q40 110 60 160Z M300 160 L300 110 Q260 110 240 160Z" fill="#bdb8ae" />
      <rect x="0" y="110" width="300" height="50" fill="#a9a49a" opacity="0.6" />
      <path d="M110 160 L150 128 L190 160Z" fill="#c9ccd2" />
      <rect x="240" y="20" width="4" height="60" fill="#222" />
      <rect x="230" y="16" width="24" height="8" fill="#fff6e0" />
    </svg>
  );
}

const Lock = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const Stars = ({ n, size = 'h-4 w-4' }) => (
  <div className="flex gap-0.5">
    {[1, 2, 3].map((i) => (
      <svg key={i} viewBox="0 0 24 24" className={`${size} ${i <= n ? 'text-gold' : 'text-white/20'}`} fill="currentColor">
        <path d="m12 2 3 6.6 7.2.7-5.4 4.9 1.6 7.1L12 17.6 5.6 21.3l1.6-7.1L1.8 9.3 9 8.6z" />
      </svg>
    ))}
  </div>
);

export default function LevelSelect() {
  const levelId = useStore((s) => s.levelId);
  const setLevel = useStore((s) => s.setLevel);
  const setScreen = useStore((s) => s.setScreen);
  const setBike = useStore((s) => s.setBike);
  const startRun = useStore((s) => s.startRun);
  const progress = useStore((s) => s.progress);
  const bike = getBike(useStore((s) => s.bikeId));
  const level = getLevel(levelId);
  const unlocked = progress.unlocked.includes(level.id);
  const compatible = bike.type === level.type;
  const fit = bikesOfType(level.type);
  const prev = LEVELS.find((l) => l.order === level.order - 1);

  const start = () => {
    if (!unlocked) return;
    sfx.unlock();
    sfx.click();
    if (!compatible && fit[0]) setBike(fit[0].id);
    startRun();
  };

  useEffect(() => {
    const onKey = (e) => {
      const i = LEVELS.findIndex((l) => l.id === useStore.getState().levelId);
      if (e.key === 'ArrowLeft') setLevel(LEVELS[(i - 1 + LEVELS.length) % LEVELS.length].id);
      if (e.key === 'ArrowRight') setLevel(LEVELS[(i + 1) % LEVELS.length].id);
      if (e.key === 'Enter') start();
      if (e.key === 'Escape') setScreen('bike');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col">
      <div className="pointer-events-auto flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-8">
        <button className="btn-ghost glass-light rounded-lg px-4 py-2 text-sm font-semibold" onClick={() => setScreen('bike')}>
          ← Bikes
        </button>
        <div className="hidden sm:block text-xs font-bold uppercase tracking-[0.3em] text-white/60">Career · Choose your level</div>
        <div className="w-24" />
      </div>

      <div className="flex-1" />

      <div className="pointer-events-auto px-4 pb-5 sm:px-10 sm:pb-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {LEVELS.map((l) => {
            const active = l.id === levelId;
            const open = progress.unlocked.includes(l.id);
            const rec = progress.levels[l.id] || {};
            const match = bike.type === l.type;
            return (
              <button
                key={l.id}
                onClick={() => {
                  sfx.click();
                  setLevel(l.id);
                }}
                className={`relative overflow-hidden rounded-2xl text-left transition-all ${active ? 'ring-2 ring-brand -translate-y-1 shadow-[0_14px_50px_-12px_rgba(226,35,26,0.75)]' : 'ring-1 ring-white/10 opacity-85 hover:opacity-100'}`}
              >
                <div className="relative h-20 sm:h-28">
                  <Art id={l.id} />
                  {!open && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-white/85">
                      <Lock />
                    </div>
                  )}
                  <div className="absolute left-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider">Level {l.order}</div>
                  <div className={`absolute right-2 top-2 rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${match ? 'bg-gold text-ink' : 'bg-black/55 text-gold'}`}>{TYPE_LABELS[l.type]}</div>
                </div>
                <div className="glass rounded-none border-0 p-3">
                  <div className="font-display text-lg sm:text-xl leading-tight">{l.name}</div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <Stars n={rec.stars || 0} size="h-3.5 w-3.5" />
                    <span className="text-[11px] font-bold tabular-nums text-white/60">{rec.completed ? '100%' : `${rec.bestPct || 0}%`}</span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full bg-gold" style={{ width: `${rec.completed ? 100 : rec.bestPct || 0}%` }} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="glass mt-4 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-display text-2xl sm:text-3xl">{level.name}</div>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/70">{level.difficulty}</span>
            </div>
            <div className="mt-1 text-sm text-white/65">{level.tagline}</div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/55">
              <span>
                Distance <b className="text-white/85">{(level.length / 1000).toFixed(1)} km</b>
              </span>
              <span>
                Time limit <b className="text-white/85">{Math.floor(level.timeLimit / 60)}:{String(level.timeLimit % 60).padStart(2, '0')}</b>
              </span>
              <span>
                Checkpoints <b className="text-white/85">{level.checkpoints.length}</b> (+{level.checkpointBonus}s each)
              </span>
              <span>
                Best with <b className="text-white/85">{fit.map(bikeTitle).join(', ') || TYPE_LABELS[level.type]}</b>
              </span>
            </div>
            {!unlocked && <div className="mt-2 text-sm font-semibold text-gold">Locked: complete {prev?.name} to unlock.</div>}
            {unlocked && !compatible && (
              <div className="mt-2 text-sm text-gold">
                This level is for {TYPE_LABELS[level.type]} bikes. You’ll ride the {bikeTitle(fit[0])}.
              </div>
            )}
          </div>
          <button disabled={!unlocked} onClick={start} className={`shrink-0 rounded-xl px-8 py-4 font-display text-xl ${unlocked ? 'btn-primary' : 'cursor-not-allowed bg-white/10 text-white/40'}`}>
            {!unlocked ? 'Locked' : compatible ? 'Start Level' : `Ride the ${fit[0]?.name || 'bike'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
