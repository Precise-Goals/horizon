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

describe('approval gate', () => {
  beforeEach(() => clusterState.resetToDefaultTopology());

  it('waits for a named person before recovering', async () => {
    clusterState.setNodeStatus('db-primary', 'down');
    clusterState.startRecovery('db-primary');
    expect(clusterState.approveGate('   ')).toBe(false);
    expect(clusterState.getActiveJob()?.status).toBe('PAUSED_APPROVAL');

    expect(clusterState.approveGate('Asha Rao')).toBe(true);
    expect(clusterState.getActiveJob()?.approvedBy).toBe('Asha Rao');
    expect(clusterState.approveGate('Asha Rao')).toBe(false); // one approval, one run
    const approvals = (await fetchAuditLogs(200)).filter((l) => l.actor === 'Asha Rao');
    expect(approvals).toHaveLength(1);
    clusterState.resetRecovery();
  });
});
