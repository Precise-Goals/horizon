import React, { useEffect, useState } from 'react';
import { PageHeader } from '../components/tech/PageHeader';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { AuditTable } from '../components/audit/AuditTable';
import { clusterState } from '../engine/state';
import { fetchAuditLogs } from '../lib/api';
import { verifyAuditChain, type AuditChainCheck } from '../lib/auditChain';
import { useAuth } from '../context/useAuth';
import { fetchServerAudit, toAuditEntry } from '../lib/pipeline';
import { cn } from '../lib/utils';
import type { AuditLogEntry } from '../types';

type Source = 'server' | 'browser';
interface Check {
  ok: boolean;
  note: string;
}

const describe = (c: AuditChainCheck): Check => ({
  ok: c.valid,
  note: c.valid ? 'Checked with SHA-256 in this browser.' : `The first broken record is ${c.brokenAt}.`,
});

export const AuditPage: React.FC = () => {
  const { getToken } = useAuth();
  const [source, setSource] = useState<Source>('server');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [check, setCheck] = useState<Check | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        let next: AuditLogEntry[];
        let result: Check;
        if (source === 'server') {
          const audit = await fetchServerAudit(getToken);
          next = audit.records.map(toAuditEntry);
          result = {
            ok: audit.verified,
            note: audit.signed ? 'The server checked every hash and signature.' : 'The server checked every hash. Signing is not set up.',
          };
        } else {
          next = await fetchAuditLogs(200);
          result = describe(await verifyAuditChain(next));
        }
        if (!live) return;
        setLogs(next);
        setCheck(result);
      } catch (e) {
        if (live) setError((e as Error).message);
      }
    };
    setLogs([]);
    setCheck(null);
    setError(null);
    void load();
    const unsubscribe = source === 'browser' ? clusterState.subscribe(() => void load()) : undefined;
    return () => {
      live = false;
      unsubscribe?.();
    };
  }, [source, getToken]);

  const ok = check?.ok ?? true;
  const facts = [
    ['Records', String(logs.length)],
    ['Approvals', String(logs.filter((l) => /^(Recovery|Step) approved/.test(l.action)).length)],
    ['Latest hash', logs[0]?.hash ? logs[0].hash.replace(/^0x/, '').slice(0, 12) : 'None yet'],
  ];

  return (
    <div className="horizon-audit-page w-full space-y-6">
      <PageHeader
        title="Audit log"
        description="Every run, recovery and approval. Each record carries the hash of the one before it, so an edited or missing record shows up."
        art="chain"
      />

      <div role="group" aria-label="Where the records come from" className="flex flex-wrap gap-2">
        {([['server', 'Pipeline runs'], ['browser', 'Browser simulation']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={source === id}
            onClick={() => setSource(id)}
            className={cn(
              'min-h-11 rounded-xl border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0047AB]',
              source === id ? 'border-[#0047AB] bg-[#0047AB] text-white' : 'border-[#E5D7C5] bg-white text-[#1A1A1A] hover:border-[#0047AB]'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert" className="rounded-2xl border border-[#B91C1C]/30 bg-[#FDF2F2] p-4 text-sm text-[#B91C1C]">
          Could not load the records. {error}
        </p>
      ) : (
        <>
          <section
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-6 rounded-3xl p-6 text-white ${ok ? 'bg-[#0047AB]' : 'bg-[#B91C1C]'}`}
          >
            <div className="flex items-center gap-4">
              {ok ? <ShieldCheck className="size-9 shrink-0" /> : <ShieldAlert className="size-9 shrink-0" />}
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {!check ? 'Checking the log' : !ok ? 'A record was changed' : logs.length ? 'All records are linked' : 'No records yet'}
                </h2>
                <p className="text-sm">{check?.note}</p>
              </div>
            </div>
            <dl className="flex flex-wrap gap-x-10 gap-y-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm">{label}</dt>
                  <dd className="font-mono text-xl font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <AuditTable logs={logs} />
        </>
      )}
      <p className="text-sm text-[#5A4E44]">
        {source === 'server'
          ? 'Stored on the server. Approvers see every run, others see their own.'
          : 'Kept in this browser and cleared when you reload.'}
      </p>
    </div>
  );
};
