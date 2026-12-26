import React, { useMemo, useState } from 'react';
import { clusterState } from '../../engine/state';
import { cn } from '../../lib/utils';

/** Left and top position in percent. Services further right depend on services to their left. */
const SPOTS: Record<string, [number, number]> = {
  'db-primary': [11, 50],
  'kafka-queue': [35, 14],
  'redis-cache': [35, 80],
  'auth-service': [56, 50],
  'payment-worker': [62, 16],
  'api-gateway': [76, 84],
  'web-frontend': [90, 58],
};

interface RecoveryExplorerProps {
  className?: string;
}

/** Picks a failed service and shows the real blast radius and restore order from the engine. */
export const RecoveryExplorer: React.FC<RecoveryExplorerProps> = ({ className }) => {
  const [failed, setFailed] = useState('db-primary');
  const nodes = clusterState.getNodes().filter((n) => SPOTS[n.id]);
  const name = (id: string) => nodes.find((n) => n.id === id)?.name ?? id;

  const { hit, order } = useMemo(() => {
    const graph = clusterState.getGraph();
    const affected = new Set([failed, ...graph.computeBlastRadius(failed).affectedNodeIds]);
    return { hit: affected, order: graph.getTopologicalRecoveryOrder().filter((id) => affected.has(id)) };
  }, [failed]);

  return (
    <div className={cn('grid gap-8 lg:grid-cols-[1.7fr_1fr]', className)}>
      <div>
        <p className="mb-3 text-sm">Pick a service to fail.</p>
        <div className="relative grid grid-cols-2 gap-2 sm:block sm:h-96">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 hidden size-full sm:block">
            {nodes.flatMap((n) =>
              n.dependencies
                .filter((d) => SPOTS[d])
                .map((d) => {
                  const [x1, y1] = SPOTS[d];
                  const [x2, y2] = SPOTS[n.id];
                  const live = hit.has(d) && hit.has(n.id);
                  return (
                    <path
                      key={`${d}-${n.id}`}
                      d={`M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`}
                      fill="none"
                      stroke={live ? '#FFD166' : '#fff'}
                      strokeOpacity={live ? 1 : 0.35}
                      strokeWidth={live ? 2.5 : 1.5}
                      vectorEffect="non-scaling-stroke"
                      className={live ? 'tech-flow' : undefined}
                    />
                  );
                })
            )}
          </svg>
          {nodes.map((n) => {
            const down = n.id === failed;
            const step = order.indexOf(n.id) + 1;
            return (
              <button
                key={n.id}
                type="button"
                aria-pressed={down}
                onClick={() => setFailed(n.id)}
                style={{ left: `${SPOTS[n.id][0]}%`, top: `${SPOTS[n.id][1]}%` }}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold sm:absolute sm:-translate-x-1/2 sm:-translate-y-1/2 sm:max-w-40',
                  down
                    ? 'border-white bg-[#B91C1C] text-white'
                    : step
                      ? 'border-[#FFD166] bg-[#FFF3D1] text-[#1A1A1A]'
                      : 'border-white/40 bg-[#003380] text-white hover:border-white'
                )}
              >
                {step > 0 && <span className="font-mono text-base tabular-nums">{step}</span>}
                {n.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-[#00265F] p-6" aria-live="polite">
        <h3 className="text-lg font-semibold text-white">
          {order.length === 1 ? 'Nothing else goes down' : `${order.length - 1} more ${order.length === 2 ? 'service goes' : 'services go'} down`}
        </h3>
        <p className="mt-1 text-sm">Horizon restores them in this order:</p>
        <ol className="mt-4 space-y-2.5">
          {order.map((id, i) => (
            <li key={id} className="flex items-baseline gap-3 text-base">
              <span className="w-5 font-mono font-semibold text-[#FFD166] tabular-nums">{i + 1}</span>
              {name(id)}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};
