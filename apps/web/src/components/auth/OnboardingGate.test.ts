import { describe, it, expect } from 'bun:test';
import { needsSignIn } from '../../lib/seo';

describe('sign-in gate', () => {
  it('opens public pages and unknown addresses to everyone', () => {
    for (const path of ['/', '/docs', '/docs/', '/patents', '/policies', '/subscription', '/no-such-page']) {
      expect(needsSignIn(path)).toBe(false);
    }
  });

  it('asks for sign-in on every operator page', () => {
    for (const path of ['/dashboard', '/dashboard/', '/observability', '/topology', '/pipeline', '/audit', '/architect']) {
      expect(needsSignIn(path)).toBe(true);
    }
  });
});
