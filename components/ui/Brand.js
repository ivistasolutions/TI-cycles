'use client';
import { useState } from 'react';
import { BRAND } from '@/lib/brand';

// Official logo if /public/brand/ti-cycles-logo.png exists, otherwise a text wordmark.
export function Wordmark({ size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);
  const h = size === 'lg' ? 'h-14' : size === 'sm' ? 'h-7' : 'h-10';
  const text = size === 'lg' ? 'text-3xl px-4 py-1.5' : size === 'sm' ? 'text-sm px-2 py-0.5' : 'text-xl px-3 py-1';
  if (BRAND.logo && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={BRAND.logo} alt={BRAND.title} className={`${h} w-auto object-contain ${className}`} onError={() => setFailed(true)} />
    );
  }
  return (
    <div className={`inline-flex items-center skew-tag bg-brand ${text} ${className}`}>
      <span className="font-display text-white tracking-tight">{BRAND.title}</span>
    </div>
  );
}

export function GameTitle({ compact = false }) {
  return (
    <div className="leading-none">
      <div className={`font-display ${compact ? 'text-4xl' : 'text-6xl sm:text-7xl lg:text-8xl'} text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.45)]`}>
        {BRAND.title}
      </div>
      <div className={`font-display ${compact ? 'text-2xl' : 'text-4xl sm:text-5xl lg:text-6xl'} mt-1 bg-gradient-to-r from-brand via-[#ff5a3c] to-gold bg-clip-text text-transparent pr-3`}>
        {BRAND.subtitle}
      </div>
    </div>
  );
}
