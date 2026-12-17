'use client';
import { useEffect, useState } from 'react';
import { game } from '@/lib/gameState';
import { useStore } from '@/lib/store';
import { unlockAudio } from '@/lib/audio';
import { getBike, bikeTitle } from '@/lib/bikes';
import { getEnvironment } from '@/lib/environments';
import { getLevel } from '@/lib/levels';

const fmtTime = (s) => {
  const m = Math.floor(Math.max(0, s) / 60);
  const ss = Math.floor(Math.max(0, s) % 60);
  return `${m}:${ss.toString().padStart(2, '0')}`;
};
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.floor(m)} m`);

const Heart = ({ on }) => (
  <svg viewBox="0 0 24 24" className={`h-5 w-5 transition-all ${on ? 'text-brand scale-100' : 'text-white/20 scale-90'}`} fill="currentColor">
    <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2 0 3.5 1.1 4.3 2.4.8-1.3 2.3-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
  </svg>
);

const wrapDeg = (a) => {
  const d = ((((a * 180) / Math.PI) % 360) + 540) % 360 - 180;
  return d;
};

export default function HUD() {
  const [s, setS] = useState({ ...game });
  const setPaused = useStore((st) => st.setPaused);
  const muted = useStore((st) => st.muted);
  const toggleMute = useStore((st) => st.toggleMute);
  const cameraMode = useStore((st) => st.cameraMode);
  const toggleCamera = useStore((st) => st.toggleCamera);
  const mode = useStore((st) => st.mode);
  const bike = getBike(useStore((st) => st.bikeId));
  const env = getEnvironment(useStore((st) => st.envId));
  const level = mode === 'levels' ? getLevel(useStore((st) => st.levelId)) : null;

  useEffect(() => {
    let raf;
    let last = 0;
    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 66) return;
      last = t;
      setS({
        score: game.score,
        distance: game.distance,
        tokens: game.tokens,
        time: game.time,
        timeLeft: game.timeLeft,
        progress: game.progress || 0,
        checkpoint: game.checkpoint || 0,
        lives: game.lives,
        speed: game.speed,
        phase: game.phase,
        countdown: game.countdown,
        toast: game.toast,
        level: game.level,
        hitFlash: game.hitFlash,
        boosting: !!game.boosting,
        trick: game.trick ? { ...game.trick } : null,
        grounded: game.grounded,
      });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const kmh = Math.round(s.speed * 2.4);
  const speedPct = Math.min(100, (s.speed / 50) * 100);
  const count = Math.ceil(s.countdown);
  const toastFresh = s.toast && performance.now() - s.toast.t < 1400;
  const toastColor = { bad: 'text-brand', good: 'text-gold', warn: 'text-[#d9a066]', go: 'text-white', info: 'text-white', cp: 'text-[#9fb4ff]' }[s.toast?.kind || 'info'];
  const lowTime = level && s.timeLeft <= 10 && s.phase === 'running';
  const vignette = Math.min(0.55, Math.max(0, (s.speed - 16) / 40)) + (s.boosting ? 0.12 : 0);
  const trickOn = level?.tricks && s.trick?.active && !s.grounded;
  const yawOff = trickOn ? wrapDeg(s.trick.yaw) : 0;
  const pitchOff = trickOn ? wrapDeg(s.trick.pitch) : 0;
  const aligned = Math.abs(yawOff) < 34 && Math.abs(pitchOff) < 40;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      {/* speed vignette */}
      <div className="absolute inset-0 transition-opacity duration-300" style={{ opacity: vignette, background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.65) 100%)' }} />
      {/* crash flash */}
      <div className="absolute inset-0 transition-opacity" style={{ opacity: s.hitFlash, background: 'radial-gradient(ellipse at center, transparent 40%, rgba(226,35,26,0.55) 100%)' }} />

      {/* top bar */}
      <div className="flex items-start justify-between gap-2 p-3 sm:p-5">
        <div className="glass rounded-2xl px-4 py-3 sm:px-5">
          <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/50">Score</div>
          <div className="font-display text-3xl sm:text-4xl tabular-nums leading-none mt-0.5">{Math.floor(s.score).toLocaleString('en-IN')}</div>
          <div className="mt-2 flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <Heart key={i} on={i < s.lives} />
            ))}
          </div>
        </div>

        {level ? (
          <div className="hidden xl:flex flex-1 max-w-sm flex-col items-center gap-1.5 pt-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/80 drop-shadow">
              Level {level.order} · {level.name}
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-black/40 ring-1 ring-white/15">
              <div className="h-full rounded-full bg-gradient-to-r from-[#5b7bff] via-[#b44dff] to-gold" style={{ width: `${s.progress * 100}%` }} />
              {level.checkpoints.map((d, i) => (
                <div key={d} className={`absolute top-0 h-full w-1 ${i < s.checkpoint ? 'bg-[#5dff8a]' : 'bg-white/70'}`} style={{ left: `${(d / level.length) * 100}%` }} />
              ))}
            </div>
            <div className="flex w-full justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">
              <span>{Math.floor(s.progress * 100)}% complete</span>
              <span>
                CP {s.checkpoint}/{level.checkpoints.length}
              </span>
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex flex-col items-center gap-1 pt-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/70 drop-shadow">{env.name}</div>
            <div className="rounded-full bg-black/35 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/80">
              Level {s.level || 1} · {bikeTitle(bike)}
            </div>
          </div>
        )}

        <div className="flex items-start gap-2">
          <div className="glass rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6 text-right whitespace-nowrap">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">Tokens</div>
              <div className="font-display text-base sm:text-2xl text-gold tabular-nums flex items-center justify-end gap-1">
                <span className="inline-block h-3 w-3 rotate-45 rounded-[3px] bg-gold shadow-[0_0_10px_#ffb81c]" />
                {s.tokens}
              </div>
            </div>
            <div className="hidden sm:block">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">Distance</div>
              <div className="font-display text-base sm:text-2xl tabular-nums">{fmtDist(s.distance)}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">{level ? 'Time left' : 'Time'}</div>
              <div className={`font-display text-base sm:text-2xl tabular-nums ${lowTime ? 'text-brand animate-pulse' : ''}`}>{fmtTime(level ? s.timeLeft : s.time)}</div>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              className="pointer-events-auto glass btn-ghost flex h-12 w-12 flex-col items-center justify-center rounded-2xl text-[9px] font-black uppercase"
              onClick={toggleCamera}
              aria-label={cameraMode === 'fp' ? 'Switch to wide view (C)' : 'Switch to zoom view (C)'}
              title={cameraMode === 'fp' ? 'Switch to wide view (C)' : 'Switch to zoom view (C)'}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              {cameraMode === 'fp' ? 'Zoom' : 'Wide'}
            </button>
            <button
              className="pointer-events-auto glass btn-ghost hidden sm:flex h-12 w-12 items-center justify-center rounded-2xl"
              onClick={() => {
                unlockAudio();
                toggleMute();
              }}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5 6 9H2v6h4l5 4V5z" />
                {muted ? <path d="m23 9-6 6M17 9l6 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />}
              </svg>
            </button>
            <button className="pointer-events-auto glass btn-ghost h-12 w-12 rounded-2xl text-lg font-bold" onClick={() => setPaused(true)} aria-label="Pause">
              ❚❚
            </button>
          </div>
        </div>
      </div>

      {/* mobile progress strip */}
      {level && (
        <div className="xl:hidden absolute left-1/2 -translate-x-1/2 w-[min(60vw,420px)] top-[104px] sm:top-[112px] h-2 overflow-hidden rounded-full bg-black/40 ring-1 ring-white/15">
          <div className="h-full bg-gradient-to-r from-[#5b7bff] via-[#b44dff] to-gold" style={{ width: `${s.progress * 100}%` }} />
        </div>
      )}

      {/* speedometer */}
      <div className={`absolute bottom-32 w-56 ${cameraMode === 'fp' ? 'sm:bottom-6 sm:right-6 sm:w-60' : 'sm:bottom-6 left-1/2 -translate-x-1/2 sm:w-72'} ${cameraMode === 'fp' ? 'left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0' : ''} [@media(pointer:coarse)]:!bottom-32 [@media(pointer:coarse)]:!left-1/2 [@media(pointer:coarse)]:!right-auto [@media(pointer:coarse)]:!-translate-x-1/2 [@media(pointer:coarse)_and_(max-height:500px)]:!bottom-24`}>
        <div className="flex items-end justify-center gap-1">
          <span className="font-display text-4xl sm:text-5xl tabular-nums leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">{kmh}</span>
          <span className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-white/70">km/h</span>
        </div>
        <div className={`mt-1 text-center text-[10px] font-black uppercase tracking-[0.35em] transition-opacity ${s.boosting ? 'opacity-100 text-gold' : 'opacity-0'}`}>Sprint</div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/35">
          <div className={`h-full rounded-full bg-gradient-to-r from-gold via-[#ff6a13] to-brand transition-[width] duration-100 ${s.boosting ? 'shadow-[0_0_14px_#ffb81c]' : ''}`} style={{ width: `${speedPct}%` }} />
        </div>
      </div>

      {/* BMX trick / landing balance meter */}
      {trickOn && (
        <div className="absolute left-1/2 top-[30%] -translate-x-1/2 text-center">
          <div className="font-display text-3xl text-white drop-shadow">
            {Math.round(Math.abs((s.trick.yaw * 180) / Math.PI))}° {Math.abs(s.trick.pitch) > 0.5 ? '· FLIP' : ''}
          </div>
          <div className="mx-auto mt-2 h-3 w-56 rounded-full bg-black/45 ring-1 ring-white/20 relative">
            <div className="absolute left-1/2 top-0 h-full w-10 -translate-x-1/2 rounded-full bg-[#5dff8a]/35" />
            <div className={`absolute top-1/2 h-4 w-1.5 -translate-y-1/2 rounded-full ${aligned ? 'bg-[#5dff8a]' : 'bg-brand'}`} style={{ left: `${50 + (yawOff / 180) * 50}%` }} />
          </div>
          <div className={`mt-1 text-[11px] font-black uppercase tracking-[0.25em] ${aligned ? 'text-[#5dff8a]' : 'text-brand'}`}>{aligned ? 'Ready to land' : 'Line it up!'}</div>
        </div>
      )}

      {/* countdown */}
      {s.phase === 'countdown' && count > 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div key={count} className="anim-pop font-display text-[9rem] sm:text-[12rem] leading-none text-white drop-shadow-[0_8px_40px_rgba(0,0,0,0.5)]">
            {count}
          </div>
          <div className="mt-2 text-sm font-bold uppercase tracking-[0.3em] text-white/80 drop-shadow">{level ? level.name : 'Get ready'}</div>
        </div>
      )}

      {/* how to get moving */}
      {s.phase === 'running' && s.speed < 1.5 && (
        <div className="absolute left-1/2 top-[38%] -translate-x-1/2 rounded-2xl glass px-5 py-3 text-center anim-pop">
          <div className="font-display text-2xl text-gold">Hold to pedal</div>
          <div className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/70">↑ / W or the PEDAL button · ↓ to brake</div>
        </div>
      )}

      {/* toast */}
      {toastFresh && (
        <div key={s.toast.t} className={`anim-toast absolute left-1/2 top-[22%] font-display text-3xl sm:text-5xl ${toastColor} drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)] whitespace-nowrap`}>
          {s.toast.text}
        </div>
      )}
    </div>
  );
}
