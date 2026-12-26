import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { SITE_URL, metaFor } from '../../lib/seo';

const set = (selector: string, attr: string, value: string) => document.head.querySelector(selector)?.setAttribute(attr, value);

/** Keeps the head tags in index.html in step with the current page. */
export const RouteMeta: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const meta = metaFor(pathname);
    const url = SITE_URL + (meta.path || '/');
    document.title = meta.title;
    set('meta[name="description"]', 'content', meta.description);
    set('meta[name="robots"]', 'content', meta.isPrivate ? 'noindex, follow' : 'index, follow');
    set('link[rel="canonical"]', 'href', url);
    set('meta[property="og:url"]', 'content', url);
    set('meta[property="og:title"]', 'content', meta.title);
    set('meta[property="og:description"]', 'content', meta.description);
  }, [pathname]);

  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
};
