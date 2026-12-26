/** Client for guarded recovery runs on the server. The server sends one JSON object per line while a run progresses. */
import type { AuditLogEntry } from '../types';
import { env } from '../env';

export type RunStatus =
  | 'running' | 'planned' | 'waiting' | 'recovered' | 'blocked' | 'needs_person' | 'stopped' | 'failed';
export type StageStatus = 'pending' | 'passed' | Exclude<RunStatus, 'planned' | 'recovered'>;

export interface RunStage {
  id: string;
  label: string;
  status: StageStatus;
  ms: number | null;
  summary: string;
  detail: { refused?: { step: string; reason: string }[] };
  model?: { name: string; tokensIn: number | null; tokensOut: number | null };
}

export interface RunStep {
  id: number;
  action: string;
  service: string;
  serviceName: string;
  text: string;
  source: string | null;
  level: number;
  risk: 'low' | 'medium' | 'high';
  needsApproval: boolean;
  status: 'pending' | 'waiting' | 'running' | 'done' | 'failed' | 'skipped' | 'declined';
  approvedBy: string | null;
}

export interface RunSource {
  id: string;
  title: string;
  kind: string;
  score: number;
  updated: string;
  matched: string[];
  used: boolean;
  blocked: string | null;
}

export interface PipelineRun {
  id: string;
  createdAt: string;
  ownerName: string;
  scenario: string | null;
  status: RunStatus;
  message: string;
  input: string;
  stages: RunStage[];
  sources: RunSource[];
  plan: RunStep[];
  planHash: string | null;
  /** Simulated health of the affected services. */
  health: Record<string, 'healthy' | 'degraded' | 'down'>;
  report: string | null;
}

export interface Scenario {
  id: string;
  title: string;
  kind: 'outage' | 'attack';
  about: string;
}

export interface RunHistory {
  runs: (Pick<PipelineRun, 'id' | 'createdAt' | 'ownerName' | 'status' | 'message' | 'scenario'> & { root: string | null })[];
  stats: { total: number; results: Partial<Record<RunStatus, number>>; stages: { id: string; label: string; runs: number; medianMs: number | null; slowMs: number | null; stopped: number }[] };
  role: 'viewer' | 'engineer' | 'approver';
  name: string;
}

export type GetToken = () => Promise<string | null>;

async function request(path: string, getToken: GetToken, body?: unknown): Promise<Response> {
  const token = await getToken();
  let res: Response;
  try {
    res = await fetch(`${env.VITE_API_BASE}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('The server did not answer. Check your connection and try again.');
  }
  if (!res.ok) {
    const detail = await res.json().then((d) => d?.detail, () => null);
    throw new Error(typeof detail === 'string' ? detail : 'The server could not do this. Try again in a minute.');
  }
  return res;
}

/** Calls onLine for every complete line, however the network splits the text. */
export async function readLines(stream: ReadableStream<Uint8Array>, onLine: (line: string) => void): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = rest.split('\n');
    rest = done ? '' : (lines.pop() ?? '');
    lines.filter((l) => l.trim()).forEach(onLine);
    if (done) return;
  }
}

async function follow(path: string, body: unknown, getToken: GetToken, onRun: (run: PipelineRun) => void): Promise<void> {
  const res = await request(path, getToken, body);
  if (!res.body) throw new Error('The server sent an empty answer. Try again.');
  await readLines(res.body, (line) => onRun(JSON.parse(line)));
}

export interface ServiceAlert {
  service: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export const startRun = (body: { scenario?: string; text?: string; alerts?: ServiceAlert[] }, getToken: GetToken, onRun: (run: PipelineRun) => void) =>
  follow('/pipeline/runs', body, getToken, onRun);

export const decideStep = (run: PipelineRun, stepId: number, approve: boolean, getToken: GetToken, onRun: (run: PipelineRun) => void) =>
  follow(`/pipeline/runs/${run.id}/decision`, { stepId, planHash: run.planHash, approve }, getToken, onRun);

export const fetchScenarios = async (getToken: GetToken): Promise<Scenario[]> =>
  (await (await request('/pipeline/scenarios', getToken)).json()).scenarios;

export const fetchHistory = async (getToken: GetToken): Promise<RunHistory> => (await request('/pipeline/runs', getToken)).json();

export const fetchRun = async (id: string, getToken: GetToken): Promise<PipelineRun> =>
  (await request(`/pipeline/runs/${encodeURIComponent(id)}`, getToken)).json();

export interface ServerAudit {
  records: { timestamp: string; eventType: string; message: string; runId?: string | null; hash: string }[];
  verified: boolean;
  signed: boolean;
}

export const toAuditEntry = (r: ServerAudit['records'][number]): AuditLogEntry => ({
  id: r.hash,
  timestamp: r.timestamp,
  actor: r.runId ?? 'Horizon',
  action: (r.eventType.charAt(0).toUpperCase() + r.eventType.slice(1)).replaceAll('_', ' '),
  details: r.message,
  severity: r.eventType === 'run_failed' ? 'critical' : /blocked|declined|stopped|needs_person/.test(r.eventType) ? 'warning' : 'info',
  hash: r.hash,
});

export const fetchServerAudit = async (getToken: GetToken): Promise<ServerAudit> => (await request('/pipeline/audit', getToken)).json();
