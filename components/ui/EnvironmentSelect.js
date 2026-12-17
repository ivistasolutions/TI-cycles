'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { ENVIRONMENTS } from '@/lib/environments';
import { getBike, bikeTitle } from '@/lib/bikes';
import { sfx } from '@/lib/audio';

function Illustration({ id }) {
  if (id === 'city')
    return (
      <svg viewBox="0 0 300 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="cs" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b8fc7" />
            <stop offset="1" stopColor="#f6c28b" />
          </linearGradient>
        </defs>
        <rect width="300" height="160" fill="url(#cs)" />
        <g fill="#7c95b3">
          {[0, 30, 52, 90, 120, 160, 190, 230, 262].map((x, i) => (
            <rect key={x} x={x} y={40 + ((i * 23) % 40)} width={26} height={120} />
          ))}
        </g>
        <g fill="#2c3e57">
          {[10, 60, 100, 150, 205, 250].map((x, i) => (
            <rect key={x} x={x} y={62 + ((i * 17) % 30)} width={36} height={100} />
          ))}
        </g>
        <path d="M0 160 L120 108 L180 108 L300 160Z" fill="#3b3e44" />
        <path d="M150 112 L150 120 M150 128 L150 142 M150 150 L150 160" stroke="#eee" strokeWidth="3" />
      </svg>
    );
  if (id === 'nature')
    return (
      <svg viewBox="0 0 300 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="ns" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8ec5ea" />
            <stop offset="1" stopColor="#e3f1f4" />
          </linearGradient>
        </defs>
        <rect width="300" height="160" fill="url(#ns)" />
        <path d="M0 100 L50 50 L80 75 L130 30 L180 80 L220 45 L300 95 L300 160 L0 160Z" fill="#8fb0c6" />
        <path d="M118 42 L130 30 L142 42 L134 40 L128 46Z M210 55 L220 45 L232 56Z" fill="#fff" />
        <path d="M0 115 L60 85 L120 105 L190 80 L300 110 L300 160 L0 160Z" fill="#5f8a6e" />
        <rect y="118" width="300" height="42" fill="#4f7a32" />
        {[20, 45, 240, 270, 255].map((x, i) => (
          <path key={x} d={`M${x} ${120 - (i % 2) * 6} l12 -40 l12 40Z`} fill="#24452a" />
        ))}
        <path d="M110 160 L142 118 L158 118 L190 160Z" fill="#46494d" />
      </svg>
    );
  return (
    <svg viewBox="0 0 300 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="as" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f28c4c" />
          <stop offset="1" stopColor="#fbd6a6" />
        </linearGradient>
      </defs>
      <rect width="300" height="160" fill="url(#as)" />
      <circle cx="230" cy="70" r="20" fill="#fff1d0" opacity="0.9" />
      <path d="M0 95 L30 95 L38 60 L90 60 L98 95 L170 95 L178 70 L240 70 L248 95 L300 95 L300 160 L0 160Z" fill="#c97349" />
      <path d="M0 125 L300 115 L300 160 L0 160Z" fill="#c99a6b" />
      <path d="M115 160 L140 118 L160 118 L185 160Z" fill="#9a7350" />
      <path d="M190 140 L230 140 L230 124Z" fill="#3a3d42" />
      <path d="M190 140 L230 124 L230 140Z" fill="#FFB81C" opacity="0.8" />
    </svg>
  );
}

export default function EnvironmentSelect() {
  const envId = useStore((s) => s.envId);
  const setEnv = useStore((s) => s.setEnv);
  const setScreen = useStore((s) => s.setScreen);
  const startRun = useStore((s) => s.startRun);
  const bike = getBike(useStore((s) => s.bikeId));
  const idx = ENVIRONMENTS.findIndex((e) => e.id === envId);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') setEnv(ENVIRONMENTS[(idx - 1 + ENVIRONMENTS.length) % ENVIRONMENTS.length].id);
      if (e.key === 'ArrowRight') setEnv(ENVIRONMENTS[(idx + 1) % ENVIRONMENTS.length].id);
      if (e.key === 'Enter') startRun();
      if (e.key === 'Escape') setScreen('bike');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, setEnv, startRun, setScreen]);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col">
      <div className="pointer-events-auto flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-8">
        <button className="btn-ghost glass-light rounded-lg px-4 py-2 text-sm font-semibold" onClick={() => setScreen('bike')}>
          ← Bikes
        </button>
        <div className="hidden sm:block text-xs font-bold uppercase tracking-[0.3em] text-white/60">Step 3 of 3 · Choose your track</div>
        <div className="w-20" />
      </div>

      <div className="flex-1" />

      <div className="pointer-events-auto px-4 pb-5 sm:px-10 sm:pb-8">
        <div className="grid gap-3 sm:gap-4 sm:grid-cols-3">
          {ENVIRONMENTS.map((env) => {
            const active = env.id === envId;
            return (
              <button
                key={env.id}
                onClick={() => {
                  sfx.click();
                  setEnv(env.id);
                }}
                className={`group overflow-hidden rounded-2xl text-left transition-all ${
                  active ? 'ring-2 ring-brand shadow-[0_14px_50px_-12px_rgba(226,35,26,0.75)] -translate-y-1' : 'ring-1 ring-white/10 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="relative h-20 sm:h-32 lg:h-40">
                  <Illustration id={env.id} />
                  <div className="absolute right-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.15em]">{env.difficulty}</div>
                </div>
                <div className="glass p-3 sm:p-4 border-0 rounded-none">
                  <div className="font-display text-xl sm:text-2xl">{env.name}</div>
                  <div className="mt-1 hidden sm:block text-sm text-white/65">{env.blurb}</div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-sm text-white/60">
            Riding: <span className="font-semibold text-white">{bikeTitle(bike)}</span>
          </div>
          <button
            className="btn-primary w-full sm:w-auto rounded-xl px-10 py-4 font-display text-xl"
            onClick={() => {
              sfx.unlock();
              sfx.click();
              startRun();
            }}
          >
            Start Ride
          </button>
        </div>
      </div>
    </div>
  );
}
