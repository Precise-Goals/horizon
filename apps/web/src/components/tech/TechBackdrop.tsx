import React from 'react';
import { cn } from '../../lib/utils';

const TRACES = [
  'M0 60H70L110 100V210L80 240V330',
  'M0 90H50L84 124V196L40 240V420L90 470V560',
  'M0 300H22L62 340V500L30 532V640',
  'M0 700H60L110 650V600',
  'M0 740H78L124 694V540',
  'M0 860H40L96 804V760',
];
const PADS = [[80, 330], [90, 560], [30, 640], [110, 600], [124, 540], [96, 760]];

const Rail: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 140 900" preserveAspectRatio="xMinYMid slice" className={cn('absolute inset-y-0 h-full', className)}>
    {Array.from({ length: 45 }, (_, i) => (
      <path key={i} d={`M0 ${i * 20 + 10}h${i % 5 ? 6 : 14}`} stroke="#1A1A1A" strokeOpacity=".35" />
    ))}
    <g fill="none" stroke="#0047AB" strokeOpacity=".45" strokeWidth="1.5">
      {TRACES.map((d) => (
        <path key={d} d={d} />
      ))}
      {PADS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="#FFF8F0" />
      ))}
    </g>
    {PADS.map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill="#0047AB" />
    ))}
  </svg>
);

/** Decoration for the page background and side margins. The rails only show where the margins are wide enough. */
export const TechBackdrop: React.FC<{ className?: string }> = ({ className }) => (
  <div aria-hidden="true" className={cn('tech-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden', className)}>
    <div className="tech-dots absolute inset-0" />
    <Rail className="left-0 hidden w-[calc((100vw-76rem)/2)] min-[1400px]:block" />
    <Rail className="right-0 hidden w-[calc((100vw-76rem)/2)] -scale-x-100 min-[1400px]:block" />
  </div>
);
