/** Words and formats for pipeline runs, shared by the pages that show them. */
import type { BadgeStatus } from '../components/common/Badge';
import type { RunStatus, StageStatus } from './pipeline';

export const STATUS: Record<RunStatus | StageStatus, { label: string; tone: BadgeStatus }> = {
  pending: { label: 'Not started', tone: 'info' },
  running: { label: 'Running', tone: 'recovering' },
  passed: { label: 'Passed', tone: 'healthy' },
  planned: { label: 'Planned', tone: 'pending' },
  recovered: { label: 'Recovered', tone: 'healthy' },
  waiting: { label: 'Waiting for approval', tone: 'warning' },
  blocked: { label: 'Blocked', tone: 'critical' },
  needs_person: { label: 'Needs a person', tone: 'warning' },
  stopped: { label: 'Stopped', tone: 'critical' },
  failed: { label: 'Failed', tone: 'critical' },
};

export const ms = (value: number | null) => (value === null ? 'No data' : value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value.toFixed(1)} ms`);
export const plain = (value: string) => value.replaceAll('_', ' ');
