import React from 'react';
import { Check, CircleDashed, Loader2, UserCheck, X } from 'lucide-react';
import { Card } from '../common/Card';
import type { PipelineRun, StageStatus } from '../../lib/pipeline';
import { ms, STATUS } from '../../lib/runLabels';
import { cn } from '../../lib/utils';

const StageIcon: React.FC<{ status: StageStatus }> = ({ status }) => {
  const common = 'size-4';
  if (status === 'passed') return <Check className={common} />;
  if (status === 'running') return <Loader2 className={cn(common, 'motion-safe:animate-spin')} />;
  if (status === 'pending') return <CircleDashed className={common} />;
  if (status === 'waiting' || status === 'needs_person') return <UserCheck className={common} />;
  return <X className={common} />;
};

const stageColour = (status: StageStatus) =>
  status === 'passed' ? 'bg-[#0B7A45] text-white'
  : status === 'running' ? 'bg-[#0047AB] text-white'
  : status === 'pending' ? 'bg-[#F3E9DD] text-[#5A4E44]'
  : status === 'waiting' || status === 'needs_person' ? 'bg-[#FFD166] text-[#1A1A1A]'
  : 'bg-[#B91C1C] text-white';

interface RunStagesProps {
  run: PipelineRun;
  className?: string;
}

export const RunStages: React.FC<RunStagesProps> = ({ run, className }) => (
  <Card className={cn('p-6', className)}>
    <h2 className="text-xl font-semibold">Stages</h2>
    <ol className="mt-5">
      {run.stages.map((stage, i) => (
        <li key={stage.id} className="relative flex gap-4 pb-5 last:pb-0">
          {i < run.stages.length - 1 && <span aria-hidden="true" className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-[#EADCC9]" />}
          <span className={cn('z-10 flex size-8 shrink-0 items-center justify-center rounded-full', stageColour(stage.status))}>
            <StageIcon status={stage.status} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="text-base font-semibold">
                {stage.label}
                <span className="sr-only">: {STATUS[stage.status].label}</span>
              </h3>
              {stage.ms !== null && <span className="font-mono text-sm tabular-nums text-[#5A4E44]">{ms(stage.ms)}</span>}
            </div>
            {stage.summary && <p className="text-sm text-[#5A4E44]">{stage.summary}</p>}
            {stage.model && (
              <p className="text-sm text-[#5A4E44]">
                {stage.model.name}
                {stage.model.tokensIn !== null && `, ${stage.model.tokensIn} tokens in, ${stage.model.tokensOut} out`}
              </p>
            )}
            {!!stage.detail.refused?.length && (
              <ul className="mt-2 space-y-1 text-sm text-[#991B1B]">
                {stage.detail.refused.map((r, n) => (
                  <li key={n}>
                    <span className="break-words font-mono">{r.step}</span>: {r.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  </Card>
);
