/**
 * Watches the simulated services, announces each new outage once,
 * and can cause one from time to time while the chaos sentinel is on.
 */
import { clusterState } from './state';
import { notificationHub } from './notificationHub';

const TICK_MS = 4000;
const CHAOS_EVERY_MS = 75_000;

class AutonomousWatchdogService {
  private isSentinelActive = false;
  private lastIncidentTime = Date.now();
  private announced = new Set<string>();
  private listeners: Set<() => void> = new Set();

  constructor() {
    setInterval(() => this.tick(), TICK_MS);
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }

  public tick(): void {
    const down = clusterState.getNodes().filter((n) => n.status === 'down');
    for (const id of this.announced) if (!down.some((n) => n.id === id)) this.announced.delete(id);

    for (const node of down) {
      if (this.announced.has(node.id)) continue;
      this.announced.add(node.id);
      this.lastIncidentTime = Date.now();
      void notificationHub.broadcastIncident({
        id: `INC-${Date.now().toString().slice(-4)}`,
        nodeId: node.id,
        nodeName: node.name,
        type: node.type,
        timestamp: new Date().toISOString(),
        severity: node.type === 'database' ? 'critical' : 'warning',
      });
    }

    if (this.isSentinelActive && down.length === 0 && Date.now() - this.lastIncidentTime > CHAOS_EVERY_MS) {
      this.triggerAutonomousChaosInjection();
    }
  }

  /** Takes down one random service. The next tick announces it. */
  public triggerAutonomousChaosInjection(): void {
    const candidates = clusterState.getNodes().filter((n) => n.id !== 'web-frontend');
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    if (target) clusterState.setNodeStatus(target.id, 'down');
  }

  public toggleSentinel(): boolean {
    this.isSentinelActive = !this.isSentinelActive;
    this.notify();
    return this.isSentinelActive;
  }

  public isActive(): boolean {
    return this.isSentinelActive;
  }
}

export const autonomousWatchdog = new AutonomousWatchdogService();
