'use client';
import { BRAND } from '@/lib/brand';

export default function LoadingScreen({ progress = 0, static: isStatic = false, fading = false }) {
  const pct = Math.round(isStatic ? 8 : progress);
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink transition-opacity duration-700 ${fading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      style={{ background: 'radial-gradient(1200px 600px at 50% 40%, rgba(226,35,26,0.22), transparent 60%), #0b0d12' }}
    >
      <div className="flex flex-col items-center gap-6 px-6 text-center">
        <div className="skew-tag bg-brand px-5 py-2">
          <span className="font-display text-4xl sm:text-5xl text-white">{BRAND.title}</span>
        </div>
        <div className="font-display text-2xl sm:text-3xl text-white/90 tracking-wide">{BRAND.subtitle}</div>
        <div className="text-sm sm:text-base text-white/60">{BRAND.tagline}</div>

        <div className="mt-6 w-72 sm:w-96">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div className="loading-bar h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${Math.max(6, pct)}%` }} />
          </div>
          <div className="mt-3 flex justify-between text-xs uppercase tracking-[0.2em] text-white/50">
            <span>Preparing your ride</span>
            <span>{pct}%</span>
          </div>
        </div>
      </div>
      <div className="absolute bottom-6 text-[11px] uppercase tracking-[0.25em] text-white/35">{BRAND.company}</div>
    </div>
  );
}
