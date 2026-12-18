import React, { useState, useEffect } from 'react';
import { Activity, Search, Download } from 'lucide-react';
import api from '../services/api';
import { AgentBadge } from '../components/ui/AgentBadge';
import { StatusBadge } from '../components/ui/StatusBadge';
import { RiskBadge } from '../components/ui/RiskBadge';
import { formatCurrency, formatDateTime, formatConfidence } from '../utils/formatters';

export const AuditTrail: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    api.getRecentActivity()
      .then(data => setLogs(data))
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const filteredLogs = logs.filter((log) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.trim().toLowerCase();
    return (
      (log.transaction_id || '').toLowerCase().includes(q) ||
      (log.customer_id || '').toLowerCase().includes(q) ||
      (log.reason || '').toLowerCase().includes(q)
    );
  });

  const exportCsv = () => {
    const header = ['Event Type', 'Tx ID', 'Customer ID', 'Policy Decision', 'Final Action', 'Result', 'Recovered', 'Reason', 'Timestamp'];
    const rows = filteredLogs.map((l) => [
      l.event_type,
      l.transaction_id || '',
      l.customer_id || '',
      l.policy_decision || '',
      l.final_action || '',
      l.execution_result || '',
      l.recovered_amount ?? 0,
      `"${(l.reason || '').replace(/"/g, '""')}"`,
      l.created_at || ''
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agentguard_audit_trail.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Activity className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">Audit Trail Registry</h2>
          <p className="text-xs sm:text-sm text-slate-400">Append-only compliance log tracing agent recommendations, AI advice and deterministic policy overrides.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 sm:flex-none sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Tx / Reason..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-2 sm:py-1.5 text-base sm:text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/20 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {filteredLogs.map((log) => {
          const isExpanded = expandedId === log.id;
          return (
            <div key={log.id} className="glass-panel rounded-xl overflow-hidden border border-slate-900 transition-all duration-300">
              <div
                onClick={() => toggleExpand(log.id)}
                className="p-4 sm:p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 sm:gap-4 cursor-pointer hover:bg-slate-900/20 transition-colors select-none"
              >
                <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 w-full md:w-auto">
                  <div className="w-10 h-10 shrink-0 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold font-mono text-xs">
                    {log.event_type === 'CONFLICT'
                      ? 'CONF'
                      : log.event_type === 'HUMAN_REVIEW'
                      ? 'REV'
                      : log.event_type === 'WEBHOOK_INGEST'
                      ? 'WHK'
                      : 'DEC'}
                  </div>
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm text-slate-200 font-semibold">{log.transaction_id || 'SYSTEM_RUN'}</span>
                      <span className="text-[10px] text-slate-500">{formatDateTime(log.created_at)}</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed font-medium line-clamp-2 max-w-2xl">
                      {log.reason}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-900/70">
                  {log.policy_decision && <StatusBadge status={log.policy_decision} />}
                  <span className="text-xs font-semibold text-indigo-400">
                    {isExpanded ? 'Hide Trace' : 'Trace Pipeline'}
                  </span>
                </div>
              </div>

              {isExpanded && log.event_type !== 'CONFLICT' && (
                <div className="px-4 sm:px-6 pb-5 sm:pb-6 pt-3 border-t border-slate-900/80 bg-slate-950/20 animate-fadeIn space-y-4 sm:space-y-6">
                  <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider">Decision Chain Timeline</h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 relative">
                    {/* Node 1: Recommendation */}
                    <div className="glass-panel bg-slate-950 rounded-xl p-4 border border-slate-900 space-y-2 relative">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-semibold uppercase">1. Proposal</span>
                        {log.agent_ids && <AgentBadge agentId={log.agent_ids[0]} />}
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Proposed Action:</span>
                        <p className="font-mono text-xs text-indigo-400 font-bold">{log.ai_recommendation}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Alert Value:</span>
                        <p className="font-mono text-xs text-slate-200 font-semibold">{formatCurrency(log.amount || 0)}</p>
                      </div>
                    </div>

                    {/* Node 2: AI Supervisor */}
                    <div className="glass-panel bg-slate-950 rounded-xl p-4 border border-slate-900 space-y-2">
                      <span className="text-xs text-slate-500 font-semibold uppercase block">2. AI Advisor</span>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Confidence:</span>
                        <p className="font-mono text-xs text-slate-200 font-bold">{formatConfidence(log.ai_confidence || 0.85)}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Risk Assessment:</span>
                        <div><RiskBadge risk={log.risk_level || 'MEDIUM'} /></div>
                      </div>
                    </div>

                    {/* Node 3: Policy Filter */}
                    <div className="glass-panel bg-slate-950 rounded-xl p-4 border border-slate-900 space-y-2">
                      <span className="text-xs text-slate-500 font-semibold uppercase block">3. Policy Engine</span>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Intercept:</span>
                        <div><StatusBadge status={log.policy_decision} /></div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Triggers:</span>
                        <p className="text-xs text-slate-400 font-medium">{log.triggered_policies?.join(', ') || 'None'}</p>
                      </div>
                    </div>

                    {/* Node 4: Execution */}
                    <div className="glass-panel bg-slate-950 rounded-xl p-4 border border-slate-900 space-y-2">
                      <span className="text-xs text-slate-500 font-semibold uppercase block">4. Execution</span>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Final Action:</span>
                        <p className="font-mono text-xs text-indigo-400 font-bold">{log.final_action}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-slate-500">Sim Result:</span>
                        <p className="font-mono text-xs text-emerald-400 font-bold">{log.execution_result || 'PENDING_REVIEW'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default AuditTrail;
