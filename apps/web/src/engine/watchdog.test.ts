import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { autonomousWatchdog } from './watchdog';
import { notificationHub } from './notificationHub';
import { clusterState } from './state';

describe('Autonomous Watchdog & Notification Hub Suite', () => {
  beforeEach(() => {
    clusterState.resetToDefaultTopology();
  });

  afterEach(() => {
    clusterState.resetToDefaultTopology();
  });
  it('toggles Autonomous Chaos Sentinel state on and off', () => {
    const initial = autonomousWatchdog.isActive();
    const toggled = autonomousWatchdog.toggleSentinel();
    expect(toggled).toBe(!initial);
    // restore
    autonomousWatchdog.toggleSentinel();
  });

  it('broadcasts incident to NotificationHub and records in War Room channels', async () => {
    const initialCount = notificationHub.getMessages().length;

    await notificationHub.broadcastIncident({
      id: 'INC-TEST',
      nodeId: 'db-primary',
      nodeName: 'PostgreSQL Primary Cluster',
      type: 'database',
      timestamp: new Date().toISOString(),
      severity: 'critical',
    });

    const updatedMessages = notificationHub.getMessages();
    expect(updatedMessages.length).toBeGreaterThan(initialCount);

    // Verify channel messages were partitioned
    const sreMessages = notificationHub.getMessages('#sre-bridge');
    expect(sreMessages.some((m) => m.text.includes('PostgreSQL Primary Cluster'))).toBe(true);

    const dbOpsMessages = notificationHub.getMessages('#database-ops');
    expect(dbOpsMessages.some((m) => m.badge === 'FAILOVER REQUIRED')).toBe(true);

    const secOpsMessages = notificationHub.getMessages('#secops-governance');
    expect(secOpsMessages.some((m) => m.text.includes('named person'))).toBe(true);
  });

  it('takes one service down and announces it once', () => {
    autonomousWatchdog.triggerAutonomousChaosInjection();
    expect(clusterState.getNodes().filter((n) => n.status === 'down')).toHaveLength(1);

    const before = notificationHub.getMessages().length;
    autonomousWatchdog.tick();
    const after = notificationHub.getMessages().length;
    expect(after).toBeGreaterThan(before);
    autonomousWatchdog.tick();
    expect(notificationHub.getMessages()).toHaveLength(after);
  });
});
