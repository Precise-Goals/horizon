import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { clusterState } from '../../engine/state';
import { cn } from '../../lib/utils';
import { PageArt } from '../tech/PageArt';

/** The order Horizon would bring services back in, straight from the engine. The dashboard re-renders it on every poll. */
export const RestoreOrderCard: React.FC<{ className?: string }> = ({ className }) => {
  const nodes = clusterState.getNodes();
  const order = clusterState.getGraph().getTopologicalRecoveryOrder();
  return (
    <section className={cn('tech-band relative flex flex-col overflow-hidden rounded-[2.25rem] bg-[#0047AB] p-7 text-white', className)}>
      <PageArt kind="graph" className="mx-auto w-full max-w-72" />
      <h3 className="mt-5 text-xl font-semibold text-white">Restore order</h3>
      <p className="mt-1 text-sm">If everything failed, services would come back like this.</p>
      <ol className="mt-4 space-y-2 text-base">
        {order.map((id, i) => {
          const node = nodes.find((n) => n.id === id);
          const isUp = node?.status === 'healthy';
          return (
            <li key={id} className="flex items-baseline gap-3">
              <span className="w-4 font-mono font-semibold text-[#FFD166]">{i + 1}</span>
              <span className="flex-1">{node?.name ?? id}</span>
              {!isUp && <span className="rounded-md bg-white px-2 text-sm font-semibold text-[#B91C1C]">{node?.status}</span>}
            </li>
          );
        })}
      </ol>
      <Link to="/topology" className="mt-auto inline-flex min-h-11 items-center gap-2 pt-4 text-sm font-semibold hover:underline">
        Open the dependency map <ArrowRight className="size-4" />
      </Link>
    </section>
  );
};
