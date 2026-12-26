/** Data access for the web app. Reads the in-browser simulation. */
import type { SystemNode, AuditLogEntry } from '@/types';
import { clusterState } from '../engine/state';

export async function fetchHealth(): Promise<{ status: string; version: string; components: Record<string, string> }> {
  return {
    status: 'UP',
    version: '1.0.0',
    components: { engine: 'In-browser simulation' },
  };
}

export async function fetchNodes(): Promise<SystemNode[]> {
  return clusterState.getNodes();
}

export async function fetchGraph(): Promise<{
  nodes: { id: string; name: string; type: string; status: string }[];
  edges: { dependent_id: string; depends_on_id: string }[];
}> {
  const g = clusterState.getGraph().getGraphData();
  return {
    nodes: g.nodes,
    edges: g.edges.map((e) => ({
      dependent_id: e.target,
      depends_on_id: e.source,
    })),
  };
}

export async function fetchAuditLogs(limit: number = 100): Promise<AuditLogEntry[]> {
  await clusterState.auditSettled();
  return clusterState.getAuditLogs().slice(0, limit);
}

export async function triggerSimulation(nodeId: string, status: string): Promise<boolean> {
  clusterState.setNodeStatus(nodeId, status as any);
  return true;
}
