'use client';
// On-screen controls in the style of the reference: big orange steering arrows on the
// left, pedal-shaped accelerate / brake buttons and a jump button on the right.
import { input } from '@/lib/gameState';

function Pad({ label, onDown, onUp, className = '', children }) {
  const down = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onDown();
  };
  const up = (e) => {
    e.preventDefault();
    onUp?.();
  };
  return (
    <button
      aria-label={label}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
      className={`pointer-events-auto flex items-center justify-center active:scale-90 transition-transform touch-none select-none ${className}`}
    >
      {children}
    </button>
  );
}

const hold = (k) => ({ onDown: () => (input[k] = true), onUp: () => (input[k] = false) });

const Arrow = ({ dir }) => (
  <svg viewBox="0 0 60 80" className="h-16 w-12 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
    <path d={dir === 'left' ? 'M54 6 L6 40 L54 74 Z' : 'M6 6 L54 40 L6 74 Z'} fill="#f59e1b" stroke="#7a3d00" strokeWidth="3" strokeLinejoin="round" />
    <path d={dir === 'left' ? 'M48 16 L18 40 L48 32 Z' : 'M12 16 L42 40 L12 32 Z'} fill="#ffd38a" opacity="0.6" />
  </svg>
);

// flat MTB pedal seen from above
const Pedal = ({ tint }) => (
  <svg viewBox="0 0 100 70" className="h-14 w-20 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
    <rect x="6" y="6" width="88" height="58" rx="12" fill="#1d1f24" stroke="#c9ccd2" strokeWidth="3" />
    <rect x="18" y="16" width="64" height="38" rx="6" fill="none" stroke="#c9ccd2" strokeWidth="3" />
    {[14, 30, 50, 70, 86].map((x) => (
      <g key={x} fill="#e8eaee">
        <circle cx={x} cy="12" r="2.6" />
        <circle cx={x} cy="58" r="2.6" />
      </g>
    ))}
    <rect x="44" y="28" width="12" height="14" rx="2" fill={tint} />
  </svg>
);

export default function TouchControls() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 pb-6 [@media(pointer:fine)_and_(min-width:768px)]:hidden">
      <div className="flex gap-2">
        <Pad label="Steer left" {...hold('left')} className="h-20 w-16">
          <Arrow dir="left" />
        </Pad>
        <Pad label="Steer right" {...hold('right')} className="h-20 w-16">
          <Arrow dir="right" />
        </Pad>
      </div>
      <div className="flex items-end gap-3">
        <div className="flex flex-col items-center gap-1">
          <Pad label="Jump" onDown={() => (input.jump = true)} className="h-14 w-14 rounded-full bg-brand/85 ring-2 ring-white/40 font-display text-xs text-white">
            JUMP
          </Pad>
        </div>
        <div className="flex flex-col items-center">
          <Pad label="Brake" {...hold('down')} className="h-16 w-20">
            <Pedal tint="#e2231a" />
          </Pad>
          <span className="text-[9px] font-black uppercase tracking-widest text-white/80 drop-shadow">Brake</span>
        </div>
        <div className="flex flex-col items-center">
          <Pad label="Accelerate" {...hold('up')} className="h-16 w-20">
            <Pedal tint="#5dff8a" />
          </Pad>
          <span className="text-[9px] font-black uppercase tracking-widest text-white/80 drop-shadow">Pedal</span>
        </div>
      </div>
    </div>
  );
}
