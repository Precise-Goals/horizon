import React, { useState } from 'react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import type { AuditLogEntry } from '../../types';
import { cn } from '../../lib/utils';
import {
  Search,
  Download,
  Filter,
} from 'lucide-react';

interface AuditTableProps {
  logs: AuditLogEntry[];
  className?: string;
}

export const AuditTable: React.FC<AuditTableProps> = ({ logs, className }) => {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');

  const filteredLogs = logs.filter((l) => {
    const matchesSeverity = severityFilter === 'all' || l.severity.toLowerCase() === severityFilter.toLowerCase();
    const matchesSearch =
      l.action.toLowerCase().includes(search.toLowerCase()) ||
      l.actor.toLowerCase().includes(search.toLowerCase()) ||
      l.details.toLowerCase().includes(search.toLowerCase());
    return matchesSeverity && matchesSearch;
  });

  const exportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filteredLogs, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `horizon_audit_trail_${new Date().toISOString()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <Card className={cn('p-6 skeuo-card border-[#E5D7C5]', className)}>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 mb-6 border-b border-[#EADCC9]">
        <div>
          <h2 className="text-base font-semibold text-[#1A1A1A] tracking-tight">
            Records
          </h2>
          <p className="text-xs text-[#6E6258] font-medium">
            Newest first. Export keeps the hashes.
          </p>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative min-w-52 flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6258]" />
            <input
              type="search"
              aria-label="Search records"
              placeholder="Search actions or actors..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 rounded-xl skeuo-well text-xs text-[#1A1A1A] placeholder-[#8A7B6D] focus:outline-none focus:ring-2 focus:ring-[#0047AB]/20 transition-all font-medium"
            />
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#FAF3EA] border border-[#E5D7C5]">
            <Filter className="w-3.5 h-3.5 text-[#6E6258] ml-2" />
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-transparent text-xs text-[#1A1A1A] font-semibold pr-2 py-1 focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-white">All Severities</option>
              <option value="info" className="bg-white">Info</option>
              <option value="warning" className="bg-white">Warning</option>
              <option value="critical" className="bg-white">Critical</option>
            </select>
          </div>

          <Button variant="secondary" size="sm" onClick={exportJSON} className="gap-1.5 text-xs font-semibold">
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </Button>
        </div>
      </div>

      {/* Modern Porcelain Ledger Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E5D7C5] bg-white shadow-xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FAF3EA] border-b border-[#EADCC9] text-[#6E6258] font-mono tracking-wider text-xs font-semibold">
              <th className="p-3.5">Timestamp</th>
              <th className="p-3.5">Actor or run</th>
              <th className="p-3.5">Action Executed</th>
              <th className="p-3.5">Details</th>
              <th className="p-3.5">Severity</th>
              <th className="p-3.5">Hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4EBE0]">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#6E6258] font-medium">
                  {logs.length === 0 ? 'Nothing recorded yet.' : 'No records match. Clear the search or filter.'}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => {
                const isCrit = log.severity.toLowerCase() === 'critical';
                const isWarn = log.severity.toLowerCase() === 'warning';

                return (
                  <tr
                    key={log.id}
                    className="hover:bg-[#FFF8F0] transition-colors font-mono"
                  >
                    <td className="p-3.5 text-[#5A4E44] whitespace-nowrap font-medium">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="p-3.5 font-semibold text-[#1A1A1A] whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#FAF3EA] border border-[#E5D7C5] text-xs">
                        {log.actor}
                      </span>
                    </td>
                    <td className="p-3.5 font-sans font-semibold text-[#1A1A1A]">
                      {log.action}
                    </td>
                    <td className="p-3.5 font-sans text-[#5A4E44] min-w-64 font-medium">
                      {log.details || '-'}
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      <Badge
                        status={isCrit ? 'down' : isWarn ? 'degraded' : 'healthy'}
                      >
                        {log.severity}
                      </Badge>
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      <code title={log.hash} className="text-xs text-[#0047AB]">
                        {log.hash?.replace(/^0x/, '').slice(0, 12)}
                      </code>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 pt-3 border-t border-[#EADCC9] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#6E6258] font-medium">
        <span>
          Showing {filteredLogs.length} of {logs.length} records
        </span>
      </div>
    </Card>
  );
};
