'use client';
// Step 1: pick a rider. The live 3D rider (on the selected bike) turns on the showroom turntable
// behind this panel; the cards show each rider's kit, skin tone and helmet as a portrait badge.
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { RIDERS, getRider } from '@/lib/riders';
import { sfx } from '@/lib/audio';

// small illustrated portrait: helmet, face (skin tone), beard / ponytail, kit with accent stripe
function Portrait({ r, className = '' }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`bg-${r.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={r.kitAccent} stopOpacity="0.55" />
          <stop offset="1" stopColor="#0b0d12" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <rect width="80" height="80" rx="12" fill={`url(#bg-${r.id})`} />
      {r.ponytail && <path d="M52 30 C64 34 66 48 60 58 C58 50 55 42 50 38 Z" fill={r.hair} />}
      {/* shoulders / jersey */}
      <path d="M12 80 C14 62 26 56 40 56 C54 56 66 62 68 80 Z" fill={r.kitBase} />
      <path d="M14 80 C16 68 22 62 30 59 L34 66 C26 69 22 74 21 80 Z" fill={r.kitAccent} />
      <path d="M66 80 C64 68 58 62 50 59 L46 66 C54 69 58 74 59 80 Z" fill={r.kitAccent} />
      {/* neck + face */}
      <rect x="34" y="46" width="12" height="12" rx="4" fill={r.skin} />
      <ellipse cx="40" cy="37" rx="13" ry="15" fill={r.skin} />
      {r.beard > 0.5 && <path d="M28 38 C29 50 34 54 40 54 C46 54 51 50 52 38 C49 44 45 46 40 46 C35 46 31 44 28 38 Z" fill={r.beardColor || r.hair} />}
      {r.beard > 0 && r.beard <= 0.5 && <path d="M29 40 C31 50 35 53 40 53 C45 53 49 50 51 40 C48 45 44 47 40 47 C36 47 32 45 29 40 Z" fill={r.hair} opacity="0.35" />}
      {/* eyes */}
      <ellipse cx="35" cy="37" rx="1.6" ry="1.2" fill="#140d0a" />
      <ellipse cx="45" cy="37" rx="1.6" ry="1.2" fill="#140d0a" />
      {/* helmet */}
      <path d="M24 33 C24 18 34 13 40 13 C50 13 57 19 57 32 C50 29 32 28 24 33 Z" fill={r.helmet} stroke="#000" strokeOpacity="0.25" />
      <path d="M33 17 L35 27 M40 15 L40 27 M47 17 L45 27" stroke="#000" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const Swatch = ({ color, label }) => (
  <div className="flex items-center gap-2">
    <span className="h-4 w-4 rounded-full ring-1 ring-white/25" style={{ background: color }} />
    <span className="text-xs text-white/65">{label}</span>
  </div>
);

export default function RiderSelect() {
  const riderId = useStore((s) => s.riderId);
  const setRider = useStore((s) => s.setRider);
  const setScreen = useStore((s) => s.setScreen);
  const rider = getRider(riderId);
  const idx = RIDERS.findIndex((r) => r.id === rider.id);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') setRider(RIDERS[(idx - 1 + RIDERS.length) % RIDERS.length].id);
      if (e.key === 'ArrowRight') setRider(RIDERS[(idx + 1) % RIDERS.length].id);
      if (e.key === 'Enter') setScreen('bike');
      if (e.key === 'Escape') setScreen('menu');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, setRider, setScreen]);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col">
      <div className="pointer-events-auto flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-8">
        <button className="btn-ghost glass-light rounded-lg px-4 py-2 text-sm font-semibold" onClick={() => setScreen('menu')}>
          ← Menu
        </button>
        <div className="hidden sm:block text-xs font-bold uppercase tracking-[0.3em] text-white/60">Step 1 of 3 · Choose your rider</div>
        <div className="w-20" />
      </div>

      <div className="flex-1 min-h-0 flex items-start md:items-center px-5 sm:px-10 py-3">
        <div key={rider.id} className="pointer-events-auto glass anim-rise hidden md:block w-[330px] rounded-2xl p-5 max-h-full overflow-y-auto scrollbar-none">
          <div className="flex items-center gap-4">
            <Portrait r={rider} className="h-20 w-20 shrink-0" />
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.25em]" style={{ color: rider.kitAccent }}>
                {rider.role}
              </div>
              <div className="font-display text-5xl leading-none mt-1">{rider.name}</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-white/75">{rider.blurb}</p>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
            <Swatch color={rider.kitAccent} label="Team kit" />
            <Swatch color={rider.helmet} label="Helmet" />
            <Swatch color={rider.skin} label="Skin tone" />
            <Swatch color={rider.shoes} label="Shoes" />
          </div>
          <div className="mt-4 text-[11px] text-white/45">Looks only — every rider handles the same, so pick your favourite. Seen in first and third person.</div>
        </div>
      </div>

      <div className="pointer-events-auto px-4 pb-5 sm:px-10 sm:pb-8">
        <div className="md:hidden mb-3 text-center anim-rise" key={'m' + rider.id}>
          <div className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: rider.kitAccent }}>
            {rider.role}
          </div>
          <div className="font-display text-4xl leading-none">{rider.name}</div>
        </div>
        <div className="flex flex-col lg:flex-row items-stretch lg:items-end gap-4">
          <div className="flex flex-1 gap-3 overflow-x-auto scrollbar-none pb-1">
            {RIDERS.map((r) => {
              const active = r.id === rider.id;
              return (
                <button
                  key={r.id}
                  onClick={() => {
                    sfx.click();
                    setRider(r.id);
                  }}
                  className={`relative shrink-0 w-32 sm:w-40 rounded-xl p-2.5 text-left transition-all ${active ? 'bg-white/15 ring-2 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.7)]' : 'glass-light hover:bg-white/12'}`}
                  style={active ? { '--tw-ring-color': r.kitAccent } : undefined}
                >
                  <Portrait r={r} className="h-16 w-16 sm:h-20 sm:w-20" />
                  <div className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">{r.role}</div>
                  <div className="font-display text-lg leading-tight">{r.name}</div>
                  {active && <div className="absolute right-3.5 top-3.5 h-2 w-2 rounded-full" style={{ background: r.kitAccent }} />}
                </button>
              );
            })}
          </div>
          <button
            className="btn-primary shrink-0 rounded-xl px-8 py-4 font-display text-xl"
            onClick={() => {
              sfx.click();
              setScreen('bike');
            }}
          >
            Choose Bike →
          </button>
        </div>
      </div>
    </div>
  );
}
