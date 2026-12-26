import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Flame, RotateCcw } from 'lucide-react';
import type { PipelineValidationResult } from '../../engine/customDagPipeline';
import type { DeploymentProgress } from '../../engine/pipelineDeployer';
import type { ServiceProbe } from '../../lib/observability';
import { cn } from '../../lib/utils';

interface FailureCardsProps {
  className?: string;
  pipelineValidation: PipelineValidationResult;
  deployProgress: DeploymentProgress | null;
  services: ServiceProbe[];
  activeDrill: string;
  onFail: (nodeId: string) => void;
}

export const FailureCards: React.FC<FailureCardsProps> = ({
  className,
  pipelineValidation,
  deployProgress,
  services,
  activeDrill,
  onFail,
}) => {
  return (
    <div className={cn('space-y-3 pt-2 border-t border-[#EADCC9]', className)}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono font-semibold text-[#6E6258] ">Dynamic Nodes Matrix & Immediate Failure Injection:</span>
        <span className="text-xs font-mono text-[#6E6258]">Click any node to inject failure & compute cascading blast radius</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {pipelineValidation.nodes.map((node) => {
          const tierIdx = pipelineValidation.topologicalLevels.findIndex((lvl) => lvl.includes(node.id));
          const blast = pipelineValidation.blastRadiusMap[node.id] || [];
          const isSelectedDrill = activeDrill === node.id;
          const deployNodeState = deployProgress?.nodes.find((n) => n.nodeId === node.id);
          const isVerifiedGreen = deployNodeState?.status === 'verified_green';
          const isVerifying = deployNodeState?.status === 'verifying';
          const isDeployFailed = deployNodeState?.status === 'failed';
          const isAutoRemedying = deployNodeState?.status === 'auto_remedying';
          const isRestarting = deployNodeState?.status === 'restarting';
          const isDown = services.find((s) => s.id === node.id)?.status === 'down' || isDeployFailed;
          const isDegraded = services.find((s) => s.id === node.id)?.status === 'degraded' || isAutoRemedying;

          return (
            <motion.div
              key={node.id}
              animate={isVerifiedGreen ? { scale: [0.97, 1.03, 1] } : { scale: 1 }}
              transition={{ duration: 0.3 }}
              className={cn(
                'p-3.5 rounded-2xl border transition-all space-y-2.5 flex flex-col justify-between',
                isVerifiedGreen
                  ? 'bg-emerald-50/90 border-2 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.25)] ring-2 ring-emerald-400/50 text-emerald-950'
                  : isVerifying
                    ? 'bg-amber-50/90 border-2 border-amber-400 ring-2 ring-amber-300 animate-pulse'
                    : isRestarting
                      ? 'bg-cyan-50 border-2 border-cyan-500 ring-2 ring-cyan-300 animate-pulse'
                      : isDown
                        ? 'bg-red-50 border-red-500 ring-2 ring-red-400'
                        : isDegraded
                          ? 'bg-amber-50 border-amber-400'
                          : isSelectedDrill
                            ? 'bg-blue-50/60 border-[#0047AB] ring-1 ring-[#0047AB]/30'
                            : 'bg-[#FAF3EA] border-[#E8DAC8] hover:border-[#0047AB]/50'
              )}
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-white border border-[#D8C7B4] text-[#0047AB]">
                      Tier {tierIdx >= 0 ? tierIdx : 0}
                    </span>
                    {isVerifiedGreen && (
                      <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1 shadow-2xs">
                        <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                        <span>0x{deployNodeState?.checksum?.slice(2, 8)}...</span>
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      'text-xs font-mono font-semibold px-2 py-0.5 rounded-full',
                      node.type === 'database'
                        ? 'bg-purple-100 text-purple-800'
                        : node.type === 'cache'
                          ? 'bg-emerald-100 text-emerald-800'
                          : node.type === 'gateway'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-stone-200 text-stone-800'
                    )}
                  >
                    {node.type}
                  </span>
                </div>

                <div className="font-semibold text-xs text-[#1A1A1A] mt-1.5 truncate" title={node.name}>
                  {node.name}
                </div>
                <div className="font-mono text-xs text-[#6E6258] truncate">id: {node.id}</div>
              </div>

              <div className="space-y-1 text-xs font-mono text-[#6E6258] pt-1 border-t border-[#E8DAC8]/60">
                <div>
                  <strong>Dependencies:</strong> {node.dependencies.length > 0 ? node.dependencies.join(', ') : 'None (Foundation)'}
                </div>
                <div className={blast.length > 0 ? 'text-amber-800 font-semibold' : 'text-stone-500'}>
                  <strong>Blast Radius:</strong> {blast.length > 0 ? `${blast.length} downstream (${blast.join(', ')})` : '0 (Leaf)'}
                </div>
              </div>

              {/* Drill Action Button */}
              <div className="pt-1">
                <button
                  onClick={() => {
                    onFail(node.id);
                  }}
                  disabled={isRestarting}
                  className={cn(
                    'w-full py-1.5 rounded-xl font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs',
                    isDown
                      ? 'bg-red-600 text-white animate-pulse'
                      : isRestarting
                        ? 'bg-cyan-600 text-white animate-pulse cursor-wait'
                        : 'bg-white hover:bg-red-50 text-red-600 border border-red-300 hover:border-red-500'
                  )}
                >
                  {isRestarting ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                      <span>Restarting Pod...</span>
                    </>
                  ) : (
                    <>
                      <Flame className="w-3.5 h-3.5" />
                      <span>{isDown ? 'Outage Active' : 'Simulate Failure'}</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
