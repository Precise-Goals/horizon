import React from 'react';
import { PageHeader } from '../components/tech/PageHeader';
import { SubscriptionPlans } from '../components/subscription/SubscriptionPlans';

export const SubscriptionPage: React.FC = () => (
  <div className="horizon-subscription-page w-full space-y-8">
    <PageHeader
      title="Plans and pricing"
      description="Start free on one cluster. Paid plans add services, history and support. Horizon can also run on your own hardware."
      art="tiers"
    />
    <SubscriptionPlans />
    <p className="text-sm text-[#5A4E44]">Prices are planned and exclude GST. Paid plans open after the pilot.</p>
  </div>
);
