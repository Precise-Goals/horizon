/**
 * Horizon Unified Cluster State Manager
 * Simulated services and audit records in this browser. Recovery runs live on the server, see lib/pipeline.ts.
 * The services match mcpserver/app/engine/topology.py.
 */
import type { SystemNode, AuditLogEntry } from '@/types';
import { DependencyGraph } from './dependencyGraph';
import { GENESIS_HASH, hashAuditEntry } from '../lib/auditChain';
import { autoLoggingRateLimiter } from './logRateLimiter';

class ClusterStateManager {
  private nodes: Map<string, SystemNode> = new Map();
  private graph: DependencyGraph = new DependencyGraph();
  private auditLogs: AuditLogEntry[] = [];
  private listeners: Set<() => void> = new Set();
  private lastHash: Promise<string> = Promise.resolve(GENESIS_HASH);
  private autoRemediate: boolean = true;

  constructor() {
    this.seedInitialState();
  }

  private seedInitialState(): void {
    const initialNodes: SystemNode[] = [
      { id: 'db-primary', name: 'PostgreSQL Primary', type: 'database', status: 'healthy', dependencies: [] },
      { id: 'redis-cache', name: 'Redis Cache', type: 'cache', status: 'healthy', dependencies: ['db-primary'] },
      { id: 'kafka-queue', name: 'Kafka Broker', type: 'cache', status: 'healthy', dependencies: ['db-primary'] },
      { id: 'auth-service', name: 'Auth Service', type: 'application', status: 'healthy', dependencies: ['db-primary', 'redis-cache'] },
      { id: 'api-gateway', name: 'API Gateway', type: 'gateway', status: 'healthy', dependencies: ['auth-service', 'payment-worker'] },
      { id: 'web-frontend', name: 'Horizon Web UI', type: 'application', status: 'healthy', dependencies: ['api-gateway'] },
      { id: 'payment-worker', name: 'Payment Worker', type: 'application', status: 'healthy', dependencies: ['db-primary', 'kafka-queue'] },
    ];

    this.nodes.clear();
    this.graph.clear();
    initialNodes.forEach((node) => {
      this.nodes.set(node.id, node);
      this.graph.addNode(node);
    });

    initialNodes.forEach((node) => {
      node.dependencies.forEach((dep) => {
        this.graph.addDependency(node.id, dep);
      });
    });

    this.auditLogs = [
      {
        id: '1',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        actor: 'SYSTEM',
        action: 'Autonomous Health Probe Sync',
        details: 'All 7 nodes reporting 200 OK across cluster.',
        severity: 'info',
      },
    ];
    this.lastHash = Promise.resolve(GENESIS_HASH);
    this.auditLogs.forEach((entry) => this.link(entry));
  }

  /** Adds the hash link in order. Hashing is async, so records are chained through one promise. */
  private link(entry: AuditLogEntry): void {
    this.lastHash = this.lastHash.then(async (prev) => {
      entry.prevHash = prev;
      entry.hash = await hashAuditEntry(entry, prev);
      return entry.hash;
    });
  }

  /** Resolves once every record written so far has its hash. */
  public async auditSettled(): Promise<void> {
    await this.lastHash;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }

  public getNodes(): SystemNode[] {
    return Array.from(this.nodes.values());
  }

  public getNode(id: string): SystemNode | undefined {
    return this.nodes.get(id);
  }

  public getGraph(): DependencyGraph {
    return this.graph;
  }

  public getAuditLogs(): AuditLogEntry[] {
    return [...this.auditLogs];
  }

  public isAutoRemediate(): boolean {
    return this.autoRemediate;
  }

  public setAutoRemediate(val: boolean): void {
    this.autoRemediate = val;
    this.notify();
  }

  public setNodeStatus(id: string, status: 'healthy' | 'degraded' | 'down' | 'recovering'): void {
    let node = this.nodes.get(id);
    if (!node) {
      node = { id, name: id, type: 'application', status, dependencies: [] };
      this.nodes.set(id, node);
      this.graph.addNode(node);
    } else {
      node.status = status;
      this.graph.addNode(node);
    }

    this.addAuditLog({
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
      actor: 'SYSTEM',
      action: `Node Status Transition: ${node.name}`,
      details: `Node ${id} transitioned to state [${status.toUpperCase()}].`,
      severity: status === 'down' ? 'critical' : status === 'degraded' ? 'warning' : 'info',
    });

    this.notify();
  }

  public addAuditLog(entry: AuditLogEntry, tierKey?: string | number): void {
    const rateStatus = autoLoggingRateLimiter.recordLog(tierKey);
    const enrichedEntry: AuditLogEntry = {
      ...entry,
      rateLimitStatus: {
        limit: rateStatus.limit,
        remaining: rateStatus.remaining,
        tier: rateStatus.tier,
      },
    };
    this.auditLogs.unshift(enrichedEntry);
    this.link(enrichedEntry);
    if (this.auditLogs.length > 200) this.auditLogs.pop();
    this.notify();
  }

  public setCustomTopology(newNodes: SystemNode[], topologyName: string = 'Custom Architecture'): void {
    this.nodes.clear();
    this.graph.clear();

    newNodes.forEach((node) => {
      this.nodes.set(node.id, { ...node, status: 'healthy', consecutive_failures: 0 });
      this.graph.addNode(node);
    });

    newNodes.forEach((node) => {
      node.dependencies.forEach((dep) => {
        if (this.nodes.has(dep)) {
          this.graph.addDependency(node.id, dep);
        }
      });
    });

    this.addAuditLog({
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
      actor: 'AI AGENT (Sarvam Architect)',
      action: `Deploy Custom Topology: ${topologyName}`,
      details: `Reconfigured cluster with ${newNodes.length} nodes and dynamic DAG dependency hierarchy.`,
      severity: 'info',
    });

    this.notify();
  }

  public resetToDefaultTopology(): void {
    this.seedInitialState();
    this.notify();
  }
}

export const clusterState = new ClusterStateManager();
