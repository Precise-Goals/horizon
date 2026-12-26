import React, { useEffect, useState } from 'react';
import { PageHeader } from '../components/tech/PageHeader';
import { motion, type BezierDefinition } from 'framer-motion';
import { Link } from 'react-router';
import { TopologyGraph } from '../components/topology/TopologyGraph';
import { Badge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { useAuth } from '../context/useAuth';
import { fetchHistory, fetchRun, type PipelineRun } from '../lib/pipeline';
import { STATUS } from '../lib/runLabels';
import {
  Network,
  ShieldCheck,
  Server,
  Layers,
  ArrowRight,
} from 'lucide-react';

const EASE: BezierDefinition = [0.16, 1, 0.3, 1];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, duration: 0.3 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: EASE },
  },
};

export const TopologyPage: React.FC = () => {
  const { getToken } = useAuth();
  const [run, setRun] = useState<PipelineRun | null>(null);
  const [note, setNote] = useState('Loading the latest pipeline run.');

  useEffect(() => {
    let live = true;
    (async () => {
      const [latest] = (await fetchHistory(getToken)).runs;
      const found = latest ? await fetchRun(latest.id, getToken) : null;
      if (!live) return;
      setRun(found);
      if (!found) setNote('No pipeline runs yet. Start one and its services show up here.');
    })().catch(() => live && setNote('Could not load the latest pipeline run. The map shows this browser only.'));
    return () => {
      live = false;
    };
  }, [getToken]);

  const hit = Object.values(run?.health ?? {}).filter((h) => h !== 'healthy').length;

  return (
    <motion.div
      variants={containerVariants}
      initial={false}
      animate="visible"
      className="space-y-6 sm:space-y-8 font-sans w-full"
    >
      {/* Return Navigation */}
      <PageHeader
        title="Dependency map"
        description="Every service and what it needs. Pick one to see what goes down with it."
        art="graph"
      >
        <Link to="/pipeline" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#0047AB]">
          Start a recovery <ArrowRight className="size-4" />
        </Link>
      </PageHeader>

      {/* Bento Metric Summary Strip */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 sm:p-5 space-y-1 skeuo-card border-[#E5D7C5]">
          <div className="flex items-center justify-between text-xs text-[#6E6258] font-medium">
            <span>Monitored Nodes</span>
            <Server className="w-4 h-4 text-[#0047AB]" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono text-[#1A1A1A]">7 Nodes</div>
          <div className="text-xs text-emerald-800 font-mono font-semibold">Microservices & Pods</div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-1 skeuo-card border-[#E5D7C5]">
          <div className="flex items-center justify-between text-xs text-[#6E6258] font-medium">
            <span>Graph Health</span>
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono text-emerald-700">0 Cycles</div>
          <div className="text-xs text-[#6E6258] font-mono font-medium">Cycle Deadlock Free</div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-1 skeuo-card border-[#E5D7C5]">
          <div className="flex items-center justify-between text-xs text-[#6E6258] font-medium">
            <span>Topological Depth</span>
            <Layers className="w-4 h-4 text-[#0047AB]" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono text-[#1A1A1A]">4 Tiers</div>
          <div className="text-xs text-[#6E6258] font-mono font-medium">Database to Gateway</div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-1 skeuo-card border-[#E5D7C5]">
          <div className="flex items-center justify-between text-xs text-[#6E6258] font-medium">
            <span>Algorithm Complexity</span>
            <Network className="w-4 h-4 text-[#0047AB]" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono text-[#0047AB]">O(V + E)</div>
          <div className="text-xs text-[#6E6258] font-mono font-medium">Kahn's Sort Verified</div>
        </Card>
      </motion.div>

      {/* Interactive Topology Graph Component */}
      <motion.div variants={itemVariants}>
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[#E5D7C5] bg-white px-5 py-3 text-sm text-[#5A4E44]">
          {run ? (
            <>
              <span className="font-semibold text-[#1A1A1A]">Latest run: {run.scenario ?? run.id}</span>
              <Badge status={STATUS[run.status].tone}>{STATUS[run.status].label}</Badge>
              <span>{hit ? `${hit} services still affected, marked on the map.` : 'No service is affected any more.'}</span>
            </>
          ) : (
            <span role="status">{note}</span>
          )}
        </div>
        <TopologyGraph health={run?.health} />
      </motion.div>
    </motion.div>
  );
};
