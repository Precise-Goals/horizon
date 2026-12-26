import { beforeEach, describe, expect, it } from 'bun:test';
import { AutoLoggingRateLimiter } from './logRateLimiter';

describe('AutoLoggingRateLimiter Sliding-Window Enforcement', () => {
  let limiter: AutoLoggingRateLimiter;

  beforeEach(() => {
    limiter = new AutoLoggingRateLimiter();
  });

  it('enforces Explorer tier limit of exactly 5 logs per minute', () => {
    expect(limiter.getRateLimit('explorer')).toBe(5);

    // First 5 logs should succeed
    for (let i = 0; i < 5; i++) {
      const res = limiter.recordLog('explorer');
      expect(res.allowed).toBe(true);
      expect(res.limit).toBe(5);
      expect(res.currentCount).toBe(i + 1);
    }

    // 6th log must be throttled
    const throttled = limiter.recordLog('explorer');
    expect(throttled.allowed).toBe(false);
    expect(throttled.remaining).toBe(0);
    expect(throttled.resetSeconds).toBeGreaterThan(0);
  });

  it('enforces Guardian tier limit of exactly 10 logs per minute', () => {
    expect(limiter.getRateLimit('guardian')).toBe(10);

    for (let i = 0; i < 10; i++) {
      expect(limiter.recordLog('guardian').allowed).toBe(true);
    }

    // 11th log throttled
    expect(limiter.recordLog('guardian').allowed).toBe(false);
  });

  it('enforces Sentinel tier limit of exactly 15 logs per minute', () => {
    expect(limiter.getRateLimit('sentinel')).toBe(15);

    for (let i = 0; i < 15; i++) {
      expect(limiter.recordLog('sentinel').allowed).toBe(true);
    }

    // 16th log throttled
    expect(limiter.recordLog('sentinel').allowed).toBe(false);
  });

  it('enforces Enterprise tier limit of exactly 20 logs per minute', () => {
    expect(limiter.getRateLimit('enterprise')).toBe(20);

    for (let i = 0; i < 20; i++) {
      expect(limiter.recordLog('enterprise').allowed).toBe(true);
    }

    // 21st log throttled
    expect(limiter.recordLog('enterprise').allowed).toBe(false);
  });

  it('resets correctly and provides accurate status', () => {
    limiter.recordLog('sentinel');
    limiter.recordLog('sentinel');

    const status = limiter.getStatus('sentinel');
    expect(status.limit).toBe(15);
    expect(status.used).toBe(2);
    expect(status.remaining).toBe(13);

    limiter.reset();
    expect(limiter.getStatus('sentinel').used).toBe(0);
    expect(limiter.getStatus('sentinel').remaining).toBe(15);
  });
});
