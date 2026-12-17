'use client';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { BIKES, getBike, TYPE_LABELS } from '@/lib/bikes';
import { levelForType } from '@/lib/levels';
import { BRAND } from '@/lib/brand';
import { sfx } from '@/lib/audio';

function ProductPhoto({ bike, className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [bike.image]);
  if (bike.image && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={bike.image} alt={`${bike.brand} ${bike.name}`} className={`object-contain ${className}`} onError={() => setFailed(true)} draggable={false} />
    );
  }
  // Placeholder until the official product photo is added to /public/bikes/
  return (
    <div className={`flex flex-col items-center justify-center text-center ${className}`}>
      <svg viewBox="0 0 120 64" className="h-10 w-20 opacity-60" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="26" cy="42" r="18" />
        <circle cx="94" cy="42" r="18" />
        <path d="M26 42 L48 18 L80 18 L94 42 M48 18 L60 42 L80 18 M60 42 L26 42 M44 10 L52 10 M80 18 L76 8 L84 8" />
      </svg>
      {BRAND.showAssetHints && <div className="mt-1 text-[9px] leading-tight text-white/45">Add photo:<br />{bike.image}</div>}
    </div>
  );
}

const Stat = ({ label, value }) => (
  <div className="flex items-center gap-3">
    <div className="w-20 text-xs uppercase tracking-[0.15em] text-white/55">{label}</div>
    <div className="flex flex-1 gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= value ? 'bg-brand' : 'bg-white/15'}`} />
      ))}
    </div>
  </div>
);

export default function BikeSelect() {
  const bikeId = useStore((s) => s.bikeId);
  const setBike = useStore((s) => s.setBike);
  const setScreen = useStore((s) => s.setScreen);
  const bike = getBike(bikeId);
  const idx = BIKES.findIndex((b) => b.id === bikeId);
  const mode = useStore((s) => s.mode);
  const setLevel = useStore((s) => s.setLevel);
  const goNext = () => {
    if (mode === 'levels') {
      const lvl = levelForType(getBike(useStore.getState().bikeId).type);
      setLevel(lvl.id);
      setScreen('levels');
    } else setScreen('env');
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') setBike(BIKES[(idx - 1 + BIKES.length) % BIKES.length].id);
      if (e.key === 'ArrowRight') setBike(BIKES[(idx + 1) % BIKES.length].id);
      if (e.key === 'Enter') goNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, setBike, setScreen, mode]);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col">
      {/* header */}
      <div className="pointer-events-auto flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-8">
        <button className="btn-ghost glass-light rounded-lg px-4 py-2 text-sm font-semibold" onClick={() => setScreen('rider')}>
          ← Rider
        </button>
        <div className="hidden sm:block text-xs font-bold uppercase tracking-[0.3em] text-white/60">Step 2 of 3 · Choose your ride</div>
        <div className="w-20" />
      </div>

      {/* info panel */}
      <div className="flex-1 min-h-0 flex items-start md:items-center px-5 sm:px-10 py-3">
        <div key={bike.id} className="pointer-events-auto glass anim-rise hidden md:block w-[330px] rounded-2xl p-5 max-h-full overflow-y-auto scrollbar-none">
          <div className="rounded-xl bg-gradient-to-b from-white to-[#e9ebef] p-2 mb-4 [@media(max-height:720px)]:hidden">
            <ProductPhoto bike={bike} className="h-28 [@media(min-height:900px)]:h-36 w-full text-ink/50" />
          </div>
          <div className="text-xs font-bold uppercase tracking-[0.25em] text-brand">{[bike.brand, bike.series].filter(Boolean).join(' · ')}</div>
          <div className="font-display text-5xl leading-none mt-1">{bike.name}</div>
          {mode === 'levels' && (
            <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-gold">
              {TYPE_LABELS[bike.type]} → {levelForType(bike.type).name}
            </div>
          )}
          <div className="mt-2 text-sm text-white/60">{bike.category}</div>
          <ul className="mt-4 space-y-1.5 text-sm text-white/80 [@media(max-height:640px)]:hidden">
            {bike.highlights.map((h) => (
              <li key={h} className="flex gap-2">
                <span className="text-brand">▸</span>
                {h}
              </li>
            ))}
          </ul>
          <div className="mt-4 text-xs text-white/50">
            Colourway: <span className="text-white/80">{bike.colourway}</span>
          </div>
          <div className="mt-4 space-y-2 border-t border-white/10 pt-3 [@media(max-height:700px)]:hidden">
            <div className="mb-1 text-[10px] uppercase tracking-[0.2em] text-white/40">In-game handling</div>
            <Stat label="Speed" value={bike.stats.speed} />
            <Stat label="Control" value={bike.stats.handling} />
            <Stat label="Jump" value={bike.stats.jump} />
          </div>
          {BRAND.showAssetHints && !bike.model && (
            <div className="mt-4 [@media(max-height:860px)]:hidden rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-[11px] text-gold/90">
              3D view is a temporary stand-in matched to the photo. Add the official GLB in <code>lib/bikes.js</code> to show the real model.
            </div>
          )}
        </div>
      </div>

      {/* carousel + CTA */}
      <div className="pointer-events-auto px-4 pb-5 sm:px-10 sm:pb-8">
        <div className="md:hidden mb-3 text-center anim-rise" key={'m' + bike.id}>
          <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-brand">{[bike.brand, bike.series].filter(Boolean).join(' · ')}</div>
          <div className="font-display text-4xl leading-none">{bike.name}</div>
          <div className="text-xs text-white/60 mt-1">{bike.category}</div>
        </div>
        <div className="flex flex-col lg:flex-row items-stretch lg:items-end gap-4">
          <div className="flex flex-1 gap-3 overflow-x-auto scrollbar-none pb-1">
            {BIKES.map((b) => {
              const active = b.id === bikeId;
              return (
                <button
                  key={b.id}
                  onClick={() => {
                    sfx.click();
                    setBike(b.id);
                  }}
                  className={`group relative shrink-0 w-36 sm:w-44 rounded-xl p-2.5 text-left transition-all ${
                    active ? 'bg-white/15 ring-2 ring-brand shadow-[0_10px_40px_-10px_rgba(226,35,26,0.7)]' : 'glass-light hover:bg-white/12'
                  }`}
                >
                  <div className="rounded-lg bg-gradient-to-b from-white to-[#e6e8ec] p-1"><ProductPhoto bike={b} className="h-16 sm:h-20 w-full text-ink/50" /></div>
                  <div className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">{[b.brand, b.series].filter(Boolean).join(' · ')}</div>
                  <div className="font-display text-lg leading-tight">{b.name}</div>
                  {active && <div className="absolute right-3.5 top-3.5 h-2 w-2 rounded-full bg-brand" />}
                  <div className="absolute left-3.5 top-3.5 rounded bg-ink/80 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-gold">{TYPE_LABELS[b.type]}</div>
                </button>
              );
            })}
          </div>
          <button
            className="btn-primary shrink-0 rounded-xl px-8 py-4 font-display text-xl"
            onClick={() => {
              sfx.click();
              goNext();
            }}
          >
            {mode === 'levels' ? 'Choose Level →' : 'Choose Track →'}
          </button>
        </div>
      </div>
    </div>
  );
}
