import React from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/utils';
import { PageArt } from '../tech/PageArt';

const COLUMNS = [
  {
    title: 'Platform',
    links: [
      ['Dashboard', '/dashboard'],
      ['Observability', '/observability'],
      ['Dependency map', '/topology'],
      ['Recovery', '/recovery'],
      ['Pipeline', '/pipeline'],
      ['Audit log', '/audit'],
    ],
  },
  {
    title: 'Learn',
    links: [
      ['AI agent', '/architect'],
      ['MCP and API docs', '/docs'],
      ['Research paper', '/patents'],
      ['Plans and pricing', '/subscription'],
      ['Privacy and policies', '/policies'],
    ],
  },
];

/** Dark footer: tagline, links, a system map in the empty space, and the large wordmark. */
export const Footer: React.FC<{ className?: string }> = ({ className }) => (
  <footer className={cn('tech-band relative z-20 w-full overflow-hidden bg-[#0A0A0A] text-white', className)}>
    <div className="mx-auto max-w-6xl px-5 pb-10 pt-16 sm:px-8">
      <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="max-w-md text-2xl font-semibold leading-snug sm:text-3xl">Every service back, in the right order.</p>
          <PageArt kind="graph" className="mt-8 hidden h-36 opacity-70 sm:block" />
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2 className="text-sm font-semibold text-zinc-400">{c.title}</h2>
              <ul className="mt-3">
                {c.links.map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="inline-flex min-h-11 items-center text-base text-zinc-200 hover:text-white hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <p aria-hidden="true" className="footer-horizon-title mt-10 select-none text-center text-[17vw] font-black uppercase leading-none tracking-tighter xl:text-[13rem]">
        Horizon
      </p>
      <p className="mt-6 border-t border-white/15 pt-6 text-sm text-zinc-400">© 2026 Horizon. Services and incidents on this site are simulated.</p>
    </div>
  </footer>
);
