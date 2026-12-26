import { describe, expect, it } from 'bun:test';
import { renderSafeMarkdown } from './markdown';

describe('renderSafeMarkdown', () => {
  it('keeps normal formatting', () => {
    expect(renderSafeMarkdown('**bold** and `code`')).toContain('<strong>bold</strong>');
    expect(renderSafeMarkdown('[docs](https://example.com/a?b=1&c=2)')).toContain('href="https://example.com/a?b=1&amp;c=2"');
  });

  it.each([
    '<img src=x onerror=alert(1)>',
    'text <script>alert(1)</script>',
    '<svg/onload=alert(1)>',
    '![x](https://evil.example/leak.png)',
  ])('renders no live HTML for %s', (input) => {
    expect(renderSafeMarkdown(input)).not.toMatch(/<(img|script|svg)/i);
  });

  it.each(['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<b>x', 'vbscript:x'])(
    'drops the unsafe link %s',
    (href) => {
      expect(renderSafeMarkdown(`[click](${href})`)).not.toMatch(/href="(?!https?:|mailto:)/i);
    }
  );

  it('escapes entities, so an encoded scheme stays plain text', () => {
    expect(renderSafeMarkdown('[x](java&#x73;cript:alert(1))')).not.toMatch(/href="java(&#x73;|s)cript/i);
  });

  it('cannot break out of a link attribute', () => {
    expect(renderSafeMarkdown('[x](https://a.example/"onmouseover="alert(1))')).not.toContain('"onmouseover=');
  });
});
