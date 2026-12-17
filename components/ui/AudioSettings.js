'use client';
import { useStore } from '@/lib/store';
import { sfx, unlockAudio } from '@/lib/audio';

const Icon = ({ muted }) =>
  muted ? (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="m23 9-6 6M17 9l6 6" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
    </svg>
  );

function Slider({ label, value, onChange, disabled }) {
  return (
    <label className={`block ${disabled ? 'opacity-40' : ''}`}>
      <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.15em] text-white/70">
        <span>{label}</span>
        <span className="tabular-nums text-white/50">{Math.round(value * 100)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#e2231a]"
      />
    </label>
  );
}

/** Mute button + popover with separate music / sound-effect volume. */
export function AudioButton({ className = '' }) {
  const muted = useStore((s) => s.muted);
  const toggleMute = useStore((s) => s.toggleMute);
  const showSettings = useStore((s) => s.showSettings);
  const setShowSettings = useStore((s) => s.setShowSettings);
  return (
    <div className={`relative flex items-center gap-2 ${className}`}>
      <button
        className="pointer-events-auto btn-ghost glass-light flex h-9 w-9 items-center justify-center rounded-lg"
        onClick={() => {
          unlockAudio();
          toggleMute();
        }}
        aria-label={muted ? 'Unmute' : 'Mute'}
        title={muted ? 'Unmute' : 'Mute'}
      >
        <Icon muted={muted} />
      </button>
      <button
        className="pointer-events-auto btn-ghost glass-light flex h-9 w-9 items-center justify-center rounded-lg"
        onClick={() => {
          unlockAudio();
          setShowSettings(!showSettings);
        }}
        aria-label="Sound settings"
        title="Sound settings"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
        </svg>
      </button>
      {showSettings && (
        <div className="pointer-events-auto absolute right-0 top-11 z-40">
          <AudioPanel onClose={() => setShowSettings(false)} />
        </div>
      )}
    </div>
  );
}

export function AudioPanel({ onClose, inline = false }) {
  const muted = useStore((s) => s.muted);
  const toggleMute = useStore((s) => s.toggleMute);
  const musicVolume = useStore((s) => s.musicVolume);
  const sfxVolume = useStore((s) => s.sfxVolume);
  const setMusicVolume = useStore((s) => s.setMusicVolume);
  const setSfxVolume = useStore((s) => s.setSfxVolume);
  return (
    <div className={`${inline ? '' : 'glass anim-pop w-64 shadow-2xl'} rounded-2xl p-4 text-left`}>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Sound</div>
        {onClose && (
          <button className="rounded px-1.5 text-white/60 hover:text-white" onClick={onClose} aria-label="Close sound settings">
            ✕
          </button>
        )}
      </div>
      <div className="space-y-4">
        <Slider label="Music" value={musicVolume} onChange={setMusicVolume} disabled={muted} />
        <Slider
          label="Sound effects"
          value={sfxVolume}
          onChange={(v) => {
            setSfxVolume(v);
            sfx.click();
          }}
          disabled={muted}
        />
        <button className="btn-ghost glass-light flex w-full items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold" onClick={toggleMute}>
          <Icon muted={muted} /> {muted ? 'Unmute all' : 'Mute all'}
        </button>
      </div>
    </div>
  );
}
