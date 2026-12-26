import React from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../components/tech/PageHeader';

export const NotFoundPage: React.FC = () => (
  <PageHeader title="Page not found" description="The address may be mistyped, or the page has moved." art="graph" className="my-10">
    <Link to="/" className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 text-sm font-semibold text-[#0047AB]">
      Go to the home page
    </Link>
    <Link to="/docs" className="inline-flex min-h-11 items-center rounded-xl border border-white px-5 text-sm font-semibold text-white">
      Read the docs
    </Link>
  </PageHeader>
);
