import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderPage, sitemap } from './seoPages';
import { NOT_FOUND, PAGES, metaFor } from './src/lib/seo';

const template = readFileSync(resolve(import.meta.dir, 'index.html'), 'utf8');
const routes = [...readFileSync(resolve(import.meta.dir, 'src/App.tsx'), 'utf8').matchAll(/path="(\/[^"]*)" element={<(?!Navigate)/g)].map((m) => m[1]);

describe('page metadata', () => {
  it('covers every route in the app', () => {
    expect(PAGES.map((p) => p.path).sort()).toEqual(routes.sort());
  });

  it('gives each public page its own title and description of a usable length', () => {
    const pub = PAGES.filter((p) => !p.isPrivate);
    expect(new Set(PAGES.map((p) => p.title)).size).toBe(PAGES.length);
    for (const p of pub) {
      expect(p.title.length).toBeLessThanOrEqual(60);
      expect(p.description.length).toBeGreaterThan(50);
      expect(p.description.length).toBeLessThanOrEqual(160);
    }
  });

  it('fills every placeholder and keeps canonical and og:url the same', () => {
    for (const p of [...PAGES, NOT_FOUND]) {
      const html = renderPage(template, p);
      expect(html).not.toMatch(/%[A-Z]+%|<!--(PAGE_TEXT|STRUCTURED_DATA)-->/);
      const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
      expect(canonical).toBe(html.match(/og:url" content="([^"]+)"/)?.[1] as string);
      expect(html.includes('noindex')).toBe(Boolean(p.isPrivate));
    }
  });

  it('writes valid structured data on the home page only', () => {
    const json = renderPage(template, PAGES[0]).match(/ld\+json">(.+?)<\/script>/)?.[1] ?? '';
    expect(JSON.parse(json)['@graph']).toHaveLength(2);
    expect(renderPage(template, PAGES[1])).not.toContain('ld+json');
  });

  it('keeps signed-in pages out of the sitemap', () => {
    expect(sitemap()).toContain('/docs');
    expect(sitemap()).not.toContain('/dashboard');
  });

  it('treats unknown addresses as not found', () => {
    expect(metaFor('/nope')).toBe(NOT_FOUND);
    expect(metaFor('/docs/').path).toBe('/docs');
  });
});
