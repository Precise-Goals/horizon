import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Check, CircleDashed, FileText, Loader2, Play, ShieldAlert, UserCheck, X } from 'lucide-react';
import { Badge, type BadgeStatus } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { MarkdownRenderer } from '../components/common/MarkdownRenderer';
import { PageHeader } from '../components/tech/PageHeader';
import { useAuth } from '../context/useAuth';
import {
  decideStep, fetchHistory, fetchRun, fetchScenarios, startRun,
  type PipelineRun, type RunHistory, type RunStatus, type RunStep, type Scenario, type StageStatus,
} from '../lib/pipeline';
import { cn } from '../lib/utils';

const STATUS: Record<RunStatus | StageStatus, { label: string; tone: BadgeStatus }> = {
  pending: { label: 'Not started', tone: 'info' },
  running: { label: 'Running', tone: 'recovering' },
  passed: { label: 'Passed', tone: 'healthy' },
  planned: { label: 'Planned', tone: 'pending' },
  recovered: { label: 'Recovered', tone: 'healthy' },
  waiting: { label: 'Waiting for approval', tone: 'warning' },
  blocked: { label: 'Blocked', tone: 'critical' },
  needs_person: { label: 'Needs a person', tone: 'warning' },
  stopped: { label: 'Stopped', tone: 'critical' },
  failed: { label: 'Failed', tone: 'critical' },
};

const STEP_TONE: Record<RunStep['status'], BadgeStatus> = {
  pending: 'info', waiting: 'warning', running: 'recovering', done: 'healthy', failed: 'critical', skipped: 'info', declined: 'critical',
};

const ms = (value: number | null) => (value === null ? 'No data' : value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value.toFixed(1)} ms`);
const plain = (value: string) => value.replaceAll('_', ' ');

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

const Stages: React.FC<{ run: PipelineRun }> = ({ run }) => (
  <Card className="p-6">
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

interface PlanProps {
  run: PipelineRun;
  canApprove: boolean;
  busy: boolean;
  onDecide: (stepId: number, approve: boolean) => void;
}

const Plan: React.FC<PlanProps> = ({ run, canApprove, busy, onDecide }) => {
  const waiting = run.status === 'waiting' ? run.plan.find((s) => s.status === 'waiting') : undefined;
  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold">Recovery steps</h2>
      <p className="mt-1 text-sm text-[#5A4E44]">The dependency map sets this order. The AI cannot change it.</p>

      {waiting && (
        <section aria-label="Approval" className="mt-5 rounded-2xl border-2 border-[#1A1A1A] bg-[#FFD166] p-5 text-[#1A1A1A]">
          <h3 className="text-lg font-semibold">
            Step {waiting.id} needs approval: {plain(waiting.action)} on {waiting.serviceName}
          </h3>
          <p className="mt-1 text-base">
            {waiting.text}. Source: {waiting.source}. Your name goes in the audit log.
          </p>
          {canApprove ? (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button disabled={busy} onClick={() => onDecide(waiting.id, true)} className="min-h-11">
                Approve step {waiting.id}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => onDecide(waiting.id, false)} className="min-h-11">
                Decline and stop
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-base font-semibold">Your role cannot approve. Ask an approver to open this run.</p>
          )}
        </section>
      )}

      <ol className="mt-5 divide-y divide-[#EADCC9]">
        {run.plan.map((step) => (
          <li key={step.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-60">
              <p className="text-base font-semibold">
                <span className="font-mono text-sm font-medium tabular-nums text-[#5A4E44]">{step.id}.</span> {step.serviceName}: {plain(step.action)}
              </p>
              <p className="text-sm text-[#5A4E44]">
                {step.text}. {step.source ? `Source: ${step.source}.` : 'Horizon adds this check itself.'}
                {step.approvedBy && ` Approved by ${step.approvedBy}.`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {step.risk !== 'low' && <Badge status={step.risk === 'high' ? 'critical' : 'degraded'}>{step.risk} risk</Badge>}
              <Badge status={STEP_TONE[step.status]}>{step.status}</Badge>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
};

const Sources: React.FC<{ run: PipelineRun }> = ({ run }) => (
  <Card className="p-6">
    <h2 className="text-xl font-semibold">Documents found</h2>
    <ul className="mt-4 divide-y divide-[#EADCC9]">
      {run.sources.map((s) => (
        <li key={s.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3">
          <div className="min-w-0 flex-1 basis-60">
            <p className="text-base font-semibold">{s.title}</p>
            <p className="text-sm text-[#5A4E44]">
              {s.id}, {s.kind}, updated {s.updated}. Score <span className="font-mono tabular-nums">{s.score.toFixed(2)}</span>
            </p>
            {s.blocked && <p className="text-sm font-semibold text-[#991B1B]">Removed: the text {s.blocked}.</p>}
          </div>
          <Badge status={s.blocked ? 'critical' : s.used ? 'healthy' : 'info'}>{s.blocked ? 'Removed' : s.used ? 'Used' : 'Not used'}</Badge>
        </li>
      ))}
    </ul>
  </Card>
);

const History: React.FC<{ history: RunHistory; onOpen: (id: string) => void; busy: boolean }> = ({ history, onOpen, busy }) => (
  <div className="grid items-start gap-6 lg:grid-cols-2">
    <Card className="p-6">
      <h2 className="text-xl font-semibold">{history.role === 'approver' ? 'Recent runs' : 'Your recent runs'}</h2>
      <ul className="mt-4 max-h-96 divide-y divide-[#EADCC9] overflow-y-auto">
        {history.runs.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onOpen(r.id)}
              className="flex min-h-11 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg px-2 py-3 text-left hover:bg-[#FAF3EA] disabled:cursor-default"
            >
              <span className="min-w-0">
                <span className="block text-base font-semibold">{r.scenario ?? r.root ?? 'Own description'}</span>
                <span className="block text-sm text-[#5A4E44]">
                  {r.ownerName}, {new Date(r.createdAt).toLocaleString()}
                </span>
              </span>
              <Badge status={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
            </button>
          </li>
        ))}
      </ul>
    </Card>
    <Card className="p-6">
      <h2 className="text-xl font-semibold">Time per stage</h2>
      <p className="mt-1 text-sm text-[#5A4E44]">
        Measured over {history.stats.total} {history.stats.total === 1 ? 'run' : 'runs'}. Recovery time is simulated.
      </p>
      <table className="mt-4 w-full text-left text-sm">
        <thead className="text-[#5A4E44]">
          <tr className="border-b border-[#EADCC9]">
            <th scope="col" className="py-2 pr-2 font-semibold">Stage</th>
            <th scope="col" className="py-2 pr-2 text-right font-semibold">Middle</th>
            <th scope="col" className="py-2 pr-2 text-right font-semibold">Slowest 5%</th>
            <th scope="col" className="py-2 text-right font-semibold">Stops</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EADCC9]">
          {history.stats.stages.map((s) => (
            <tr key={s.id}>
              <th scope="row" className="py-2 pr-2 font-medium">{s.label}</th>
              <td className="py-2 pr-2 text-right font-mono tabular-nums">{ms(s.medianMs)}</td>
              <td className="py-2 pr-2 text-right font-mono tabular-nums">{ms(s.slowMs)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{s.stopped}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  </div>
);

export const PipelinePage: React.FC = () => {
  const { getToken } = useAuth();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [history, setHistory] = useState<RunHistory | null>(null);
  const [run, setRun] = useState<PipelineRun | null>(null);
  const [choice, setChoice] = useState('database-down');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const result = useRef<HTMLDivElement>(null);
  const id = useId();

  const act = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }, []);

  const load = useCallback(
    () =>
      act(async () => {
        const [list, past] = await Promise.all([fetchScenarios(getToken), fetchHistory(getToken)]);
        setScenarios(list);
        setHistory(past);
      }).finally(() => setLoading(false)),
    [act, getToken]
  );
  useEffect(() => void load(), [load]);

  const begin = () =>
    act(async () => {
      let shown = false;
      await startRun(choice === 'own' ? { text } : { scenario: choice }, getToken, (next) => {
        setRun(next);
        if (!shown) {
          shown = true;
          requestAnimationFrame(() => result.current?.scrollIntoView({ block: 'start' }));
        }
      });
      setHistory(await fetchHistory(getToken));
    });

  const decide = (stepId: number, approve: boolean) =>
    act(async () => {
      if (!run) return;
      await decideStep(run, stepId, approve, getToken, setRun);
      setHistory(await fetchHistory(getToken));
    });

  const groups = [
    ['Outages', scenarios.filter((s) => s.kind === 'outage')],
    ['Attacks', scenarios.filter((s) => s.kind === 'attack')],
  ] as const;
  const optionClass =
    'flex cursor-pointer gap-3 rounded-2xl border border-[#E5D7C5] bg-white p-4 has-[:checked]:border-[#0047AB] has-[:checked]:bg-[#EBF1FA] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#0047AB]';

  return (
    <div className="horizon-pipeline-page w-full space-y-6">
      <PageHeader
        title="Recovery pipeline"
        description="Start an outage or an attack and watch every check. Runbooks supply the steps, the dependency map sets the order and a person approves the risky ones. Recovery is simulated."
        art="layers"
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-base text-red-900">
          <span className="flex items-start gap-2">
            <AlertTriangle className="mt-1 size-4 shrink-0" />
            {error}
          </span>
          {!scenarios.length && (
            <Button variant="secondary" disabled={busy} onClick={() => void load()} className="min-h-11">
              Try again
            </Button>
          )}
        </div>
      )}

      {loading && (
        <p role="status" className="flex items-center gap-2 text-base text-[#5A4E44]">
          <Loader2 className="size-4 motion-safe:animate-spin" /> Connecting to the server. The first request can take a minute.
        </p>
      )}

      {scenarios.length > 0 && (
        <Card className="p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void begin();
            }}
          >
            {groups.map(([name, items]) => (
              <fieldset key={name} className="mb-6">
                <legend className="mb-3 text-xl font-semibold">{name}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {items.map((s) => (
                    <label key={s.id} className={optionClass}>
                      <input
                        type="radio"
                        name={`${id}-scenario`}
                        checked={choice === s.id}
                        onChange={() => setChoice(s.id)}
                        className="mt-1 size-4 shrink-0 accent-[#0047AB]"
                      />
                      <span>
                        <span className="block text-base font-semibold">{s.title}</span>
                        <span className="block text-sm text-[#5A4E44]">{s.about}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <label className={cn(optionClass, 'mb-4')}>
              <input
                type="radio"
                name={`${id}-scenario`}
                checked={choice === 'own'}
                onChange={() => setChoice('own')}
                className="mt-1 size-4 shrink-0 accent-[#0047AB]"
              />
              <span className="text-base font-semibold">Describe your own problem</span>
            </label>
            {choice === 'own' && (
              <div className="mb-4">
                <label htmlFor={`${id}-text`} className="mb-1.5 block text-sm font-semibold">
                  What is going wrong?
                </label>
                <textarea
                  id={`${id}-text`}
                  required
                  maxLength={4000}
                  rows={3}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  aria-describedby={`${id}-hint`}
                  className="w-full rounded-xl border border-black/25 bg-white p-3.5 text-base focus:border-[#0047AB] focus:outline-none focus:ring-2 focus:ring-[#0047AB]/30"
                />
                <p id={`${id}-hint`} className="mt-1 text-sm text-[#5A4E44]">
                  For example: Redis is evicting keys and people are signed out.
                </p>
              </div>
            )}
            <Button type="submit" size="lg" disabled={busy} className="w-full sm:w-auto">
              {busy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Play className="size-4" />}
              Start the run
            </Button>
          </form>
        </Card>
      )}

      {run && (
        <div ref={result} className="scroll-mt-28 space-y-6">
          <section aria-live="polite" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#0047AB] p-6 text-white">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-white">{run.scenario ?? 'Your problem'}</h2>
              <p className="text-base">{run.message || 'Checking each stage in order.'}</p>
              <p className="mt-1 font-mono text-sm">{run.id}</p>
            </div>
            <Badge status={STATUS[run.status].tone}>{STATUS[run.status].label}</Badge>
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <Stages run={run} />
              {run.sources.length > 0 && <Sources run={run} />}
            </div>
            <div className="space-y-6">
              {run.plan.length > 0 && run.plan[0].id !== undefined ? (
                <Plan run={run} canApprove={history?.role === 'approver'} busy={busy} onDecide={(s, a) => void decide(s, a)} />
              ) : (
                run.status !== 'running' && (
                  <Card className="p-6">
                    <h2 className="flex items-center gap-2 text-xl font-semibold">
                      <ShieldAlert className="size-5 text-[#B91C1C]" /> No steps were planned
                    </h2>
                    <p className="mt-2 text-base text-[#5A4E44]">Nothing was run. {run.message}</p>
                    <p className="mt-3 text-sm font-semibold">What Horizon stored</p>
                    <p className="mt-1 whitespace-pre-wrap break-words rounded-xl bg-[#FAF3EA] p-3 text-sm">{run.input}</p>
                  </Card>
                )
              )}
            </div>
          </div>

          {run.report && (
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
                <FileText className="size-5 text-[#0047AB]" /> Report
              </h2>
              {/* The card already has a heading, so drop the title line */}
              <MarkdownRenderer
                content={run.report.replace(/^# .*\n+/, '')}
                className="text-base sm:text-base [&_h2]:mt-5 [&_h2]:text-lg"
              />
            </Card>
          )}
        </div>
      )}

      {history && history.runs.length > 0 && (
        <History history={history} busy={busy} onOpen={(runId) => void act(async () => {
          setRun(await fetchRun(runId, getToken));
          requestAnimationFrame(() => result.current?.scrollIntoView({ block: 'start' }));
        })} />
      )}
    </div>
  );
};
