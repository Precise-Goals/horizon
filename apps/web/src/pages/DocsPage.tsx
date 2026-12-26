import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { PageHeader } from '../components/tech/PageHeader';
import tools from '../data/mcp-tools.json';

export const MCP_SERVER = 'https://horizon-mcp-server-phf8.onrender.com';

interface ToolParam {
  type: string;
  description?: string;
  enum?: string[];
}
interface Tool {
  name: string;
  description: string;
  inputSchema: { properties: Record<string, ToolParam>; required: string[] };
}
// Generated from the server's own tool list, see mcpserver/tests/test_docs_tools.py
const TOOLS = tools as unknown as Tool[];

const SETUPS = [
  {
    id: 'remote',
    label: 'Hosted server',
    note: 'For clients that support remote MCP servers over SSE. The free host sleeps when idle, so the first call can take a minute.',
    code: JSON.stringify({ mcpServers: { horizon: { url: `${MCP_SERVER}/sse` } } }, null, 2),
  },
  {
    id: 'local',
    label: 'Your machine',
    note: 'Run this from the mcpserver folder, after installing requirements.txt.',
    code: JSON.stringify({ mcpServers: { horizon: { command: 'python', args: ['-m', 'app.main', '--stdio'] } } }, null, 2),
  },
  {
    id: 'http',
    label: 'Plain HTTP',
    note: 'Every tool also answers a single JSON-RPC request.',
    code: `curl -X POST ${MCP_SERVER}/mcp \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call",
       "params":{"name":"horizon_get_topology","arguments":{}}}'`,
  },
];

const ROUTES = [
  ['GET', '/api/v1/health', 'Server status and tool count'],
  ['GET', '/api/v1/mcp/tools', 'All tools and their inputs'],
  ['GET', '/api/v1/nodes', 'Services with status and latency'],
  ['GET', '/api/v1/graph/analysis', 'Recovery tiers in dependency order'],
  ['GET', '/api/v1/urgency/{node_id}', 'How urgent a failure of one service is'],
  ['POST', '/api/v1/chaos', 'Fail or heal a simulated service'],
  ['POST', '/api/v1/topology/custom-pipeline', 'Load your own dependency map'],
  ['POST', '/api/v1/ai/chat', 'Ask the AI model. 20 requests a minute per client'],
  ['POST', '/api/v1/incidents/webhook', 'Send in an alert. Needs the X-Horizon-Webhook-Secret header'],
];

const CodeBlock: React.FC<{ code: string; className?: string }> = ({ code, className = '' }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // The browser blocked it. The text can still be selected by hand.
    }
  };
  return (
    <div className={`relative rounded-2xl bg-[#0A1B38] ${className}`}>
      <button
        type="button"
        onClick={copy}
        className="absolute right-3 top-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-white/15 px-3 text-sm font-semibold text-white hover:bg-white/25"
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
      <pre className="overflow-x-auto p-5 pt-18 text-sm leading-relaxed text-[#E0ECFF] sm:pt-5 sm:pr-28">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const DocsPage: React.FC = () => {
  const [setupId, setSetupId] = useState(SETUPS[0].id);
  const setup = SETUPS.find((s) => s.id === setupId) ?? SETUPS[0];

  return (
    <div className="docs-page-container w-full space-y-14">
      <PageHeader
        title="MCP server reference"
        description="Connect your own AI tools to Horizon. They can check health, read the dependency map and propose recoveries on simulated services."
        art="code"
      >
        <a href="#tools" className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 text-sm font-semibold text-[#0047AB]">
          See all {TOOLS.length} tools
        </a>
        <a href="#api" className="inline-flex min-h-11 items-center rounded-xl border border-white px-5 text-sm font-semibold text-white">
          REST routes
        </a>
      </PageHeader>

      <section aria-labelledby="connect" className="space-y-5">
        <h2 id="connect" className="text-2xl font-semibold">
          Connect
        </h2>
        <div className="flex flex-wrap gap-2">
          {SETUPS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === setup.id}
              onClick={() => setSetupId(s.id)}
              className={`min-h-11 cursor-pointer rounded-xl border px-4 text-sm font-semibold ${
                s.id === setup.id ? 'border-[#0047AB] bg-[#0047AB] text-white' : 'border-[#D9C8B5] bg-white hover:border-[#0047AB]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="max-w-2xl text-base text-[#5A4E44]">{setup.note}</p>
        <CodeBlock code={setup.code} />
      </section>

      <section id="tools" className="scroll-mt-28 space-y-5">
        <h2 className="text-2xl font-semibold">Tools</h2>
        <div className="divide-y divide-[#D9C8B5] rounded-3xl border border-[#D9C8B5] bg-white">
          {TOOLS.map((t) => {
            const params = Object.entries(t.inputSchema.properties);
            return (
              <article key={t.name} className="grid gap-4 p-6 lg:grid-cols-2 lg:gap-10">
                <div>
                  <h3 className="break-all font-mono text-base font-semibold text-[#0047AB]">{t.name}</h3>
                  <p className="mt-2 text-base text-[#3F3730]">{t.description}</p>
                </div>
                <dl className="space-y-3 text-sm">
                  {params.length === 0 && <dt className="text-[#5A4E44]">No inputs</dt>}
                  {params.map(([name, p]) => (
                    <div key={name}>
                      <dt className="flex flex-wrap items-baseline gap-2">
                        <code className="font-semibold">{name}</code>
                        <span className="text-[#5A4E44]">
                          {p.type}, {t.inputSchema.required.includes(name) ? 'required' : 'optional'}
                        </span>
                      </dt>
                      <dd className="text-[#3F3730]">{p.description}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            );
          })}
        </div>
      </section>

      <section id="api" className="scroll-mt-28 space-y-5">
        <h2 className="text-2xl font-semibold">REST routes</h2>
        <ul className="divide-y divide-[#D9C8B5] rounded-3xl border border-[#D9C8B5] bg-white px-6">
          {ROUTES.map(([method, path, text]) => (
            <li key={path} className="grid gap-1 py-4 md:grid-cols-[4rem_1.2fr_1.5fr] md:items-baseline md:gap-4">
              <span className="font-mono text-sm font-semibold text-[#0047AB]">{method}</span>
              <code className="break-all text-sm font-semibold">{path}</code>
              <span className="text-base text-[#3F3730]">{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
