import { Marked } from 'marked';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const isSafeUrl = (href: string) => {
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(href, 'https://horizon.invalid').protocol);
  } catch {
    return false;
  }
};

// Model output is untrusted: show raw HTML as text and keep only web and mail links.
const safeMarked = new Marked({
  breaks: true,
  gfm: true,
  renderer: {
    html: ({ text }) => escapeHtml(text),
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens);
      return isSafeUrl(href) ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer" target="_blank">${label}</a>` : label;
    },
    image: ({ text }) => escapeHtml(text), // a remote image could leak what the page shows
  },
});

export const renderSafeMarkdown = (content: string): string => {
  try {
    return safeMarked.parse(content, { async: false });
  } catch {
    return escapeHtml(content);
  }
};
