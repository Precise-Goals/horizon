/** Rolling one-minute limit on audit records, by plan. */
export class AutoLoggingRateLimiter {
  private logTimestamps: number[] = [];
  private readonly windowMs: number = 60_000; // 60 seconds rolling window

  public getRateLimit(tierKeyOrNumber?: string | number | null): number {
    if (typeof tierKeyOrNumber === 'number') {
      if (tierKeyOrNumber === 1) return 5;
      if (tierKeyOrNumber === 2) return 10;
      if (tierKeyOrNumber === 3) return 15;
      if (tierKeyOrNumber === 4) return 20;
    }
    const normalized = String(tierKeyOrNumber || '').toLowerCase().trim();
    if (normalized === '1' || normalized === 'explorer') return 5;
    if (normalized === '2' || normalized === 'guardian') return 10;
    if (normalized === '3' || normalized === 'sentinel') return 15;
    if (normalized === '4' || normalized === 'enterprise') return 20;

    // Default baseline for unauthenticated or starter tier is 5
    return 5;
  }

  public canLog(tierKeyOrNumber?: string | number | null): boolean {
    const now = Date.now();
    this.cleanup(now);
    const limit = this.getRateLimit(tierKeyOrNumber);
    return this.logTimestamps.length < limit;
  }

  public recordLog(tierKeyOrNumber?: string | number | null): {
    allowed: boolean;
    currentCount: number;
    limit: number;
    remaining: number;
    resetSeconds: number;
    tier: string;
  } {
    const now = Date.now();
    this.cleanup(now);
    const limit = this.getRateLimit(tierKeyOrNumber);
    const tierName = this.resolveTierName(tierKeyOrNumber);

    if (this.logTimestamps.length >= limit) {
      const oldest = this.logTimestamps[0] || now;
      const resetSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      return {
        allowed: false,
        currentCount: this.logTimestamps.length,
        limit,
        remaining: 0,
        resetSeconds,
        tier: tierName,
      };
    }

    this.logTimestamps.push(now);
    const oldest = this.logTimestamps[0];
    const resetSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
    return {
      allowed: true,
      currentCount: this.logTimestamps.length,
      limit,
      remaining: Math.max(0, limit - this.logTimestamps.length),
      resetSeconds,
      tier: tierName,
    };
  }

  public getStatus(tierKeyOrNumber?: string | number | null): {
    limit: number;
    used: number;
    remaining: number;
    resetSeconds: number;
    tier: string;
  } {
    const now = Date.now();
    this.cleanup(now);
    const limit = this.getRateLimit(tierKeyOrNumber);
    const remaining = Math.max(0, limit - this.logTimestamps.length);
    const oldest = this.logTimestamps[0] || now;
    const resetSeconds = this.logTimestamps.length > 0 ? Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000)) : 0;
    return {
      limit,
      used: this.logTimestamps.length,
      remaining,
      resetSeconds,
      tier: this.resolveTierName(tierKeyOrNumber),
    };
  }

  public reset(): void {
    this.logTimestamps = [];
  }

  private cleanup(now: number): void {
    const threshold = now - this.windowMs;
    this.logTimestamps = this.logTimestamps.filter((t) => t > threshold);
  }

  private resolveTierName(tierKeyOrNumber?: string | number | null): string {
    const normalized = String(tierKeyOrNumber || '').toLowerCase().trim();
    if (tierKeyOrNumber === 1 || normalized === '1' || normalized === 'explorer') return 'Explorer (5/min)';
    if (tierKeyOrNumber === 2 || normalized === '2' || normalized === 'guardian') return 'Guardian (10/min)';
    if (tierKeyOrNumber === 3 || normalized === '3' || normalized === 'sentinel') return 'Sentinel (15/min)';
    if (tierKeyOrNumber === 4 || normalized === '4' || normalized === 'enterprise') return 'Enterprise (20/min)';
    return 'Explorer Baseline (5/min)';
  }

}

export const autoLoggingRateLimiter = new AutoLoggingRateLimiter();
