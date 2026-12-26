import { beforeEach, describe, expect, it } from 'bun:test';
import { fetchAuditLogs } from '../lib/api';
import { verifyAuditChain } from '../lib/auditChain';
import { clusterState } from './state';

describe('audit chain', () => {
  beforeEach(() => clusterState.resetToDefaultTopology());

  const fill = async () => {
    clusterState.setNodeStatus('redis-cache', 'down');
    clusterState.setNodeStatus('redis-cache', 'healthy');
    clusterState.setNodeStatus('db-primary', 'degraded');
    return structuredClone(await fetchAuditLogs(200));
  };

  it('accepts an untouched log', async () => {
    const logs = await fill();
    expect(await verifyAuditChain(logs)).toEqual({ valid: true, checked: logs.length });
  });

  it('spots an edited, removed or reordered record', async () => {
    const logs = await fill();
    const edited = structuredClone(logs);
    edited[1].actor = 'someone else';
    const swapped = [logs[1], logs[0], ...logs.slice(2)];
    for (const bad of [edited, logs.filter((_, i) => i !== 1), swapped]) {
      expect((await verifyAuditChain(bad)).valid).toBe(false);
    }
  });
});
