import { describe, expect, it } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageArt } from './PageArt';
import { TechBackdrop } from './TechBackdrop';
import { TechDivider } from './TechDivider';

describe('decoration', () => {
  it('is hidden from screen readers and never catches clicks', () => {
    for (const el of [<TechBackdrop />, <TechDivider />, <PageArt kind="graph" />]) {
      const root = renderToStaticMarkup(el).match(/^<[^>]+>/)?.[0] ?? '';
      expect(root).toContain('aria-hidden="true"');
      expect(root).toContain('pointer-events-none');
    }
  });
});
