import { describe, expect, it } from 'bun:test';
import { PLANS, formatPrice } from './plans';

describe('plans', () => {
  it('matches the prices in the business model', () => {
    expect(PLANS.map((p) => formatPrice(p.priceInr))).toEqual(['₹0', '₹4,999', '₹24,999', 'Custom']);
  });
});
