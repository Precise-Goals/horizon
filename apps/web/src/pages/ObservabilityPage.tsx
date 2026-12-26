import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, type BezierDefinition } from 'framer-motion';
import { Activity, Flame, Radio, RotateCcw, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { Card } from '../components/common/Card';
import { AlertSoundToast } from '../components/observability/AlertSoundToast';
import { DeploySteps } from '../components/observability/DeploySteps';
import { DetailsPanel, type DetailsTab } from '../components/observability/DetailsPanel';
import { DrillAlert } from '../components/observability/DrillAlert';
import { FailureCards } from '../components/observability/FailureCards';
import { LatencyChart } from '../components/observability/LatencyChart';
import { PipelineYamlEditor } from '../components/observability/PipelineYamlEditor';
import { ProbeTable } from '../components/observability/ProbeTable';
import { PageHeader } from '../components/tech/PageHeader';
import {
  convertCustomNodesToSystemNodes,
  ECOMMERCE_TEMPLATE_YAML,
  serializePipelineToYaml,
  type PipelineValidationResult,
} from '../engine/customDagPipeline';
import { computeManifestChecksums, generateKubernetesManifests, type ManifestChecksumReport } from '../engine/k8sManifestGenerator';
import { notificationHub } from '../engine/notificationHub';
import { pipelineDeployer, type DeploymentProgress } from '../engine/pipelineDeployer';
import { clusterState } from '../engine/state';
import {
  compileYaml,
  DEFAULT_BLAST_RADIUS,
  DEFAULT_PIPELINE_NAME,
  DEFAULT_PROBES,
  defaultRecoveryYaml,
  getSavedOrStagedPipeline,
  healthyLatency,
  probesFor,
  type ServiceProbe,
  type TelemetryPoint,
} from '../lib/observability';
import type { PipelineRun } from '../lib/pipeline';
import { useAlertSound } from '../lib/useAlertSound';
import { DRILL_SYMPTOMS, useDrillRecovery } from '../lib/useDrillRecovery';
import { cn } from '../lib/utils';

const EASE: BezierDefinition = [0.16, 1, 0.3, 1];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05, duration: 0.3 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: EASE },
  },
};

interface Incident {
  id: string;
  title: string;
  targetNode: string;
  targetName: string;
  status: 'FIRING' | 'RESOLVED';
  blastRadius: string[];
  consecutiveMisses: number;
  summary: string;
}

export interface ObservabilityPageProps {
  className?: string;
}

export const ObservabilityPage: React.FC<ObservabilityPageProps> = ({ className }) => {
  // Telemetry stream
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryPoint[]>(() => {
    const points: TelemetryPoint[] = [];
    const now = Date.now();
    for (let i = 20; i >= 0; i--) {
      points.push({
        time: new Date(now - i * 2000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        latencyMs: 12 + Math.random() * 6,
        errorRate: 0.0,
        cpuPercent: 35 + Math.random() * 10,
      });
    }
    return points;
  });

  const [activeIncident, setActiveIncident] = useState<Incident | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoRemediate, setAutoRemediate] = useState(true);
  const [activeDrill, setActiveDrill] = useState<string>('db-primary');
  const [detailsTab, setDetailsTab] = useState<DetailsTab>('terminal');
  const {
    startAlertAudio,
    stopAlertAudio,
    playPagerChime,
    closeAlertToast,
    isAlertSounding,
    isAlertSilenced,
    isAlertToastOpen,
    failingNodeDetails,
  } = useAlertSound(soundEnabled);

  const [k8sManifests, setK8sManifests] = useState<string>('');
  const [manifestChecksums, setManifestChecksums] = useState<ManifestChecksumReport | null>(null);
  const [aiLogs, setAiLogs] = useState<string[]>([
    '🟢 All simulated services are healthy. An alert needs 3 missed health checks in a row.',
  ]);

  // Instantly hydrated from the staged or active custom pipeline, if there is one
  const initialPipeline = useMemo(() => getSavedOrStagedPipeline(), []);
  const [services, setServices] = useState<ServiceProbe[]>(() => initialPipeline?.initialProbes ?? DEFAULT_PROBES);
  const servicesRef = useRef<ServiceProbe[]>(services);
  useEffect(() => {
    servicesRef.current = services;
  }, [services]);

  const [customYaml, setCustomYaml] = useState<string>(() => initialPipeline?.yaml ?? ECOMMERCE_TEMPLATE_YAML);
  const [isCustomPipelineActive, setIsCustomPipelineActive] = useState<boolean>(() => Boolean(initialPipeline));
  const [activePipelineName, setActivePipelineName] = useState<string>(() => initialPipeline?.name ?? DEFAULT_PIPELINE_NAME);
  const [deployProgress, setDeployProgress] = useState<DeploymentProgress | null>(null);
  const [isDeploying, setIsDeploying] = useState<boolean>(false);
  const [customBlastRadiusMap, setCustomBlastRadiusMap] = useState<Record<string, string[]>>(
    () => initialPipeline?.validation.blastRadiusMap ?? DEFAULT_BLAST_RADIUS
  );
  const [pipelineValidation, setPipelineValidation] = useState<PipelineValidationResult>(
    () => initialPipeline?.validation ?? compileYaml(ECOMMERCE_TEMPLATE_YAML)
  );

  // Copies each server update onto the page, so services turn green as the run brings them back
  const showRecovery = (run: PipelineRun) => {
    const { health } = run;
    setServices((prev) =>
      prev.map((s) => {
        const status = health[s.id];
        if (!status || status === s.status) return s;
        clusterState.setNodeStatus(s.id, status);
        if (status === 'healthy') return { ...s, status, latencyMs: healthyLatency(s.type), errorRate: 0, consecutiveMisses: 0 };
        return { ...s, status };
      })
    );
    const line = run.status === 'running' ? run.stages.filter((s) => s.status === 'passed').map((s) => `${s.label}: ${s.summary}`).pop() : run.message;
    if (line) setAiLogs((prev) => (prev[prev.length - 1] === line ? prev : [...prev, line]));
    if (run.status === 'recovered') {
      stopAlertAudio();
      closeAlertToast();
      setActiveIncident((prev) => prev && { ...prev, status: 'RESOLVED', consecutiveMisses: 0 });
    }
  };
  const recovery = useDrillRecovery(showRecovery);

  // The server knows the default services. A custom pipeline is repaired by redeploying it here.
  const recoverDrill = (nodeId: string) => {
    if (nodeId in DRILL_SYMPTOMS) void recovery.start(nodeId);
    else void deployPipeline(true);
  };

  const handleYamlChange = (newYaml: string) => {
    setCustomYaml(newYaml);
    setPipelineValidation(compileYaml(newYaml));
  };

  const changeAutoRemediate = (enabled: boolean) => {
    setAutoRemediate(enabled);
    pipelineDeployer.setAutoRemediate(enabled);
    clusterState.setAutoRemediate(enabled);
    if (enabled && activeIncident?.status === 'FIRING' && !recovery.run && !recovery.busy) recoverDrill(activeIncident.targetNode);
  };

  // Re-compute production Kubernetes manifests and background cryptographic checksums
  useEffect(() => {
    if (pipelineValidation.isValid && pipelineValidation.nodes.length > 0) {
      const generated = generateKubernetesManifests(pipelineValidation.pipelineName, pipelineValidation.nodes);
      setK8sManifests(generated);
      computeManifestChecksums(customYaml, generated, pipelineValidation.nodes)
        .then((report) => setManifestChecksums(report))
        .catch(() => {});
    }
  }, [customYaml, pipelineValidation]);

  // 1-Click Agent DAG Import & Auto-Mount from Sarvam AI Architect
  useEffect(() => {
    try {
      const stagedYaml = localStorage.getItem('horizon_staged_custom_dag_yaml');
      const stagedName = localStorage.getItem('horizon_staged_custom_dag_name');
      if (stagedYaml && stagedYaml.trim().length > 0) {
        localStorage.removeItem('horizon_staged_custom_dag_yaml');
        localStorage.removeItem('horizon_staged_custom_dag_name');
        localStorage.setItem('horizon_active_custom_dag_yaml', stagedYaml);
        localStorage.setItem('horizon_active_custom_dag_name', stagedName || 'Agent Synthesized Architecture');

        const pipelineName = stagedName || 'Agent Synthesized Architecture';
        handleYamlChange(stagedYaml);
        setActivePipelineName(pipelineName);
        setIsCustomPipelineActive(true);

        const validation = compileYaml(stagedYaml);
        if (validation.isValid && validation.nodes.length > 0) {
          clusterState.setCustomTopology(convertCustomNodesToSystemNodes(validation.nodes), validation.pipelineName);
          setServices(probesFor(validation.nodes));
          setCustomBlastRadiusMap(validation.blastRadiusMap);
          setActiveDrill(validation.nodes[0].id);
        }

        setAiLogs((prev) => [...prev, `Loaded "${pipelineName}" from the Architect page.`]);
      } else if (initialPipeline) {
        // Hydrate clusterState from persisted active custom pipeline
        const systemNodes = convertCustomNodesToSystemNodes(initialPipeline.validation.nodes);
        clusterState.setCustomTopology(systemNodes, initialPipeline.name);
      }
    } catch {
      // Storage safe
    }
  }, [initialPipeline]);

  // Deploys the custom pipeline to the simulated cluster, node by node
  const deployPipeline = async (repair = autoRemediate) => {
    if (!pipelineValidation.isValid || pipelineValidation.nodes.length === 0) return;

    if (isDeploying) {
      pipelineDeployer.cancel();
      await new Promise((r) => setTimeout(r, 80));
    }

    setIsDeploying(true);
    setDetailsTab('terminal');

    // Initialize probes so the cluster recognizes the incoming nodes
    const known = new Map(servicesRef.current.map((s) => [s.id, s]));
    setServices(probesFor(pipelineValidation.nodes).map((p) => ({ ...p, ...known.get(p.id), name: p.name, type: p.type })));

    // Run synchronous node-by-node verification and deployment
    await pipelineDeployer.execute({
      pipelineName: pipelineValidation.pipelineName,
      nodes: pipelineValidation.nodes,
      topologicalLevels: pipelineValidation.topologicalLevels,
      autoRemediate: repair,
      isNodeFailing: (nodeId) => {
        const probe = servicesRef.current.find((s) => s.id === nodeId);
        const clusterNode = clusterState.getNode(nodeId);
        const isClusterDown = clusterNode ? clusterNode.status === 'down' || clusterNode.status === 'degraded' : false;
        return (probe ? probe.status === 'down' : false) || isClusterDown;
      },
      verifyHealing: (nodeId) => {
        const clusterNode = clusterState.getNode(nodeId);
        return clusterNode ? clusterNode.status === 'healthy' : true;
      },
      onProgress: (progress) => {
        setDeployProgress(progress);
        // Synchronously update service probes so UI telemetry matrix turns green step-by-step
        setServices((prev) =>
          prev.map((s) => {
            const nodeState = progress.nodes.find((n) => n.nodeId === s.id);
            if (!nodeState) return s;
            if (nodeState.status === 'verified_green') {
              return { ...s, status: 'healthy', latencyMs: nodeState.latencyMs || 4.2, errorRate: 0.0, consecutiveMisses: 0 };
            }
            if (nodeState.status === 'failed') {
              return { ...s, status: 'down', latencyMs: 999.0, errorRate: 1.0, consecutiveMisses: 3 };
            }
            if (nodeState.status === 'auto_remedying') {
              return { ...s, status: 'degraded', latencyMs: 140.0, errorRate: 0.15 };
            }
            if (nodeState.status === 'restarting') {
              return { ...s, status: 'degraded', latencyMs: 38.0, errorRate: 0.02 };
            }
            return s;
          })
        );

        if (progress.failedNodeId) {
          const failedN = progress.nodes.find((n) => n.nodeId === progress.failedNodeId);
          if (failedN) {
            startAlertAudio(failedN.nodeId, failedN.nodeName);
          }
        } else if (progress.phase === 'completed') {
          stopAlertAudio();
          closeAlertToast();
          setActiveIncident(null);
        }
      },
      onLog: (msg) => {
        setAiLogs((prev) => [...prev, msg]);
      },
    });

    const systemNodes = convertCustomNodesToSystemNodes(pipelineValidation.nodes);
    clusterState.setCustomTopology(systemNodes, pipelineValidation.pipelineName);

    setCustomBlastRadiusMap(pipelineValidation.blastRadiusMap);
    setActivePipelineName(pipelineValidation.pipelineName);
    setIsCustomPipelineActive(true);
    if (pipelineValidation.nodes[0]) {
      setActiveDrill(pipelineValidation.nodes[0].id);
    }
    setIsDeploying(false);
  };

  // Goes back to the default services
  const resetToDefaultCluster = () => {
    recovery.clear();
    stopAlertAudio();
    closeAlertToast();
    try {
      localStorage.removeItem('horizon_active_custom_dag_yaml');
      localStorage.removeItem('horizon_active_custom_dag_name');
      localStorage.removeItem('horizon_staged_custom_dag_yaml');
      localStorage.removeItem('horizon_staged_custom_dag_name');
    } catch {
      // Storage can be blocked; the page still resets.
    }
    clusterState.resetToDefaultTopology();
    setServices(DEFAULT_PROBES);
    setCustomBlastRadiusMap(DEFAULT_BLAST_RADIUS);
    setActiveIncident(null);
    setIsCustomPipelineActive(false);
    setActivePipelineName(DEFAULT_PIPELINE_NAME);
    setActiveDrill('db-primary');

    setAiLogs((prev) => [...prev, 'Back to the default 7 services.']);
  };

  // Periodic telemetry generator
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setTelemetryHistory((prev) => {
        const last = prev[prev.length - 1];
        const isCurrentOutage = activeIncident && activeIncident.status !== 'RESOLVED';
        const targetLatency = isCurrentOutage ? 980 + Math.random() * 20 : 12 + Math.random() * 5;
        const targetError = isCurrentOutage ? 0.85 + Math.random() * 0.15 : 0.0;
        const targetCpu = isCurrentOutage ? 92 + Math.random() * 6 : 35 + Math.random() * 8;

        const smoothedLatency = last ? last.latencyMs * 0.3 + targetLatency * 0.7 : targetLatency;

        const newPoint: TelemetryPoint = {
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          latencyMs: Number(smoothedLatency.toFixed(1)),
          errorRate: Number(targetError.toFixed(3)),
          cpuPercent: Number(targetCpu.toFixed(1)),
        };

        return [...prev.slice(1), newPoint];
      });
    }, 2000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [activeIncident]);

  // Takes one simulated service down and raises the alert
  const triggerOutageSimulation = (nodeId: string) => {
    playPagerChime();
    recovery.clear();

    const target = services.find((s) => s.id === nodeId) ?? pipelineValidation.nodes.find((n) => n.id === nodeId) ?? services[0];
    const blast = customBlastRadiusMap[nodeId] ?? pipelineValidation.blastRadiusMap[nodeId] ?? clusterState.getGraph().computeBlastRadius(nodeId).affectedNodeIds;

    setActiveDrill(nodeId);
    // Update service probes with 3-miss threshold tripped
    setServices((prev) =>
      prev.map((s) => {
        if (s.id === nodeId) {
          return { ...s, status: 'down', latencyMs: 999.0, errorRate: 1.0, consecutiveMisses: 3 };
        }
        if (blast.includes(s.id)) {
          return { ...s, status: 'degraded', latencyMs: 340.0, errorRate: 0.45, consecutiveMisses: 1 };
        }
        return s;
      })
    );

    // Set cluster state in background
    clusterState.setNodeStatus(nodeId, 'down');

    // Declare PagerDuty Alert
    const incidentId = `PD-${Math.floor(1000 + Math.random() * 9000)}`;
    const newIncident = {
      id: incidentId,
      title: `${target.name} is not answering`,
      targetNode: target.id,
      targetName: target.name,
      status: 'FIRING' as const,
      blastRadius: blast,
      consecutiveMisses: 3,
      summary: `It missed 3 health checks in a row. ${blast.length} services that need it are affected too. This is a drill with simulated services.`,
    };
    setActiveIncident(newIncident);

    // Start continuous /alert.mp3 audio loop and open Alert: Node Failure popup toast
    startAlertAudio(target.id, target.name, incidentId);

    // Broadcast to notificationHub
    notificationHub.broadcastIncident({
      id: incidentId,
      nodeId: target.id,
      nodeName: target.name,
      type: target.type,
      timestamp: new Date().toISOString(),
      severity: 'critical',
    });

    setAiLogs((prev) => [
      ...prev,
      `🚨 Incident ${incidentId}: ${target.name} missed 3 health checks in a row (simulated).`,
      `Also affected: ${blast.length ? blast.join(', ') : 'nothing else'}.`,
      autoRemediate ? 'Auto-Remedy is on, so a recovery is starting.' : 'Auto-Remedy is off. Turn it on or choose "Recover now".',
    ]);
    if (autoRemediate) recoverDrill(target.id);
  };

  // Ends the drill and brings the simulated services back
  const endDrill = () => {
    recovery.clear();
    stopAlertAudio();
    closeAlertToast();
    if (activeIncident) {
      [activeIncident.targetNode, ...activeIncident.blastRadius].forEach((id) => clusterState.setNodeStatus(id, 'healthy'));
    }
    setActiveIncident(null);
    setServices((prev) =>
      prev.map((s) => ({ ...s, status: 'healthy', latencyMs: healthyLatency(s.type), errorRate: 0, consecutiveMisses: 0 }))
    );
    setAiLogs((prev) => [...prev, 'Drill ended. All simulated services are healthy.']);
  };

  const dagRecoveryYaml =
    isCustomPipelineActive && pipelineValidation.isValid
      ? serializePipelineToYaml(
          pipelineValidation.pipelineName,
          pipelineValidation.nodes,
          pipelineValidation.topologicalLevels,
          customBlastRadiusMap
        )
      : defaultRecoveryYaml(activeIncident?.id, activeIncident?.targetNode);

  const isFiring = activeIncident?.status === 'FIRING';
  const latestTelemetry = telemetryHistory[telemetryHistory.length - 1];

  return (
    <motion.div
      variants={containerVariants}
      initial={false}
      animate="visible"
      className={cn('horizon-observability-page space-y-6 font-sans w-full max-w-7xl mx-auto pb-16', className)}
    >
      <PageHeader
        title="Observability"
        description="Take a simulated service down, see the alert, and watch Horizon bring it back. Risky steps wait for your approval."
        art="pulse"
      />

      {/* Sound Controls */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap items-center justify-between gap-3 text-xs border-b border-[#EADCC9] pb-3"
      >
        <h2 className="text-xl font-semibold">Run a failure drill</h2>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSoundEnabled((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FAF3EA] border border-[#E5D7C5] hover:bg-[#F4EBE0] transition-colors text-[#5A4E44] cursor-pointer"
            title="Toggle PagerDuty alert sound chime"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-[#0047AB]" /> : <VolumeX className="w-3.5 h-3.5 text-stone-600" />}
            <span>Alert Audio: {soundEnabled ? 'ON' : 'MUTED'}</span>
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-mono text-emerald-800 font-semibold">Simulated telemetry</span>
          </div>
        </div>
      </motion.div>

      {/* Drill controls */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap items-center gap-2.5 rounded-3xl border border-[#EADCC9] bg-white p-6 shadow-md"
      >
        {/* Target Node Dropdown */}
        <div className="flex items-center gap-2 bg-[#FAF3EA] px-3 py-1.5 rounded-xl border border-[#E5D7C5]">
          <span className="text-xs font-semibold text-[#6E6258]">Target Node:</span>
          <select
            aria-label="Service to fail"
            value={activeDrill}
            onChange={(e) => setActiveDrill(e.target.value)}
            className="bg-white text-xs font-mono font-semibold text-[#1A1A1A] px-2 py-1 rounded-lg border border-[#D5C4B1] focus:outline-none focus:ring-1 focus:ring-[#0047AB] cursor-pointer max-w-[220px] truncate"
          >
            {services.map((svc) => (
              <option key={svc.id} value={svc.id}>
                {svc.name} ({svc.type})
              </option>
            ))}
          </select>
        </div>

        {/* Simulate Breach Button */}
        <button
          onClick={() => triggerOutageSimulation(activeDrill)}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 shadow-md cursor-pointer flex items-center gap-2 transition-all active:scale-95"
        >
          <Flame className="w-4 h-4 text-white" />
          <span>Fail this service</span>
        </button>

        <button
          onClick={endDrill}
          className="px-3 py-2 rounded-xl text-xs font-semibold text-[#5A4E44] bg-[#FAF3EA] hover:bg-[#F2E5D5] border border-[#E5D7C5] transition-all cursor-pointer flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>End the drill</span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={autoRemediate}
          onClick={() => changeAutoRemediate(!autoRemediate)}
          className={cn(
            'min-h-11 px-3 rounded-xl text-xs font-semibold border cursor-pointer',
            autoRemediate ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-[#FAF3EA] border-[#E5D7C5] text-[#5A4E44]'
          )}
        >
          Auto-Remedy: {autoRemediate ? 'ON' : 'OFF'}
        </button>
      </motion.div>

      {/* Alert */}
      <AnimatePresence>
        {activeIncident && (
          <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.2 }}>
            <DrillAlert
              incident={activeIncident}
              resolved={activeIncident.status === 'RESOLVED'}
              run={recovery.run}
              busy={recovery.busy || isDeploying}
              error={recovery.error}
              onRecover={() => recoverDrill(activeIncident.targetNode)}
              onDecide={recovery.decide}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4 Metric Status Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* SLA Status */}
        <Card className={cn('p-4 border transition-colors', isFiring ? 'border-red-400 bg-red-50/50' : 'border-[#EADCC9] bg-white')}>
          <div className="flex items-center justify-between text-xs text-[#6E6258] mb-1">
            <span className="font-semibold tracking-wider">Cluster status</span>
            <Radio className={cn('w-4 h-4', isFiring ? 'text-red-600 animate-pulse' : 'text-emerald-700')} />
          </div>
          <div className="text-xl font-semibold text-[#1A1A1A]">{isFiring ? 'Outage' : 'All healthy'}</div>
          <div className="text-xs font-mono text-[#6E6258] mt-1">
            {isFiring ? 'Simulated drill' : `${services.length} simulated services answering`}
          </div>
        </Card>

        {/* Latency & Wave */}
        <Card className={cn('p-4 border transition-colors', isFiring ? 'border-amber-400 bg-amber-50/50' : 'border-[#EADCC9] bg-white')}>
          <div className="flex items-center justify-between text-xs text-[#6E6258] mb-1">
            <span className="font-semibold tracking-wider">Latency</span>
            <Activity className="w-4 h-4 text-[#0047AB]" />
          </div>
          <div className="text-xl font-semibold text-[#1A1A1A]">
            {latestTelemetry.latencyMs} <span className="text-xs font-normal text-[#6E6258]">ms</span>
          </div>
          <div className="text-xs font-mono text-[#6E6258] mt-1">Baseline: 12ms | target: &lt;50ms</div>
        </Card>

        {/* 3-Miss Sliding Window Flapping Guard */}
        <Card className="p-4 border border-[#EADCC9] bg-white">
          <div className="flex items-center justify-between text-xs text-[#6E6258] mb-1">
            <span className="font-semibold tracking-wider">Flapping Guard</span>
            <ShieldCheck className="w-4 h-4 text-[#0047AB]" />
          </div>
          <div className="text-xl font-semibold text-[#1A1A1A] flex items-center gap-2">
            <span>3-Miss Window</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((slot) => {
                const filled = (activeIncident?.consecutiveMisses || 0) >= slot;
                return (
                  <span
                    key={slot}
                    className={cn(
                      'w-3 h-3 rounded-full border',
                      filled ? 'bg-red-500 border-red-700 animate-ping' : 'bg-emerald-100 border-emerald-300'
                    )}
                  />
                );
              })}
            </div>
          </div>
          <div className="text-xs font-mono text-[#6E6258] mt-1">Alerts only after 3 misses in a row</div>
        </Card>
      </motion.div>

      <PipelineYamlEditor
        customYaml={customYaml}
        pipelineValidation={pipelineValidation}
        manifestChecksums={manifestChecksums}
        deployProgress={deployProgress}
        isDeploying={isDeploying}
        isCustomPipelineActive={isCustomPipelineActive}
        activePipelineName={activePipelineName}
        autoRemediate={autoRemediate}
        onYamlChange={handleYamlChange}
        onAutoRemediateChange={changeAutoRemediate}
        onDeploy={() => deployPipeline()}
        onReset={resetToDefaultCluster}
      >
        {deployProgress && <DeploySteps deployProgress={deployProgress} onAutoRemediateChange={changeAutoRemediate} />}
        {pipelineValidation.isValid && pipelineValidation.nodes.length > 0 && (
          <FailureCards
            pipelineValidation={pipelineValidation}
            deployProgress={deployProgress}
            services={services}
            activeDrill={activeDrill}
            onFail={triggerOutageSimulation}
          />
        )}
      </PipelineYamlEditor>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <LatencyChart telemetryHistory={telemetryHistory} isFiring={isFiring} />
          <ProbeTable services={services} onFail={triggerOutageSimulation} />
        </div>
        <div className="lg:col-span-5 flex flex-col">
          <DetailsPanel
            tab={detailsTab}
            aiLogs={aiLogs}
            dagRecoveryYaml={dagRecoveryYaml}
            k8sManifests={k8sManifests}
            onTabChange={setDetailsTab}
          />
        </div>
      </div>

      <AlertSoundToast
        isOpen={isAlertToastOpen}
        nodeName={failingNodeDetails?.name || 'Unknown service'}
        nodeId={failingNodeDetails?.id}
        incidentId={failingNodeDetails?.incidentId}
        isSounding={isAlertSounding}
        isSilenced={isAlertSilenced}
        onStopAlert={stopAlertAudio}
        onDismiss={closeAlertToast}
      />
    </motion.div>
  );
};
