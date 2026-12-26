import React from 'react';
import { cn } from '../../lib/utils';
import { PageArt, type PageArtKind } from './PageArt';

interface PageHeaderProps {
  title: string;
  description: React.ReactNode;
  art: PageArtKind;
  children?: React.ReactNode;
  className?: string;
}

/** Page title band. The diagram on the right shows what the page is about and hides on narrow screens. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, art, children, className }) => (
  <header
    className={cn(
      'tech-band relative isolate overflow-hidden rounded-3xl bg-[#0047AB] px-6 py-8 text-white sm:px-10 sm:py-10',
      className
    )}
  >
    <div className="relative z-10 lg:max-w-[60%]">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-xl text-base">{description}</p>
      {children && <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>}
    </div>
    <PageArt kind={art} className="absolute inset-y-0 right-8 my-auto hidden h-[78%] max-h-52 lg:block" />
  </header>
);
