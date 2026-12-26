import React, { useState } from 'react';
import { Activity, ExternalLink, Wifi } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '../../lib/utils';

interface McpPanelProps {
  className?: string;
}

export const McpPanel: React.FC<McpPanelProps> = ({ className }) => {
  const [mcpStatus, setMcpStatus] = useState<{
    state: 'idle' | 'pinging' | 'online' | 'offline';
    latencyMs?: number;
    message?: string;
    payload?: unknown;
  }>({ state: 'idle' });

  const testMcpServerConnection = async () => {
    setMcpStatus({ state: 'pinging', message: 'Testing connection to Render MCP server...' });
    const startTime = Date.now();
    try {
      const res = await fetch('https://horizon-mcp-server-phf8.onrender.com/health', {
        method: 'GET',
        signal: AbortSignal.timeout(6000),
      });
      const latency = Date.now() - startTime;
      if (res.ok) {
        const data = await res.json();
        setMcpStatus({
          state: 'online',
          latencyMs: latency,
          message: `Connected to Render MCP Server (HTTP 200 in ${latency}ms)`,
          payload: data,
        });
      } else {
        setMcpStatus({
          state: 'offline',
          latencyMs: latency,
          message: `Server returned HTTP ${res.status}: ${res.statusText}`,
        });
      }
    } catch {
      const latency = Date.now() - startTime;
      setMcpStatus({
        state: 'offline',
        latencyMs: latency,
        message: 'Render Free Tier is warming up or sleeping. Ready for wake-up retry.',
      });
    }
  };

  return (
    <div
      className={cn(
        'p-4 rounded-2xl bg-[#FAF3EA] border border-[#E5D7C5] shadow-inner flex-1 min-h-[440px] flex flex-col justify-between text-xs space-y-4',
        className
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#E5D7C5] pb-2">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-[#0047AB]" />
            <span className="font-semibold text-[#1A1A1A]">Render MCP Server Gateway</span>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-stone-200 text-stone-700 font-semibold">FASTAPI + FASTMCP</span>
        </div>

        <div className="p-3 rounded-xl bg-white border border-[#E8DAC8] space-y-1.5 font-mono text-xs">
          <div className="text-[#6E6258] text-xs font-semibold">Target MCP Endpoint:</div>
          <div className="text-[#1A1A1A] font-semibold truncate">https://horizon-mcp-server-phf8.onrender.com</div>
          <div className="flex items-center gap-2 pt-1 text-xs text-[#6E6258]">
            <span>Protocol: 2024-11-05</span>
            <span>•</span>
            <span>12 Registered Tools</span>
          </div>
        </div>

        {/* Ping MCP Server Button */}
        <button
          onClick={testMcpServerConnection}
          disabled={mcpStatus.state === 'pinging'}
          className="w-full py-2.5 rounded-xl bg-[#0047AB] hover:bg-blue-800 text-white font-semibold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Activity className={cn('w-4 h-4 text-white', mcpStatus.state === 'pinging' && 'animate-spin')} />
          <span>{mcpStatus.state === 'pinging' ? 'Testing Connection...' : 'Ping MCP Server from Website'}</span>
        </button>

        {/* Result status */}
        {mcpStatus.state !== 'idle' && (
          <div
            className={cn(
              'p-3 rounded-xl border text-xs font-mono space-y-1',
              mcpStatus.state === 'online'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : mcpStatus.state === 'offline'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
            )}
          >
            <div className="font-semibold flex items-center gap-1.5">
              <span className={cn('w-2 h-2 rounded-full', mcpStatus.state === 'online' ? 'bg-emerald-500' : 'bg-amber-500')} />
              <span>{mcpStatus.message}</span>
            </div>
            {Boolean(mcpStatus.payload) && (
              <pre className="text-xs max-h-24 overflow-y-auto text-emerald-800 pt-1">{JSON.stringify(mcpStatus.payload, null, 2)}</pre>
            )}
          </div>
        )}

        {/* MCP Tool Registry Highlights */}
        <div className="space-y-1.5 pt-1">
          <div className="text-xs font-mono text-[#6E6258] font-semibold">12 Registered MCP Tools:</div>
          <div className="flex flex-wrap gap-1">
            {[
              'horizon_get_topology',
              'horizon_probe_health',
              'horizon_trigger_recovery',
              'horizon_submit_gate_approval',
              'horizon_get_incident_timeline',
              'horizon_broadcast_incident',
            ].map((t) => (
              <span key={t} className="px-2 py-0.5 rounded-md bg-white border border-[#E5D7C5] text-xs font-mono text-stone-700">
                {t}
              </span>
            ))}
            <span className="px-2 py-0.5 rounded-md bg-stone-200 text-xs font-mono text-stone-600 font-semibold">+6 more</span>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-[#E5D7C5] text-xs text-[#6E6258] flex items-center justify-between">
        <span>Inbound Webhook: /api/v1/incidents/webhook</span>
        <Link to="/docs" className="text-[#0047AB] font-semibold hover:underline flex items-center gap-0.5">
          Docs <ExternalLink className="w-2.5 h-2.5" />
        </Link>
      </div>
    </div>
  );
};
