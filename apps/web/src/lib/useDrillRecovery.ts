import { useCallback, useRef, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { decideStep, startRun, type PipelineRun } from './pipeline';

/** What a failed health check reports for each service the server knows, in the words an engineer would use. */
export const DRILL_SYMPTOMS: Record<string, string> = {
  'db-primary': 'PostgreSQL primary does not answer. Connection refused on port 5432.',
  'redis-cache': 'Redis is out of memory and evicting keys.',
  'kafka-queue': 'Kafka consumer lag is growing and partitions have no leader.',
  'auth-service': 'People cannot sign in. Login returns 401, token checks fail and a signing certificate has expired.',
  'payment-worker': 'Payments stay pending and settlement jobs crash in the payment worker.',
  'api-gateway': 'The API gateway returns 502 and 503 errors.',
  'web-frontend': 'The website is slow, images are missing and visitors see an old release.',
};

/** Runs the server's recovery pipeline for a drill. Updates that arrive after clear() are ignored. */
export function useDrillRecovery(onUpdate: (run: PipelineRun) => void) {
  const { getToken } = useAuth();
  const [run, setRun] = useState<PipelineRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = useRef(0);

  const follow = async (work: (onRun: (next: PipelineRun) => void) => Promise<void>) => {
    const id = ++current.current;
    setBusy(true);
    setError('');
    try {
      await work((next) => {
        if (id !== current.current) return;
        setRun(next);
        onUpdate(next);
      });
    } catch (e) {
      if (id === current.current) setError(e instanceof Error ? e.message : 'The recovery stopped. Try again.');
    } finally {
      if (id === current.current) setBusy(false);
    }
  };

  const start = (service: string) => {
    setRun(null);
    const message = DRILL_SYMPTOMS[service];
    return follow((onRun) => startRun({ text: message, alerts: [{ service, message, severity: 'critical' }] }, getToken, onRun));
  };

  const decide = (stepId: number, approve: boolean) =>
    run ? follow((onRun) => decideStep(run, stepId, approve, getToken, onRun)) : Promise.resolve();

  const clear = useCallback(() => {
    current.current++;
    setRun(null);
    setBusy(false);
    setError('');
  }, []);

  return { run, busy, error, start, decide, clear };
}
