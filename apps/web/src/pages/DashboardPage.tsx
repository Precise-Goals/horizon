import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../components/tech/PageHeader';
import { motion } from 'framer-motion';
import { MetricWidget } from '../components/dashboard/MetricWidget';
import { CommandBar } from '../components/copilot/CommandBar';
import { SystemHealthOverview } from '../components/dashboard/SystemHealthOverview';
import { RecentActivityWidget } from '../components/dashboard/RecentActivityWidget';
import { RestoreOrderCard } from '../components/dashboard/RestoreOrderCard';
import { WarRoomWidget } from '../components/dashboard/WarRoomWidget';
import { Button } from '../components/common/Button';
import { useAuth } from '../context/useAuth';
import { fetchNodes } from '../lib/api';
import { fetchHistory, type RunHistory } from '../lib/pipeline';
import { autonomousWatchdog, type WatchdogMetrics } from '../engine/watchdog';
import { dockerBridge, type DockerBridgeStatus } from '../engine/dockerBridge';
import type { SystemNode } from '../types';
import {
  Clock,
  Activity,
  Server,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  Cpu,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Zap,
  Network,
  Terminal,
} from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '../lib/utils';
import type { BezierDefinition } from 'framer-motion';

/* ─── Animation variants ─── */
const EASE: BezierDefinition = [0.16, 1, 0.3, 1];

const containerVariants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05, duration: 0.3 } },
};
const itemVariants = {
  hidden:  { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } },
};

export const DashboardPage: React.FC = () => {
  const [nodes, setNodes] = useState<SystemNode[]>([]);
  const [loading, setLoading] = useState(true);
  const { getToken } = useAuth();
  const [runs, setRuns] = useState<RunHistory['stats'] | null>(null);
  const [runsNote, setRunsNote] = useState('Loading');
  const [lastCheckTime, setLastCheckTime] = useState('-');
  const [watchdogMetrics, setWatchdogMetrics] = useState<WatchdogMetrics>(
    () => autonomousWatchdog.getMetrics()
  );
  const [dockerStatus, setDockerStatus] = useState<DockerBridgeStatus>(
    () => dockerBridge.getStatus()
  );

  /* subscribe to live engine events */
  useEffect(() => {
    const unsub       = autonomousWatchdog.subscribe(() => setWatchdogMetrics(autonomousWatchdog.getMetrics()));
    const unsubDocker = dockerBridge.subscribe(() => setDockerStatus(dockerBridge.getStatus()));
    return () => { unsub(); unsubDocker(); };
  }, []);

  const loadData = useCallback(async () => {
    try {
      setNodes(await fetchNodes());
      setLastCheckTime(new Date().toLocaleTimeString());
    } catch {
      /* in-memory engine fallback */
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRuns = useCallback(async () => {
    try {
      setRuns((await fetchHistory(getToken)).stats);
    } catch {
      setRuns(null);
      setRunsNote('The server did not answer');
    }
  }, [getToken]);

  useEffect(() => {
    void loadRuns();
    const interval = setInterval(loadRuns, 30_000);
    return () => clearInterval(interval);
  }, [loadRuns]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5_000);
    return () => clearInterval(interval);
  }, [loadData]);

  /* Derived metrics */
  const downCount     = nodes.filter((n) => n.status === 'down' || n.status === 'degraded').length;
  const healthyCount  = nodes.filter((n) => n.status === 'healthy').length;

  return (
    <motion.div
      variants={containerVariants}
      initial={false}
      animate="visible"
      className="horizon-dashboard space-y-7 text-[#1A1A1A] w-full"
    >
      {/* ── Page Header ── */}
      <motion.div variants={itemVariants} className="horizon-dashboard-header flex flex-col gap-4">
        <PageHeader
          title="Dashboard"
          description={
            <>
              Health of every simulated service, open incidents and the next step. Last checked{' '}
              <span className="font-mono">{lastCheckTime}</span>
            </>
          }
          art="pulse"
        />

        {/* Action strip */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => autonomousWatchdog.toggleSentinel()}
            className={cn(
              'gap-2 text-xs font-semibold',
              watchdogMetrics.isSentinelActive && 'bg-[#FEF6E7] text-[#B45309] border-[#D97706]/35'
            )}
            title="Toggle chaos injection for live evaluator demo"
          >
            <Zap className={cn('w-3.5 h-3.5', watchdogMetrics.isSentinelActive && 'text-[#D97706] animate-pulse')} />
            {watchdogMetrics.isSentinelActive ? 'Sentinel Active' : 'Chaos Sentinel'}
          </Button>

          <Link to="/observability">
            <Button variant="secondary" size="sm" className="gap-2 text-xs font-semibold text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100 shadow-xs">
              <Activity className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
              Observability & PagerDuty
            </Button>
          </Link>

          <Link to="/architect">
            <Button variant="secondary" size="sm" className="gap-2 text-xs font-semibold text-[#0047AB] border-[#0047AB]/20">
              <Sparkles className="w-3.5 h-3.5 text-[#0047AB]" />
              AI Architect
            </Button>
          </Link>

          <Link to="/docs">
            <Button variant="secondary" size="sm" className="gap-2 text-xs font-semibold text-[#0047AB] border-[#0047AB]/20">
              <Terminal className="w-3.5 h-3.5 text-[#0047AB]" />
              MCP & Docs
            </Button>
          </Link>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => { void loadData(); void loadRuns(); }}
            className="gap-2 text-xs font-semibold"
            title="Poll endpoints immediately"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            Refresh
          </Button>

          <Link to="/recovery">
            <Button variant="primary" size="sm" className="gap-2 text-xs font-semibold">
              <RotateCcw className="w-3.5 h-3.5" />
              Orchestrate
            </Button>
          </Link>
        </div>
      </motion.div>

      {/* ── Sarvam AI Copilot Command Bar ── */}
      <motion.div variants={itemVariants}>
        <CommandBar />
      </motion.div>

      {/* ── KPI Metric Bento Row ── */}
      <motion.div variants={itemVariants} className="horizon-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricWidget
          title="Healthy services"
          value={`${healthyCount} of ${nodes.length}`}
          trend={downCount === 0 ? 'No outages' : `${downCount} with problems`}
          isPositive={downCount === 0}
          icon={<Server className="w-4 h-4 text-[#0047AB]" />}
          subtitle="Simulated services"
        />
        <MetricWidget
          title="Pipeline runs"
          value={runs ? runs.total : '-'}
          icon={<Activity className="w-4 h-4 text-[#0047AB]" />}
          subtitle={runs ? `${runs.results.recovered ?? 0} recovered` : runsNote}
        />
        <MetricWidget
          title="Waiting for approval"
          value={runs ? (runs.results.waiting ?? 0) : '-'}
          icon={<Clock className="w-4 h-4 text-[#0047AB]" />}
          subtitle={runs ? 'Open Pipeline to decide' : runsNote}
        />
        <MetricWidget
          title="Attacks blocked"
          value={runs ? (runs.results.blocked ?? 0) : '-'}
          icon={<AlertTriangle className="w-4 h-4 text-[#0047AB]" />}
          subtitle={runs ? `${runs.results.needs_person ?? 0} other runs passed to a person` : runsNote}
        />
      </motion.div>

      {/* ── Main Bento: Health Matrix + Activity Stream ── */}
      <motion.div variants={itemVariants} className="horizon-health-grid grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* System health: occupies 2/3 */}
        <div className="xl:col-span-2">
          <SystemHealthOverview />
        </div>
        {/* Activity feed: 1/3 */}
        <div className="flex flex-col gap-5 xl:col-span-1">
          <RecentActivityWidget />
          <RestoreOrderCard className="flex-1" />
        </div>
      </motion.div>

      {/* ── War Room Incident Feed ── */}
      <motion.div variants={itemVariants}>
        <WarRoomWidget />
      </motion.div>

      {/* ── Infrastructure Status Strip (Features Cobalt Blue Patch in between) ── */}
      <motion.div variants={itemVariants} className="horizon-infra-strip grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* 1. Docker Agent / Hybrid Engine (Porcelain Card) */}
        <div className="skeuo-card rounded-[2rem] p-5 flex items-center gap-3.5">
          <div
            className={cn(
              'p-2.5 rounded-xl border flex-shrink-0',
              dockerStatus.connected
                ? 'bg-[#EBF7EE] border-[#0B7A45]/25 text-[#0B7A45]'
                : 'bg-[#EBF1FA] border-[#0047AB]/25 text-[#0047AB]'
            )}
          >
            <Cpu className="w-4 h-4" aria-label="Execution engine" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-sm font-semibold text-[#1A1A1A] truncate">
                {dockerStatus.connected ? 'Docker Agent' : 'Simulation Engine'}
              </span>
              <span className={cn(
                'flex-shrink-0 text-xs font-mono font-semibold px-1.5 py-0.5 rounded-md',
                dockerStatus.connected
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-blue-100 text-blue-800'
              )}>
                {dockerStatus.connected ? 'LIVE' : 'SIM'}
              </span>
            </div>
            <p className="text-xs text-[#666666] font-mono">
              {dockerStatus.connected
                ? '5 containers monitored on :5174'
                : 'In-memory deterministic sandbox'}
            </p>
          </div>
        </div>

        {/* 2. Audit log */}
        <div className="cobalt-patch rounded-[2rem] p-5 flex items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-2.5 rounded-xl bg-white/15 border border-white/20 text-white flex-shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-white">Audit log</span>
              <p className="text-xs">Every action, hash-linked</p>
            </div>
          </div>
          <Link to="/audit" className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-white hover:underline">
            View <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* 3. Dependency DAG (Porcelain Card) */}
        <div className="skeuo-card rounded-[2rem] p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#EBF7EE] border border-[#0B7A45]/25 text-[#0B7A45] flex-shrink-0">
              <Network className="w-4 h-4" aria-label="Topology DAG" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#1A1A1A] mb-0.5 truncate">Dependency DAG</div>
              <p className="text-xs text-[#666666] truncate">Blast radius & recovery order</p>
            </div>
          </div>
          <Link
            to="/topology"
            className="flex-shrink-0 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-[#0047AB] hover:underline"
            aria-label="Open DAG topology view"
          >
            View <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
};
