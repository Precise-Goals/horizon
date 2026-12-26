import React from 'react';
import { cn } from '../../lib/utils';

/** Bus-line divider between page sections. */
export const TechDivider: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 1200 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={cn('pointer-events-none h-10 w-full', className)}>
    <g fill="none" stroke="#0047AB" strokeOpacity=".5" strokeWidth="1.5">
      <path d="M0 20H440L456 8H560M0 26H452L468 14H560M1200 20H760L744 32H640M1200 26H772L756 38H640" />
      <circle cx="600" cy="20" r="14" />
      <path d="M560 11H586M640 32H612" />
    </g>
    <circle cx="600" cy="20" r="5" fill="#0047AB" />
  </svg>
);
