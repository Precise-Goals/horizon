import React from 'react';
import { cn } from '../../lib/utils';

export type PageArtKind = 'graph' | 'pulse' | 'steps' | 'chain' | 'tiers' | 'code' | 'layers' | 'paper';

const box = (x: number, y: number, w: number, h: number, on = false) => (
  <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="6" fill={on ? '#fff' : 'rgba(255,255,255,.1)'} />
);
const dot = (x: number, y: number, r = 9, on = false) => (
  <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={on ? '#fff' : '#0047AB'} />
);

const ART: Record<PageArtKind, React.ReactNode> = {
  graph: (
    <>
      <path d="M50 90 140 40M50 90 140 140M140 40 230 40M140 40 230 100M140 140 230 100M140 140 230 160M230 40 330 90M230 100 330 90M230 160 330 90" />
      {dot(50, 90, 16, true)}
      {[[140, 40], [140, 140], [230, 40], [230, 100], [230, 160]].map(([x, y]) => dot(x, y, 11))}
      {dot(330, 90, 14)}
    </>
  ),
  pulse: (
    <>
      <path d="M0 45H380M0 90H380M0 135H380" strokeOpacity=".3" />
      <path d="M0 110h60l14-22 18 34 20-60 16 44h50l16-78 22 128 18-66h40l14-18 16 30h76" strokeWidth="3" />
      {dot(200, 28, 6, true)}
    </>
  ),
  steps: (
    <>
      <path d="M20 172h70v-34h70v-34h70V70h70V36h70" strokeWidth="3" />
      {[[55, 154], [125, 120], [195, 86]].map(([x, y]) => dot(x, y, 10, true))}
      {[[265, 52], [335, 18]].map(([x, y]) => dot(x, y, 10))}
    </>
  ),
  chain: (
    <>
      <path d="M90 65h30M190 65h30M290 65h30M55 95v30h100V95M155 95v45h100V95M255 95v30h100V95" />
      {[20, 120, 220, 320].map((x, i) => box(x, 35, 70, 60, i === 3))}
      {[20, 120, 220].map((x) => (
        <path key={x} d={`M${x + 14} 55h42M${x + 14} 67h28M${x + 14} 79h36`} strokeOpacity=".7" />
      ))}
    </>
  ),
  tiers: (
    <>
      <path d="M10 165h360" />
      {box(30, 125, 66, 40)}
      {box(116, 90, 66, 75, true)}
      {box(202, 50, 66, 115)}
      {box(288, 14, 66, 151)}
    </>
  ),
  code: (
    <>
      {box(30, 14, 320, 152)}
      <path d="M30 42h320M70 72l-18 16 18 16M100 72h90M100 88h140M100 104h60M70 128h170M70 144h110" />
      {[46, 62, 78].map((x) => dot(x, 28, 4, true))}
    </>
  ),
  layers: (
    <>
      {[130, 95, 60].map((y) => (
        <path key={y} d={`M190 ${y - 36}l130 42-130 42-130-42z`} fill="#0047AB" />
      ))}
      <path d="M190 24l130 42-130 42-130-42z" fill="rgba(255,255,255,.9)" />
    </>
  ),
  paper: (
    <>
      {box(120, 10, 130, 160)}
      {box(150, 24, 130, 160, true)}
      <path d="M168 56h94M168 74h94M168 92h60M168 116h94M168 134h70" stroke="#0047AB" />
      <path d="M20 90h90M300 90h70M320 70l20 20-20 20" />
    </>
  ),
};

export const PageArt: React.FC<{ kind: PageArtKind; className?: string }> = ({ kind, className }) => (
  <svg viewBox="0 0 380 180" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true" className={cn('pointer-events-none', className)}>
    {ART[kind]}
  </svg>
);
