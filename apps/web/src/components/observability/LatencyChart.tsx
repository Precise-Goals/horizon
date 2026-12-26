import React from 'react';
import { Activity } from 'lucide-react';
import type { TelemetryPoint } from '../../lib/observability';
import { cn } from '../../lib/utils';
import { Badge } from '../common/Badge';
import { Card } from '../common/Card';

interface LatencyChartProps {
  className?: string;
  telemetryHistory: TelemetryPoint[];
  isFiring: boolean;
}

export const LatencyChart: React.FC<LatencyChartProps> = ({ className, telemetryHistory, isFiring }) => {
  const latestTelemetry = telemetryHistory[telemetryHistory.length - 1];
  return (
    <Card className={cn('p-5 border border-[#EADCC9] bg-white space-y-4', className)}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#1A1A1A] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0047AB]" />
            Latency
          </h3>
          <p className="text-xs text-[#6E6258]">Simulated, updated every 2 seconds</p>
        </div>
        <Badge status="info" className="font-mono text-xs font-semibold">
          {latestTelemetry.latencyMs} ms
        </Badge>
      </div>

      {/* SVG Wave Graph */}
      <div className="h-40 w-full bg-[#FAF3EA] rounded-2xl p-3 border border-[#E8DAC8] relative overflow-hidden flex flex-col justify-end">
        <svg className="w-full h-full overflow-visible" viewBox="0 0 600 120" preserveAspectRatio="none">
          <defs>
            <linearGradient id="waveGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isFiring ? '#DC2626' : '#0047AB'} stopOpacity="0.4" />
              <stop offset="100%" stopColor={isFiring ? '#DC2626' : '#0047AB'} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid guidelines */}
          <line x1="0" y1="30" x2="600" y2="30" stroke="#E5D7C5" strokeDasharray="3 3" />
          <line x1="0" y1="60" x2="600" y2="60" stroke="#E5D7C5" strokeDasharray="3 3" />
          <line x1="0" y1="90" x2="600" y2="90" stroke="#E5D7C5" strokeDasharray="3 3" />

          {/* Path line */}
          {(() => {
            const maxLatency = Math.max(...telemetryHistory.map((h) => h.latencyMs), 60);
            const points = telemetryHistory.map((pt, idx) => {
              const x = (idx / (telemetryHistory.length - 1)) * 600;
              const y = 110 - (pt.latencyMs / maxLatency) * 95;
              return `${x},${y}`;
            });
            const pathD = `M ${points[0]} L ${points.slice(1).join(' L ')}`;
            const fillD = `${pathD} L 600,120 L 0,120 Z`;

            return (
              <>
                <path d={fillD} fill="url(#waveGradient)" />
                <path
                  d={pathD}
                  fill="none"
                  stroke={isFiring ? '#DC2626' : '#0047AB'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            );
          })()}
        </svg>

        <div className="absolute top-2 left-3 text-xs font-mono text-[#6E6258] flex items-center gap-3">
          <span>Critical Threshold: 500ms</span>
          <span>Error Rate: {(latestTelemetry.errorRate * 100).toFixed(1)}%</span>
          <span>CPU: {latestTelemetry.cpuPercent}%</span>
        </div>
      </div>
    </Card>
  );
};
