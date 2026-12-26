import type { Plugin } from 'vite';
import { FAQS, NOT_FOUND, PAGES, SHARE_IMAGE, SITE_NAME, SITE_URL, type PageMeta } from './src/lib/seo.ts';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const structuredData = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: PAGES[0].description,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ],
});

/** The page text crawlers and slow connections see before the app starts. React replaces it. */
const pageText = (page: PageMeta) => {
  const links = PAGES.filter((p) => !p.isPrivate && p.path !== page.path);
  const faq = page.path === '/' ? FAQS.map((f) => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('') : '';
  return `<main style="max-width:42rem;margin:0 auto;padding:6rem 1.5rem"><h1>${esc(page.heading)}</h1><p>${esc(page.description)}</p>${faq}<nav>${links
    .map((p) => `<p><a href="${p.path}">${esc(p.heading)}</a></p>`)
    .join('')}</nav></main>`;
};

export const renderPage = (template: string, page: PageMeta): string => {
  const isHome = page.path === '/';
  // Function replacers keep "$" in the text literal.
  return template
    .replaceAll('%TITLE%', () => esc(page.title))
    .replaceAll('%DESCRIPTION%', () => esc(page.description))
    .replaceAll('%ROBOTS%', page.isPrivate ? 'noindex, follow' : 'index, follow')
    .replaceAll('%URL%', SITE_URL + (page.path || '/'))
    .replaceAll('%IMAGE%', SHARE_IMAGE)
    .replace('<!--STRUCTURED_DATA-->', () =>
      isHome ? `<script type="application/ld+json">${JSON.stringify(structuredData()).replace(/</g, '\\u003c')}</script>` : ''
    )
    .replace('<!--PAGE_TEXT-->', () => (page.isPrivate ? '' : pageText(page)));
};

export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.filter((p) => !p.isPrivate)
    .map((p) => `  <url><loc>${SITE_URL}${p.path}</loc></url>`)
    .join('\n')}\n</urlset>\n`;

/** Writes one HTML file per page, plus 404.html, sitemap.xml and robots.txt. */
export const seoPages = (): Plugin => ({
  name: 'horizon-seo-pages',
  transformIndexHtml: { order: 'post', handler: (html, ctx) => (ctx.server ? renderPage(html, PAGES[0]) : html) },
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') throw new Error('index.html is missing from the build');
      const template = String(index.source);
      index.source = renderPage(template, PAGES[0]);
      const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source });
      for (const page of PAGES.slice(1)) emit(`${page.path.slice(1)}.html`, renderPage(template, page));
      emit('404.html', renderPage(template, NOT_FOUND));
      emit('sitemap.xml', sitemap());
      // Signed-in pages are not blocked here: a crawler has to load them to see their noindex tag.
      emit('robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
    },
  },
});
