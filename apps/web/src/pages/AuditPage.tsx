import React, { useEffect, useState } from 'react';
import { PageHeader } from '../components/tech/PageHeader';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { AuditTable } from '../components/audit/AuditTable';
import { clusterState } from '../engine/state';
import { fetchAuditLogs } from '../lib/api';
import { verifyAuditChain, type AuditChainCheck } from '../lib/auditChain';
import type { AuditLogEntry } from '../types';

export const AuditPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [check, setCheck] = useState<AuditChainCheck | null>(null);

  useEffect(() => {
    let live = true;
    const load = async () => {
      const next = await fetchAuditLogs(200);
      const result = await verifyAuditChain(next);
      if (!live) return;
      setLogs(next);
      setCheck(result);
    };
    void load();
    const unsubscribe = clusterState.subscribe(() => void load());
    return () => {
      live = false;
      unsubscribe();
    };
  }, []);

  const ok = check?.valid ?? true;
  const facts = [
    ['Records', String(logs.length)],
    ['Approvals', String(logs.filter((l) => l.action.startsWith('Recovery approved')).length)],
    ['Latest hash', logs[0]?.hash ? `${logs[0].hash.slice(2, 14)}` : 'None yet'],
  ];

  return (
    <div className="horizon-audit-page w-full space-y-6">
      <PageHeader
        title="Audit log"
        description="Every status change, recovery and approval. Each record carries the hash of the one before it, so an edited or missing record shows up."
        art="chain"
      />

      <section
        aria-live="polite"
        className={`flex flex-wrap items-center justify-between gap-6 rounded-3xl p-6 text-white ${ok ? 'bg-[#0047AB]' : 'bg-[#B91C1C]'}`}
      >
        <div className="flex items-center gap-4">
          {ok ? <ShieldCheck className="size-9 shrink-0" /> : <ShieldAlert className="size-9 shrink-0" />}
          <div>
            <h2 className="text-xl font-semibold text-white">
              {!check ? 'Checking the log' : ok ? 'All records are linked' : 'A record was changed'}
            </h2>
            <p className="text-sm">
              {ok ? 'Checked with SHA-256 in this browser.' : `The first broken record is ${check?.brokenAt}.`}
            </p>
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
      <p className="text-sm text-[#5A4E44]">Records come from the in-browser simulation and are cleared when you reload.</p>
    </div>
  );
};
