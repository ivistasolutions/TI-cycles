'use client';
import { useStore } from '@/lib/store';

const Key = ({ children, wide }) => (
  <kbd className={`inline-flex h-9 ${wide ? 'min-w-24' : 'min-w-9'} items-center justify-center rounded-lg border border-white/20 bg-white/10 px-2 text-sm font-bold text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.35)]`}>
    {children}
  </kbd>
);

const Row = ({ keys, label }) => (
  <div className="flex items-center justify-between gap-4 py-2">
    <div className="flex gap-1.5">{keys}</div>
    <div className="text-sm text-white/75 text-right">{label}</div>
  </div>
);

export default function HowToPlay() {
  const setShowHowTo = useStore((s) => s.setShowHowTo);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4" onClick={() => setShowHowTo(false)}>
      <div className="glass anim-pop w-full max-w-2xl rounded-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto scrollbar-none" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <h2 className="font-display text-3xl">How to Play</h2>
          <button className="btn-ghost rounded-lg px-3 py-1 text-white/70" onClick={() => setShowHowTo(false)} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="mt-2 text-white/70">Ride as far as you can. Collect energy tokens, dodge obstacles, and survive as the pace builds.</p>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-brand">Keyboard</div>
            <Row keys={<><Key>←</Key><Key>→</Key></>} label="Steer left / right" />
            <Row keys={<Key>↑</Key>} label="Hold to pedal (keep holding to sprint)" />
            <Row keys={<Key>↓</Key>} label="Brake · let go of both to freewheel" />
            <Row keys={<Key wide>Space</Key>} label="Jump" />
            <Row keys={<Key>C</Key>} label="Wide view / zoom view (over the bars)" />
            <Row keys={<><Key>P</Key><Key>Esc</Key></>} label="Pause" />
            <div className="mt-1 text-xs text-white/45">WASD works too.</div>
          </div>
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-brand">Touch</div>
            <p className="text-sm text-white/75">On phones and tablets, use the on-screen buttons: steer with ◀ ▶ on the left; hold Boost to sprint, Brake to slow down, and Jump on the right.</p>
            <div className="mt-5 mb-2 text-xs font-bold uppercase tracking-[0.2em] text-brand">Scoring</div>
            <ul className="space-y-1.5 text-sm text-white/75">
              <li>
                <span className="text-gold font-bold">+1</span> per metre ridden
              </li>
              <li>
                <span className="text-gold font-bold">+25</span> per energy token
              </li>
              <li>
                <span className="text-gold font-bold">+50</span> for big air off a ramp
              </li>
              <li>You have 3 lives. Each crash costs one.</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 rounded-xl bg-white/5 p-4 text-sm text-white/75">
          <span className="font-bold text-white">Career levels:</span> each bike type has its own level: MTB → Mountain Adventure, Road → City Speed, Hybrid → Nature Explorer, BMX → Extreme
          Stunts. Reach the finish before the clock runs out. Glowing checkpoints add time, and corners push you wide, so steer through them. All levels are open, so pick any one.
          On the BMX level, use ←/→ in the air to spin and ↓ to backflip, then line up before you land.
        </div>
        <div className="mt-3 rounded-xl bg-white/5 p-4 text-sm text-white/75">
          <span className="font-bold text-white">Tip:</span> cones, logs and potholes can be jumped. Barriers, cars, rocks, fences and barrels must be steered around. Mud
          slows you down, and ramps launch you into the air.
        </div>

        <button className="btn-primary mt-6 w-full rounded-xl py-3 font-display text-lg" onClick={() => setShowHowTo(false)}>
          Got it
        </button>
      </div>
    </div>
  );
}
