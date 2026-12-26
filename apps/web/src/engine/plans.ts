export type PlanId = 'explorer' | 'guardian' | 'sentinel' | 'enterprise';

export interface Plan {
  id: PlanId;
  name: string;
  /** Rupees per month. null means the price is agreed with the customer. */
  priceInr: number | null;
  audience: string;
  features: string[];
  isPopular?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: 'explorer',
    name: 'Explorer',
    priceInr: 0,
    audience: 'For trying Horizon on one cluster',
    features: ['Up to 10 services', 'Dependency map and blast radius', 'Restart playbooks', '24 hours of history'],
  },
  {
    id: 'guardian',
    name: 'Guardian',
    priceInr: 4999,
    audience: 'For teams running production services',
    features: ['Up to 50 services', 'Everything in Explorer', 'AI incident copilot', 'Failover playbooks', '7 days of audit history'],
    isPopular: true,
  },
  {
    id: 'sentinel',
    name: 'Sentinel',
    priceInr: 24999,
    audience: 'For platform teams with on-call rotas',
    features: ['Up to 250 services', 'Everything in Guardian', 'Approval rules by risk', '30 days of audit history', 'Priority support'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    priceInr: null,
    audience: 'For private data centres and regulated teams',
    features: ['No service limit', 'Everything in Sentinel', 'Runs on your own hardware', 'Your model, your runbooks', 'Audit history you control'],
  },
];

export const formatPrice = (inr: number | null): string =>
  inr === null ? 'Custom' : `₹${inr.toLocaleString('en-IN')}`;
