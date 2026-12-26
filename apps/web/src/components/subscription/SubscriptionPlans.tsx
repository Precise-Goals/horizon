import React from 'react';
import { Check } from 'lucide-react';
import { Link } from 'react-router';
import { PLANS, formatPrice } from '../../engine/plans';
import { cn } from '../../lib/utils';

export const SubscriptionPlans: React.FC<{ className?: string }> = ({ className }) => (
  <ul className={cn('grid w-full grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4', className)}>
    {PLANS.map((plan) => (
      <li
        key={plan.id}
        className={cn(
          'flex flex-col rounded-3xl border bg-white p-6',
          plan.isPopular ? 'border-2 border-[#0047AB]' : 'border-[#E5D7C5]'
        )}
      >
        <div className="flex min-h-7 items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{plan.name}</h2>
          {plan.isPopular && (
            <span className="rounded-full bg-[#0047AB] px-3 py-1 text-xs font-semibold text-white">Most teams</span>
          )}
        </div>
        <p className="mt-1 min-h-10 text-sm text-[#5A4E44]">{plan.audience}</p>
        <p className="mt-5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-4xl font-semibold tracking-tight">{formatPrice(plan.priceInr)}</span>
          {plan.priceInr !== null && <span className="text-sm text-[#5A4E44]">per month</span>}
        </p>
        <ul className="mt-6 flex-1 space-y-3 text-sm">
          {plan.features.map((feature) => (
            <li key={feature} className="flex gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-[#0F7A47]" aria-hidden="true" />
              {feature}
            </li>
          ))}
        </ul>
        {plan.priceInr === 0 ? (
          <Link
            to="/dashboard"
            className="mt-8 grid min-h-11 place-items-center rounded-xl bg-[#0047AB] px-4 text-sm font-semibold text-white hover:bg-[#003A8C]"
          >
            Start free
          </Link>
        ) : (
          <p className="mt-8 grid min-h-11 place-items-center rounded-xl border border-dashed border-[#B8A58F] px-4 text-sm text-[#5A4E44]">
            Not on sale yet
          </p>
        )}
      </li>
    ))}
  </ul>
);
