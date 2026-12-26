import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  Flame,
  Layers,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PIPELINE_TEMPLATES, type PipelineValidationResult } from '../../engine/customDagPipeline';
import type { ManifestChecksumReport } from '../../engine/k8sManifestGenerator';
import type { DeploymentProgress } from '../../engine/pipelineDeployer';
import { cn } from '../../lib/utils';
import { Card } from '../common/Card';

interface PipelineYamlEditorProps {
  className?: string;
  children: React.ReactNode;
  customYaml: string;
  pipelineValidation: PipelineValidationResult;
  manifestChecksums: ManifestChecksumReport | null;
  deployProgress: DeploymentProgress | null;
  isDeploying: boolean;
  isCustomPipelineActive: boolean;
  activePipelineName: string;
  autoRemediate: boolean;
  onYamlChange: (yaml: string) => void;
  onAutoRemediateChange: (enabled: boolean) => void;
  onDeploy: () => void;
  onReset: () => void;
}

export const PipelineYamlEditor: React.FC<PipelineYamlEditorProps> = ({
  className,
  children,
  customYaml,
  pipelineValidation,
  manifestChecksums,
  deployProgress,
  isDeploying,
  isCustomPipelineActive,
  activePipelineName,
  autoRemediate,
  onYamlChange,
  onAutoRemediateChange,
  onDeploy,
  onReset,
}) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState('ecommerce');
  const [isYamlEditorExpanded, setIsYamlEditorExpanded] = useState(true);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tmpl = PIPELINE_TEMPLATES.find((t) => t.id === templateId);
    if (tmpl) {
      onYamlChange(tmpl.yaml);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        onYamlChange(content);
        setIsYamlEditorExpanded(true);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <Card
      className={cn(
        'space-y-5 border-2 p-6',
        isCustomPipelineActive ? 'border-[#0047AB] ring-2 ring-[#0047AB]/20' : 'border-[#EADCC9]',
        className
      )}
    >
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#EADCC9] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="p-2 rounded-xl bg-[#0047AB]/10 text-[#0047AB]">
              <Layers className="w-5 h-5 text-[#0047AB]" />
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#1A1A1A] tracking-tight">Custom DAG YAML Pipeline & Failure Simulator</h2>
            {isCustomPipelineActive ? (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-mono font-semibold border border-emerald-300 animate-pulse">
                ACTIVE CLUSTER TOPOLOGY
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-mono font-semibold border border-blue-200">
                READY TO DEPLOY
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#5A4E44]">
            Define your own multi-tier infrastructure graph in declarative YAML or choose a pre-built template. Horizon parses the DAG,
            verifies acyclic structure via Kahn O(V+E), computes blast radius, and dynamically mounts the nodes into real-time failure
            simulation.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center shrink-0">
          <button
            onClick={() => setIsYamlEditorExpanded((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF3EA] hover:bg-[#F2E5D5] border border-[#E5D7C5] transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Code2 className="w-3.5 h-3.5 text-[#0047AB]" />
            <span>{isYamlEditorExpanded ? 'Collapse Editor' : 'Expand Editor'}</span>
            {isYamlEditorExpanded ? <ChevronUp className="w-3 h-3 text-stone-500" /> : <ChevronDown className="w-3 h-3 text-stone-500" />}
          </button>
        </div>
      </div>

      {/* Template Quick-Select Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono font-semibold text-[#6E6258] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0047AB]" />
            <span>Select Architecture Scenario / Prompt Template:</span>
            <span className="text-xs text-[#6E6258] font-normal">(Streaming, Ticketing, Blogging, E-Commerce & more)</span>
          </div>
          <span className="text-xs font-mono text-[#6E6258]">Click chip to auto-load YAML & live topology</span>
        </div>

        {/* Quick Scenario Prompt Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          <span className="text-xs font-mono text-[#6E6258] font-semibold">Quick Prompts:</span>
          {[
            { id: 'streaming', label: '🎬 Live Video Streaming (ScyllaDB + FFmpeg)', tmplId: 'streaming' },
            { id: 'ticket-booking', label: '🎟️ Live Ticket Booking (CockroachDB + Locks)', tmplId: 'ticket-booking' },
            { id: 'blogging-cms', label: '📰 Blogging Website (Postgres + Varnish)', tmplId: 'blogging-cms' },
            { id: 'ecommerce', label: '🛍️ E-Commerce (MySQL + Redis + Stripe)', tmplId: 'ecommerce' },
            { id: 'genai', label: '🤖 GenAI RAG (pgvector + vLLM)', tmplId: 'genai' },
            { id: 'fintech', label: '💳 FinTech ledger (Kafka)', tmplId: 'fintech' },
          ].map((chip) => (
            <button
              key={chip.id}
              onClick={() => handleSelectTemplate(chip.tmplId)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-all cursor-pointer flex items-center gap-1',
                selectedTemplateId === chip.tmplId
                  ? 'bg-[#0047AB] text-white border-[#0047AB] shadow-xs ring-1 ring-blue-300'
                  : 'bg-[#FAF3EA] hover:bg-white text-[#5A4E44] border-[#E5D7C5] hover:border-[#0047AB]/50'
              )}
            >
              <span>{chip.label}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-8 gap-2">
          {PIPELINE_TEMPLATES.map((tmpl) => {
            const isSelected = selectedTemplateId === tmpl.id;
            return (
              <button
                key={tmpl.id}
                onClick={() => handleSelectTemplate(tmpl.id)}
                className={cn(
                  'p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-1',
                  isSelected
                    ? 'bg-[#0047AB] text-white border-[#0047AB] shadow-md ring-2 ring-blue-300/40'
                    : 'bg-[#FAF3EA] hover:bg-[#F4EBE0] text-[#1A1A1A] border-[#E5D7C5]'
                )}
              >
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-xs font-mono font-semibold opacity-80">{tmpl.category}</span>
                  <span
                    className={cn(
                      'whitespace-nowrap rounded px-1.5 text-xs font-mono font-semibold',
                      isSelected ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                    )}
                  >
                    {tmpl.nodeCount} Nodes
                  </span>
                </div>
                <div className="text-xs font-semibold truncate">{tmpl.name.split(' (')[0]}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* YAML Code Editor & Real-Time Validation */}
      <AnimatePresence>
        {isYamlEditorExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            <div className="relative rounded-2xl bg-[#1A1A1A] border-2 border-black overflow-hidden shadow-inner flex flex-col">
              {/* Editor Header Bar */}
              <div className="px-4 py-2 bg-stone-900 border-b border-stone-800 text-xs font-mono text-stone-400 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500/80 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                  <span className="text-stone-300 font-semibold ml-2">pipeline.yaml</span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-stone-400">Format: Horizon AutonomousRecoveryPipeline v1alpha1</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(customYaml);
                      setCopiedYaml(true);
                      setTimeout(() => setCopiedYaml(false), 2000);
                    }}
                    className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs transition-colors cursor-pointer flex items-center gap-1"
                  >
                    {copiedYaml ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedYaml ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Monospaced Editable Textarea */}
              <textarea
                aria-label="Pipeline YAML"
                value={customYaml}
                onChange={(e) => onYamlChange(e.target.value)}
                rows={14}
                spellCheck={false}
                placeholder="# Enter your custom DAG YAML pipeline here..."
                className="w-full p-4 bg-[#1A1A1A] text-emerald-300 font-mono text-xs leading-relaxed focus:outline-none resize-y selection:bg-[#0047AB] selection:text-white"
              />

              {/* Editor Footer / Validation Status Banner */}
              <div className="px-4 py-2.5 bg-stone-900 border-t border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                {pipelineValidation.isValid ? (
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span className="font-semibold">
                      ✓ Valid DAG: {pipelineValidation.nodes.length} Nodes • {pipelineValidation.topologicalLevels.length} Topological
                      Recovery Tiers • Acyclic (0 Cycles)
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-rose-400">
                    <Flame className="w-4 h-4 shrink-0 text-rose-400" />
                    <span className="font-semibold">⚠️ Validation Error: {pipelineValidation.errors[0] || 'Invalid YAML schema'}</span>
                  </div>
                )}

                <div className="text-stone-400 text-xs self-end sm:self-center">Algorithm: Kahn O(V+E)</div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background File & Kubernetes Integrity Checksums Bar */}
      {manifestChecksums && (
        <div className="p-3.5 rounded-2xl bg-[#FFF8F0] border border-[#E5D7C5] shadow-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D7C5]/60 pb-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0047AB]" />
              <span className="text-xs font-semibold text-[#1A1A1A] font-mono tracking-tight">
                BACKGROUND INTEGRITY & CRYPTOGRAPHIC CHECKSUMS (SHA-256)
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                TAMPER-EVIDENT
              </span>
            </div>
            <span className="text-xs font-mono text-[#6E6258]">
              Auto-calculated background hash • {manifestChecksums.totalK8sResources} K8s Objects
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs font-mono">
            {/* DAG Pipeline YAML Checksum */}
            <div className="p-2.5 rounded-xl bg-white border border-[#E5D7C5] space-y-1">
              <div className="text-xs text-[#6E6258] font-semibold flex items-center justify-between">
                <span>DAG YAML Hash</span>
                <CheckCircle2 className="w-3 h-3 text-emerald-700" />
              </div>
              <div className="text-xs font-semibold text-[#1A1A1A] truncate" title={manifestChecksums.dagYamlChecksum}>
                0x{manifestChecksums.dagYamlChecksum.slice(2, 14)}...
              </div>
            </div>

            {/* Kubernetes Resilience Checksum */}
            <div className="p-2.5 rounded-xl bg-white border border-[#E5D7C5] space-y-1">
              <div className="text-xs text-[#6E6258] font-semibold flex items-center justify-between">
                <span>K8s Manifest Hash</span>
                <CheckCircle2 className="w-3 h-3 text-emerald-700" />
              </div>
              <div className="text-xs font-semibold text-[#0047AB] truncate" title={manifestChecksums.k8sYamlChecksum}>
                0x{manifestChecksums.k8sYamlChecksum.slice(2, 14)}...
              </div>
            </div>

            {/* DAG Topology Checksum */}
            <div className="p-2.5 rounded-xl bg-white border border-[#E5D7C5] space-y-1">
              <div className="text-xs text-[#6E6258] font-semibold flex items-center justify-between">
                <span>Topology Integrity</span>
                <CheckCircle2 className="w-3 h-3 text-emerald-700" />
              </div>
              <div className="text-xs font-semibold text-purple-700 truncate" title={manifestChecksums.topologyChecksum}>
                0x{manifestChecksums.topologyChecksum.slice(2, 14)}...
              </div>
            </div>

            {/* Composite Cluster Checksum */}
            <div className="p-2.5 rounded-xl bg-white border border-[#E5D7C5] space-y-1">
              <div className="text-xs text-[#6E6258] font-semibold flex items-center justify-between">
                <span>Composite Cluster</span>
                <Lock className="w-3 h-3 text-emerald-700" />
              </div>
              <div className="text-xs font-semibold text-emerald-700 truncate" title={manifestChecksums.compositeClusterChecksum}>
                0x{manifestChecksums.compositeClusterChecksum.slice(2, 14)}...
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pipeline Control Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Deploy Button with Live Progress State */}
          <button
            onClick={onDeploy}
            disabled={!pipelineValidation.isValid || isDeploying}
            className={cn(
              'px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-md transition-all cursor-pointer flex items-center gap-2',
              pipelineValidation.isValid && !isDeploying
                ? 'bg-[#0047AB] hover:bg-blue-800 ring-2 ring-blue-400/40 active:scale-95'
                : 'bg-stone-300 text-stone-500 cursor-not-allowed opacity-60'
            )}
          >
            {isDeploying ? (
              <>
                <Loader2 className="w-4 h-4 text-white animate-spin" />
                <span>
                  Verifying Checksums ({deployProgress ? `${deployProgress.currentIndex + 1}/${deployProgress.totalNodes}` : 'Starting...'})
                </span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 text-white" />
                <span>Deploy Pipeline to Live Cluster ({pipelineValidation.nodes.length} Nodes)</span>
              </>
            )}
          </button>

          {/* Quick Auto-Remedy Toggle on Deployment */}
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF3EA] border border-[#E5D7C5] shadow-xs">
            <span className="text-xs font-semibold text-[#5A4E44]">Auto-Remedy:</span>
            <button
              role="switch"
              aria-checked={autoRemediate}
              onClick={() => onAutoRemediateChange(!autoRemediate)}
              className={cn(
                'relative before:absolute before:-inset-3 w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer flex items-center',
                autoRemediate ? 'bg-emerald-600' : 'bg-stone-300'
              )}
              title="Toggle autonomous AI self-healing if a node fails checksum verification"
            >
              <div
                className={cn(
                  'w-4 h-4 rounded-full bg-white transition-transform shadow-xs',
                  autoRemediate ? 'translate-x-4' : 'translate-x-0'
                )}
              />
            </button>
            <span className={cn('text-xs font-mono font-semibold', autoRemediate ? 'text-emerald-700' : 'text-stone-500')}>
              {autoRemediate ? 'ON' : 'OFF'}
            </span>
          </div>

          {/* Hidden File Input for Custom YAML Upload */}
          <input
            aria-label="Pipeline YAML file"
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".yaml,.yml,.json,.txt"
            className="hidden"
          />

          {/* Upload File Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#1A1A1A] bg-[#FAF3EA] hover:bg-[#F2E5D5] border border-[#E5D7C5] transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Upload custom .yaml or .json pipeline file from your computer"
          >
            <Upload className="w-4 h-4 text-[#0047AB]" />
            <span>Upload .yaml File</span>
          </button>

          {/* Download template.yaml File Button (Direct Link & Button) */}
          <a
            href="/template.yaml"
            download="template.yaml"
            className="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#0047AB] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Download canonical template.yaml file with comprehensive comments explaining all fields"
          >
            <Download className="w-4 h-4 text-[#0047AB]" />
            <span>Download template.yaml</span>
          </a>

          {/* Reset Cluster to Default Baseline Button */}
          {isCustomPipelineActive && (
            <button
              onClick={onReset}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#5A4E44] bg-[#FAF3EA] hover:bg-[#F2E5D5] border border-[#E5D7C5] transition-all cursor-pointer flex items-center gap-1.5"
              title="Restore default 7-node PostgreSQL / Redis cluster"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default 7-Node Cluster</span>
            </button>
          )}
        </div>

        <div className="text-xs font-mono text-[#6E6258] flex items-center gap-2">
          <span>Active Pipeline:</span>
          <strong className="text-[#0047AB]">{activePipelineName}</strong>
        </div>
      </div>

      {children}
    </Card>
  );
};
