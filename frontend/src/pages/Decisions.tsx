import React, { useState, useEffect } from 'react';
import { Activity, Search, Download } from 'lucide-react';
import api from '../services/api';
import { Decision } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatCurrency } from '../utils/formatters';

export const Decisions: React.FC = () => {
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDecision, setFilterDecision] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setLoading(true);
    api.getDecisions(filterDecision || undefined)
      .then(data => setDecisions(data))
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  }, [filterDecision]);

  const filtered = decisions.filter((d) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.trim().toLowerCase();
    return (
      d.transaction_id.toLowerCase().includes(q) ||
      d.customer_id.toLowerCase().includes(q) ||
      d.final_action.toLowerCase().includes(q)
    );
  });

  const exportCsv = () => {
    const header = ['Tx ID', 'Customer', 'AI Recommendation', 'Policy Decision', 'Final Action', 'Execution Status', 'Recovered Amount', 'Reason'];
    const rows = filtered.map((d) => [
      d.transaction_id,
      d.customer_id,
      d.ai_recommended_action,
      d.policy_decision,
      d.final_action,
      d.execution_status,
      d.recovered_amount,
      `"${(d.reason || '').replace(/"/g, '""')}"`
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agentguard_decisions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && decisions.length === 0) {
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
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">Decision Outcomes Log</h2>
          <p className="text-xs sm:text-sm text-slate-400">Ledger of all AgentGuard policy evaluations, final actions and recovery values.</p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="relative col-span-2 sm:col-span-1 sm:w-48">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Tx / Customer..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-2 sm:py-1.5 text-base sm:text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <select
            value={filterDecision}
            onChange={(e) => setFilterDecision(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 sm:py-1.5 text-base sm:text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Outcomes</option>
            <option value="ALLOW">ALLOW</option>
            <option value="REVIEW">REVIEW</option>
            <option value="STOP">STOP</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Mobile Cards View */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="glass-panel rounded-xl p-6 text-center text-sm text-slate-500 border border-slate-900">
            No matching decisions found.
          </div>
        ) : (
          filtered.map((d) => (
            <div key={d.id} className="glass-panel rounded-xl p-4 border border-slate-900 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-slate-200">{d.transaction_id}</span>
                <StatusBadge status={d.policy_decision} />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-400">{d.customer_id}</span>
                <span className="font-mono text-emerald-400 font-bold">{formatCurrency(d.recovered_amount)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-900/80">
                <span className="font-mono text-indigo-400">{d.final_action}</span>
                <StatusBadge status={d.execution_status} />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{d.reason}</p>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block glass-panel rounded-xl overflow-hidden border border-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-900 bg-slate-900/10 text-xs text-slate-400 uppercase font-semibold">
                <th className="p-4">Tx ID</th>
                <th className="p-4">Customer</th>
                <th className="p-4">AI Rec.</th>
                <th className="p-4">Policy Intercept</th>
                <th className="p-4">Final Action</th>
                <th className="p-4">Execution Status</th>
                <th className="p-4">Recovered Amt</th>
                <th className="p-4">Outcome Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-sm">
              {filtered.map((d) => (
                <tr key={d.id} className="hover:bg-slate-900/20">
                  <td className="p-4 font-mono text-slate-300 font-semibold">{d.transaction_id}</td>
                  <td className="p-4 font-mono text-slate-400">{d.customer_id}</td>
                  <td className="p-4 font-mono text-xs text-indigo-400">{d.ai_recommended_action}</td>
                  <td className="p-4"><StatusBadge status={d.policy_decision} /></td>
                  <td className="p-4 font-mono text-xs text-slate-200 font-semibold">{d.final_action}</td>
                  <td className="p-4"><StatusBadge status={d.execution_status} /></td>
                  <td className="p-4 font-mono text-emerald-400 font-semibold">{formatCurrency(d.recovered_amount)}</td>
                  <td className="p-4 text-xs text-slate-400 max-w-sm truncate">{d.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default Decisions;
