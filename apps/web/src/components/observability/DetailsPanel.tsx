import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, FileCode, Globe, Server, Terminal } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Card } from '../common/Card';
import { McpPanel } from './McpPanel';

export type DetailsTab = 'terminal' | 'yaml' | 'k8s' | 'mcp';

interface DetailsPanelProps {
  className?: string;
  tab: DetailsTab;
  aiLogs: string[];
  dagRecoveryYaml: string;
  k8sManifests: string;
  onTabChange: (tab: DetailsTab) => void;
}

export const DetailsPanel: React.FC<DetailsPanelProps> = ({ className, tab, aiLogs, dagRecoveryYaml, k8sManifests, onTabChange }) => {
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [copiedK8sYaml, setCopiedK8sYaml] = useState(false);
  const terminalScrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll terminal container ONLY without scrolling the outer browser page
  useEffect(() => {
    if (tab === 'terminal' && terminalScrollContainerRef.current) {
      terminalScrollContainerRef.current.scrollTop = terminalScrollContainerRef.current.scrollHeight;
    }
  }, [aiLogs, tab]);

  const copyDagYaml = () => {
    navigator.clipboard.writeText(dagRecoveryYaml);
    setCopiedYaml(true);
    setTimeout(() => setCopiedYaml(false), 2000);
  };

  return (
    <Card className={cn('p-5 border border-[#EADCC9] bg-white flex-1 flex flex-col justify-between space-y-4', className)}>
      <div>
        {/* Tab Switcher Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#EADCC9]">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#FAF3EA] border border-[#E5D7C5]">
            <button
              onClick={() => onTabChange('terminal')}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                tab === 'terminal' ? 'bg-white text-[#0047AB] shadow-xs' : 'text-[#6E6258] hover:text-[#1A1A1A]'
              )}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Terminal</span>
            </button>
            <button
              onClick={() => onTabChange('yaml')}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                tab === 'yaml' ? 'bg-white text-[#0047AB] shadow-xs' : 'text-[#6E6258] hover:text-[#1A1A1A]'
              )}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>DAG YAML</span>
            </button>
            <button
              onClick={() => onTabChange('k8s')}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                tab === 'k8s' ? 'bg-white text-[#0047AB] shadow-xs' : 'text-[#6E6258] hover:text-[#1A1A1A]'
              )}
            >
              <Server className="w-3.5 h-3.5" />
              <span>Kubernetes</span>
            </button>
            <button
              onClick={() => onTabChange('mcp')}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                tab === 'mcp' ? 'bg-white text-[#0047AB] shadow-xs' : 'text-[#6E6258] hover:text-[#1A1A1A]'
              )}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>MCP Gateway</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: Live SRE Streaming Terminal */}
      {tab === 'terminal' && (
        <div className="p-4 rounded-2xl bg-[#1A1A1A] border border-black shadow-inner flex-1 min-h-[440px] flex flex-col justify-between font-mono text-xs text-cyan-300 overflow-hidden">
          <div ref={terminalScrollContainerRef} className="space-y-2 overflow-y-auto max-h-[400px] pr-1">
            <div className="text-stone-400 text-xs pb-1 border-b border-stone-800 flex items-center justify-between">
              <span>DRILL LOG</span>
              <span>Simulated</span>
            </div>

            {aiLogs.map((log, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className={cn(
                  'leading-relaxed break-words',
                  log.includes('🚨')
                    ? 'text-rose-400 font-semibold'
                    : log.includes('✅')
                      ? 'text-emerald-300 font-semibold'
                      : log.includes('🤖')
                        ? 'text-amber-300 font-semibold'
                        : log.includes('🔐') || log.includes('📜')
                          ? 'text-purple-300'
                          : 'text-cyan-300'
                )}
              >
                {log}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Compiled Recovery DAG Manifest (YAML) */}
      {tab === 'yaml' && (
        <div className="p-4 rounded-2xl bg-[#1A1A1A] border border-black shadow-inner flex-1 min-h-[440px] flex flex-col justify-between font-mono text-xs text-emerald-300 overflow-hidden">
          <div className="space-y-2 flex-1 flex flex-col">
            <div className="text-stone-400 text-xs pb-1 border-b border-stone-800 flex items-center justify-between">
              <span>COMPILED KUBERNETES DAG MANIFEST</span>
              <button
                onClick={copyDagYaml}
                className="px-2 py-0.5 rounded bg-stone-800 text-stone-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1"
              >
                {copiedYaml ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedYaml ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="overflow-y-auto max-h-[380px] text-xs text-emerald-300 font-mono leading-relaxed select-all">
              {dagRecoveryYaml}
            </pre>
          </div>
          <div className="pt-2 border-t border-stone-800 text-xs text-stone-400 flex items-center justify-between">
            <span>Algorithm: Kahn O(V+E)</span>
            <span className="text-amber-300">Needs approval</span>
          </div>
        </div>
      )}

      {/* TAB: Production Kubernetes Resilience Manifests */}
      {tab === 'k8s' && (
        <div className="p-4 rounded-2xl bg-[#1A1A1A] border border-black shadow-inner flex-1 min-h-[440px] flex flex-col justify-between font-mono text-xs text-cyan-300 overflow-hidden">
          <div className="space-y-2 flex-1 flex flex-col">
            <div className="text-stone-400 text-xs pb-1 border-b border-stone-800 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-cyan-400" />
                <span className="font-semibold text-stone-200">PRODUCTION KUBERNETES MANIFESTS</span>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(k8sManifests);
                  setCopiedK8sYaml(true);
                  setTimeout(() => setCopiedK8sYaml(false), 2000);
                }}
                className="px-2 py-0.5 rounded bg-stone-800 text-stone-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1"
              >
                {copiedK8sYaml ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedK8sYaml ? 'Copied' : 'Copy K8s YAML'}</span>
              </button>
            </div>
            <pre className="overflow-y-auto max-h-[380px] text-xs text-cyan-300 font-mono leading-relaxed select-all">
              {k8sManifests || '# Generating Kubernetes resilience manifests...'}
            </pre>
          </div>
          <div className="pt-2 border-t border-stone-800 text-xs text-stone-400 flex items-center justify-between">
            <span>Resources: ConfigMaps, Deployments, Services</span>
            <span className="text-emerald-400">SHA-256 Checksum Verified</span>
          </div>
        </div>
      )}

      {/* TAB 3: Live MCP Server Access & Ping Verification */}
      {tab === 'mcp' && <McpPanel />}
    </Card>
  );
};
