/** One place for page titles, descriptions and index rules. The app and the build both read it. */
export const SITE_URL = 'https://horizon-aiops.vercel.app';
export const SITE_NAME = 'Horizon';
export const SHARE_IMAGE = `${SITE_URL}/og.png`;

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  heading: string;
  /** Signed-in pages stay out of search results. */
  isPrivate?: boolean;
}

export const PAGES: PageMeta[] = [
  {
    path: '/',
    title: 'Horizon: recover failed services in the right order',
    description:
      'Horizon finds what failed, maps everything that depends on it and recovers services step by step, with a person approving high-risk steps.',
    heading: 'Bring your services back in the right order',
  },
  {
    path: '/docs',
    title: 'MCP server and API docs | Horizon',
    description: 'Connect AI agents to Horizon over MCP. See every tool, its inputs and example calls for health checks, dependency maps and recovery plans.',
    heading: 'MCP server reference',
  },
  {
    path: '/subscription',
    title: 'Plans and pricing | Horizon',
    description: 'Start free on one cluster. Compare the Explorer, Guardian, Sentinel and Enterprise plans for incident recovery.',
    heading: 'Plans and pricing',
  },
  {
    path: '/patents',
    title: 'Research paper | Horizon',
    description: 'Read the research behind Horizon: dependency graphs, blast radius and ordered recovery for distributed systems.',
    heading: 'Research',
  },
  {
    path: '/policies',
    title: 'Privacy and policies | Horizon',
    description: 'What data Horizon collects, how approvals and the audit log work, and what the current simulation does and does not do.',
    heading: 'Privacy and policies',
  },
  { path: '/dashboard', title: 'Dashboard | Horizon', description: 'Service health and open incidents.', heading: 'Dashboard', isPrivate: true },
  { path: '/observability', title: 'Observability | Horizon', description: 'Simulated telemetry and incident detection.', heading: 'Observability', isPrivate: true },
  { path: '/architect', title: 'AI agent | Horizon', description: 'Describe a system and get its dependency map.', heading: 'AI agent', isPrivate: true },
  { path: '/topology', title: 'Dependency map | Horizon', description: 'Services and what they depend on.', heading: 'Dependency map', isPrivate: true },
  { path: '/recovery', title: 'Recovery | Horizon', description: 'Ordered recovery with human approval.', heading: 'Recovery', isPrivate: true },
  { path: '/pipeline', title: 'Recovery pipeline | Horizon', description: 'Guarded recovery runs, stage by stage.', heading: 'Recovery pipeline', isPrivate: true },
  { path: '/audit', title: 'Audit log | Horizon', description: 'Hash-linked record of every action.', heading: 'Audit log', isPrivate: true },
];

export const NOT_FOUND: PageMeta = {
  path: '',
  title: 'Page not found | Horizon',
  description: 'This page does not exist.',
  heading: 'Page not found',
  isPrivate: true,
};

export const metaFor = (pathname: string): PageMeta =>
  PAGES.find((p) => p.path === (pathname.replace(/\/+$/, '') || '/')) ?? NOT_FOUND;

export const FAQS = [
  {
    q: 'How does Horizon choose the recovery order?',
    a: 'It keeps a map of which service depends on which. When something fails, it sorts the affected services so that each one starts only after everything it needs is healthy. The AI model cannot change this order.',
  },
  {
    q: 'Does it touch real infrastructure?',
    a: 'Not today. Detection, planning, approvals and the audit log run on simulated services, so you can try failures safely.',
  },
  {
    q: 'Who approves a risky step?',
    a: 'A signed-in person. The recovery stays paused until they approve, and the audit log shows their name.',
  },
  {
    q: 'What does the AI model do?',
    a: 'It explains incidents, answers questions in several languages and drafts dependency maps from a description. If the model is unavailable, Horizon falls back to fixed rules.',
  },
  {
    q: 'Can I spot a changed audit record?',
    a: 'Yes. Each record includes the hash of the one before it, so editing, removing or reordering a record breaks the chain and the audit page says so.',
  },
];

/** Signed-in pages need an account. Unknown addresses show the not-found page to everyone. */
export const needsSignIn = (pathname: string): boolean => {
  const meta = metaFor(pathname);
  return meta !== NOT_FOUND && Boolean(meta.isPrivate);
};
