import React from 'react';
import { PageHeader } from '../components/tech/PageHeader';
import { motion, type BezierDefinition } from 'framer-motion';
import { Link } from 'react-router';
import { TopologyGraph } from '../components/topology/TopologyGraph';
import { Card } from '../components/common/Card';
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
        <Link to="/recovery" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#0047AB]">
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
        <TopologyGraph />
      </motion.div>
    </motion.div>
  );
};
