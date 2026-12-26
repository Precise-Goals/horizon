import React from 'react';
import { Server } from 'lucide-react';
import type { ServiceProbe } from '../../lib/observability';
import { cn } from '../../lib/utils';
import { Card } from '../common/Card';

interface ProbeTableProps {
  className?: string;
  services: ServiceProbe[];
  onFail: (nodeId: string) => void;
}

export const ProbeTable: React.FC<ProbeTableProps> = ({ className, services, onFail }) => {
  return (
    <Card className={cn('p-5 border border-[#EADCC9] bg-white space-y-3', className)}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#1A1A1A] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#0047AB]" />
            Service probes
          </h3>
          <p className="text-xs text-[#6E6258]">{services.length} simulated services, each with its own health check</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-sans">
          <thead>
            <tr className="border-b border-[#EADCC9] text-[#6E6258] text-xs font-mono">
              <th className="py-2 px-3">Service</th>
              <th className="py-2 px-3">Type</th>
              <th className="py-2 px-3">Latency</th>
              <th className="py-2 px-3">Misses</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3 text-right">Drill</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2E7DC]">
            {services.map((svc) => (
              <tr key={svc.id} className="hover:bg-[#FAF3EA]/60 transition-colors">
                <td className="py-2.5 px-3 font-semibold text-[#1A1A1A]">{svc.name}</td>
                <td className="py-2.5 px-3 font-mono text-xs text-[#6E6258]">{svc.type}</td>
                <td className="py-2.5 px-3 font-mono text-xs font-semibold">{svc.latencyMs.toFixed(1)}ms</td>
                <td className="py-2.5 px-3 font-mono text-xs">
                  <span className={svc.consecutiveMisses > 0 ? 'text-red-600 font-semibold' : 'text-stone-600'}>
                    {svc.consecutiveMisses}/3
                  </span>
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-xs font-mono font-semibold',
                      svc.status === 'healthy'
                        ? 'bg-emerald-100 text-emerald-800'
                        : svc.status === 'degraded'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800 animate-pulse'
                    )}
                  >
                    {svc.status.toUpperCase()}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <button
                    onClick={() => onFail(svc.id)}
                    className="px-2 py-1 rounded-md text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer"
                  >
                    Kill
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
