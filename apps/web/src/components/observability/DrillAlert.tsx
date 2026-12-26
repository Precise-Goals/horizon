import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import type { PipelineRun } from '../../lib/pipeline';
import { plain, STATUS } from '../../lib/runLabels';
import { cn } from '../../lib/utils';

export interface DrillAlertProps {
  incident: { id: string; title: string; summary: string; blastRadius: string[] };
  resolved: boolean;
  run: PipelineRun | null;
  busy: boolean;
  error: string;
  onRecover: () => void;
  onDecide: (stepId: number, approve: boolean) => void;
  className?: string;
}

const BUTTON =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:cursor-default disabled:opacity-60';

/** The alert for a failure drill, and the recovery run that answers it. */
export const DrillAlert: React.FC<DrillAlertProps> = ({ incident, resolved, run, busy, error, onRecover, onDecide, className }) => {
  const waiting = run?.status === 'waiting' ? run.plan.find((s) => s.status === 'waiting') : undefined;
  const stage = run?.stages.find((s) => s.status === 'running');
  const steps = run?.plan.filter((s) => s.status === 'done').length ?? 0;
  const progress = !run
    ? busy
      ? 'Starting a recovery run.'
      : ''
    : run.status === 'running'
      ? `${stage?.label ?? 'Working'}${steps ? `, ${steps} of ${run.plan.length} steps done` : ''}.`
      : run.message;

  return (
    <section
      aria-label={resolved ? 'Resolved alert' : 'Active alert'}
      className={cn(
        'flex flex-col justify-between gap-4 rounded-2xl p-5 text-white md:flex-row md:items-center',
        resolved ? 'bg-[#166534]' : 'bg-[#B91C1C]',
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <p className="font-mono text-sm">{incident.id}, simulated</p>
        <h3 className="text-lg font-semibold !text-white">{resolved ? 'Every affected service is healthy again' : incident.title}</h3>
        {!resolved && <p className="max-w-3xl text-sm">{incident.summary}</p>}
        {!resolved && incident.blastRadius.length > 0 && <p className="text-sm">Also affected: {incident.blastRadius.join(', ')}</p>}
        <p role="status" className="text-sm font-semibold">
          {progress && (run ? `${STATUS[run.status].label}: ${progress}` : progress)}
        </p>
        {waiting && (
          <p className="text-sm">
            Step {waiting.id}: {plain(waiting.action)} on {waiting.serviceName}. {waiting.text}. Source: {waiting.source}.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold">
            {error}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap gap-3">
        {waiting && (
          <>
            <button type="button" disabled={busy} onClick={() => onDecide(waiting.id, true)} className={cn(BUTTON, 'bg-white text-[#0047AB]')}>
              Approve step {waiting.id}
            </button>
            <button type="button" disabled={busy} onClick={() => onDecide(waiting.id, false)} className={cn(BUTTON, 'border border-white')}>
              Decline and stop
            </button>
          </>
        )}
        {!resolved && !busy && (!waiting || error) && (
          <button type="button" onClick={onRecover} className={cn(BUTTON, 'bg-white text-[#0047AB]')}>
            {run || error ? 'Try the recovery again' : 'Recover now'}
          </button>
        )}
        {run && (
          <Link to="/pipeline" className={cn(BUTTON, 'border border-white')}>
            Open the Pipeline page <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
    </section>
  );
};
