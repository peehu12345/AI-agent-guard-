import React, { useState, useEffect } from 'react';
import { Activity, Search } from 'lucide-react';
import api from '../services/api';
import { Transaction } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { RiskBadge } from '../components/ui/RiskBadge';
import { formatCurrency, formatDateTime, formatPercent } from '../utils/formatters';

export const Transactions: React.FC = () => {
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setLoading(true);
    api.getTransactions(statusFilter || undefined, riskFilter || undefined)
      .then(data => {
        setTxns(data || []);
        setError(null);
      })
      .catch(e => {
        console.error(e);
        setError('Failed to load transactions.');
      })
      .finally(() => setLoading(false));
  }, [statusFilter, riskFilter]);

  const filteredTxns = txns.filter((t) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.trim().toLowerCase();
    return t.transaction_id.toLowerCase().includes(q) || t.customer_id.toLowerCase().includes(q);
  });

  if (loading && txns.length === 0) {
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
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">Failed Transactions Registry</h2>
          <p className="text-xs sm:text-sm text-slate-400">Ledger of all payment failures imported into AgentGuard simulation pipeline.</p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="relative col-span-2 sm:col-span-1 sm:w-52">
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 sm:py-1.5 text-base sm:text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="RECOVERED">RECOVERED</option>
            <option value="PENDING">PENDING</option>
            <option value="STOPPED">STOPPED</option>
            <option value="FAILED">FAILED</option>
          </select>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 sm:py-1.5 text-base sm:text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Risk Levels</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="glass-panel rounded-xl p-4 border border-red-500/30 bg-red-500/10 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Mobile Cards View */}
      <div className="md:hidden space-y-3">
        {filteredTxns.length === 0 ? (
          <div className="glass-panel rounded-xl p-6 text-center text-sm text-slate-500 border border-slate-900">
            No matching transactions found.
          </div>
        ) : (
          filteredTxns.map((t) => (
            <div key={t.id} className="glass-panel rounded-xl p-4 border border-slate-900 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-slate-200">{t.transaction_id}</span>
                <StatusBadge status={t.status} />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-400">{t.customer_id}</span>
                <span className="font-mono text-base font-bold text-slate-100">{formatCurrency(t.amount)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-900/80 text-xs">
                <div className="flex items-center gap-2">
                  <RiskBadge risk={t.risk_level} />
                  <span className="font-mono text-indigo-400 font-semibold">{formatPercent(t.recovery_probability)}</span>
                </div>
                <span className="font-mono text-slate-400">Retries: {t.retry_count}/2</span>
              </div>
              <p className="text-[11px] text-slate-500">{formatDateTime(t.created_at)}</p>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block glass-panel rounded-xl overflow-hidden border border-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-900 bg-slate-900/10 text-xs text-slate-400 uppercase font-semibold">
                <th className="p-4">Tx ID</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4">Retry Index</th>
                <th className="p-4">Recovery Prob.</th>
                <th className="p-4">Risk Category</th>
                <th className="p-4">Failed Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-sm">
              {filteredTxns.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    No matching transactions found.
                  </td>
                </tr>
              ) : (
                filteredTxns.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-900/20">
                    <td className="p-4 font-mono text-slate-300 font-semibold">{t.transaction_id}</td>
                    <td className="p-4 font-mono text-slate-400">{t.customer_id}</td>
                    <td className="p-4 font-mono text-slate-200">{formatCurrency(t.amount)}</td>
                    <td className="p-4"><StatusBadge status={t.status} /></td>
                    <td className="p-4 font-mono text-slate-400">{t.retry_count} / 2</td>
                    <td className="p-4 font-mono text-indigo-400 font-semibold">{formatPercent(t.recovery_probability)}</td>
                    <td className="p-4"><RiskBadge risk={t.risk_level} /></td>
                    <td className="p-4 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(t.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default Transactions;
