import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Brain, CheckCircle2, Loader2, RotateCcw, Wrench } from 'lucide-react';
import { pipelineDeployer, type DeploymentProgress } from '../../engine/pipelineDeployer';
import { cn } from '../../lib/utils';

interface DeployStepsProps {
  className?: string;
  deployProgress: DeploymentProgress;
  onAutoRemediateChange: (enabled: boolean) => void;
}

export const DeploySteps: React.FC<DeployStepsProps> = ({ className, deployProgress, onAutoRemediateChange }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'p-4 rounded-2xl border-2 transition-all space-y-3',
        deployProgress.phase === 'paused_on_failure'
          ? 'bg-red-50/80 border-red-500 shadow-md'
          : deployProgress.phase === 'completed'
            ? 'bg-emerald-50/90 border-emerald-500 shadow-md'
            : deployProgress.phase === 'auto_remedying'
              ? 'bg-purple-50/80 border-purple-500 shadow-md'
              : 'bg-blue-50/80 border-blue-400 shadow-sm',
        className
      )}
    >
      {/* Header info */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-2.5">
        <div className="flex items-center gap-2">
          {deployProgress.phase === 'running' && <div className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-ping" />}
          {deployProgress.phase === 'auto_remedying' && <Brain className="w-4 h-4 text-purple-700 animate-pulse" />}
          {deployProgress.phase === 'restarting' && <RotateCcw className="w-4 h-4 text-cyan-600 animate-spin" />}
          {deployProgress.phase === 'paused_on_failure' && <AlertTriangle className="w-4 h-4 text-red-600 animate-bounce" />}
          {deployProgress.phase === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
          <span className="text-xs sm:text-sm font-semibold font-mono tracking-tight text-[#1A1A1A]">
            {deployProgress.phase === 'running' &&
              `SYNCHRONOUS PROBE IN PROGRESS: Step ${deployProgress.currentIndex + 1} of ${deployProgress.totalNodes}`}
            {deployProgress.phase === 'auto_remedying' && `🤖 AUTO-REMEDY ACTIVE: Diagnosing & Healing Failed Node...`}
            {deployProgress.phase === 'restarting' && `🔄 RESTARTING & RESUMING NODE: Rebooting Pod to Apply Remedy...`}
            {deployProgress.phase === 'paused_on_failure' && `⚠️ DEPLOYMENT HALTED: Checksum Mismatch (Auto-Remedy is OFF)`}
            {deployProgress.phase === 'completed' &&
              `🎉 ALL ${deployProgress.totalNodes} NODES VERIFIED WITH CRYPTOGRAPHIC CHECKSUMS (100% GREEN)`}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="font-semibold text-[#5A4E44]">Verified Green:</span>
          <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#D8C7B4] font-semibold text-emerald-700 shadow-xs">
            {deployProgress.nodes.filter((n) => n.status === 'verified_green').length} / {deployProgress.totalNodes}
          </span>
        </div>
      </div>

      {/* Paused Alert Banner when Auto-Remedy is OFF */}
      {deployProgress.phase === 'paused_on_failure' && (
        <div className="p-3.5 rounded-xl bg-white border border-red-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
              <span>
                Integrity Breach on Node: "{deployProgress.nodes.find((n) => n.nodeId === deployProgress.failedNodeId)?.nodeName}"
              </span>
            </div>
            <p className="text-xs text-[#6E6258]">
              Auto-Remedy toggle is currently <strong>OFF</strong>. Deployment stopped synchronously to prevent cascading faults.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => pipelineDeployer.triggerManualRemedy()}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#0047AB] hover:bg-blue-800 text-white transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Wrench className="w-3.5 h-3.5 text-white" />
              <span>Manually Fix & Resume</span>
            </button>
            <button
              onClick={() => {
                onAutoRemediateChange(true);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer"
            >
              <span>Switch Auto ON</span>
            </button>
          </div>
        </div>
      )}

      {/* Synchronous Stepper Node Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2">
        {deployProgress.nodes.map((node, idx) => {
          const isGreen = node.status === 'verified_green';
          const isVerifying = node.status === 'verifying';
          const isFailed = node.status === 'failed';
          const isRemedying = node.status === 'auto_remedying';
          const isRestarting = node.status === 'restarting';

          return (
            <motion.div
              key={node.nodeId}
              initial={{ scale: 0.95 }}
              animate={isGreen ? { scale: [0.95, 1.05, 1] } : { scale: 1 }}
              transition={{ duration: 0.3 }}
              className={cn(
                'p-2.5 rounded-xl border text-xs font-mono transition-all flex flex-col justify-between space-y-1',
                isGreen
                  ? 'bg-emerald-50 border-2 border-emerald-500 text-emerald-950 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                  : isVerifying
                    ? 'bg-amber-50 border-2 border-amber-400 text-amber-950 animate-pulse'
                    : isFailed
                      ? 'bg-red-50 border-2 border-red-500 text-red-950 ring-1 ring-red-400'
                      : isRemedying
                        ? 'bg-purple-50 border-2 border-purple-500 text-purple-950 animate-pulse'
                        : isRestarting
                          ? 'bg-cyan-50 border-2 border-cyan-500 text-cyan-950 animate-pulse ring-1 ring-cyan-300'
                          : 'bg-white/90 border-[#E5D7C5] text-stone-500'
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-[#6E6258]">#{idx + 1}</span>
                {isGreen && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                {isVerifying && <Loader2 className="w-3.5 h-3.5 text-amber-600 animate-spin" />}
                {isFailed && <AlertTriangle className="w-3.5 h-3.5 text-red-600" />}
                {isRemedying && <Brain className="w-3.5 h-3.5 text-purple-600 animate-pulse" />}
                {isRestarting && <RotateCcw className="w-3.5 h-3.5 text-cyan-600 animate-spin" />}
              </div>
              <div className="font-semibold text-xs truncate" title={node.nodeName}>
                {node.nodeName}
              </div>
              <div className="text-xs truncate opacity-90">
                {isGreen ? (
                  <div className="space-y-0.5">
                    <span className="text-emerald-700 font-semibold block">0x{node.checksum?.slice(2, 8)}...</span>
                    {node.remedyChecksum && (
                      <span
                        className="text-xs text-purple-700 font-semibold flex items-center gap-0.5"
                        title={`Remedy Pipeline Checksum: ${node.remedyChecksum}`}
                      >
                        <span>🔧 0x{node.remedyChecksum.slice(2, 8)}</span>
                      </span>
                    )}
                  </div>
                ) : isVerifying ? (
                  <span className="text-amber-800">Hashing...</span>
                ) : isFailed ? (
                  <span className="text-red-700 font-semibold">FAILED</span>
                ) : isRemedying ? (
                  <span className="text-purple-700">Self-Healing</span>
                ) : isRestarting ? (
                  <span className="text-cyan-700 font-semibold">Restarting Pod...</span>
                ) : (
                  <span>Queued</span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};
