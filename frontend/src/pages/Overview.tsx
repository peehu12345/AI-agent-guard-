import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  AlertOctagon,
  Users,
  ShieldCheck,
  Ban,
  Activity,
  ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import api from '../services/api';
import { MetricCard } from '../components/ui/MetricCard';
import { StatusBadge } from '../components/ui/StatusBadge';
import { RiskBadge } from '../components/ui/RiskBadge';
import { formatCurrency, formatPercent } from '../utils/formatters';
import { DashboardKPIs } from '../types';

export const Overview: React.FC = () => {
  const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [pieData, setPieData] = useState<any[]>([]);
  const [historyData, setHistoryData] = useState<Array<{ name: string; AtRisk: number; Recovered: number }>>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [kpiRes, decRes, confRes, pieRes, histRes] = await Promise.all([
        api.getDashboardKPIs(),
        api.getDecisions(),
        api.getConflicts(),
        api.getDecisionBreakdown(),
        api.getRecoveryHistory()
      ]);
      setKpis(kpiRes);
      setDecisions(decRes.slice(0, 5));
      setConflicts(confRes.slice(0, 3));
      setHistoryData(histRes || []);

      // Handle pie chart styling
      const formattedPie = pieRes.map(item => {
        let color = '#10b981';
        if (item.name === 'REVIEW') color = '#f59e0b';
        if (item.name === 'STOP') color = '#ef4444';
        return { ...item, color };
      });
      setPieData(formattedPie);
    } catch (e) {
      console.error("Error loading dashboard data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !kpis) {
    return (
      <div className="flex justify-center items-center h-64">
        <Activity className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  const totalDecisions = pieData.reduce((acc, item) => acc + (Number(item.value) || 0), 0);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">Governance Dashboard</h2>
          <p className="text-xs sm:text-sm text-slate-400">AI payment supervisor logs, conflict resolutions and hard policy compliance.</p>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        <MetricCard
          icon={AlertOctagon}
          label="Revenue At Risk"
          value={formatCurrency(kpis?.revenue_at_risk || 0)}
          glowColor="danger"
          description="Total value of outstanding failed transaction alerts."
        />
        <MetricCard
          icon={TrendingUp}
          label="Gross Revenue Recovered"
          value={formatCurrency(kpis?.gross_recovered || 0)}
          glowColor="success"
          description="Simulated recovery revenue through approved agent actions."
        />
        <MetricCard
          icon={ShieldCheck}
          label="Conflicts Prevented"
          value={kpis?.conflicts_detected || 0}
          glowColor="primary"
          description={`${kpis?.conflict_rate || 0}% of all transactions faced competing agent interventions.`}
        />
        <MetricCard
          icon={Ban}
          label="Unsafe Actions Blocked"
          value={kpis?.actions_stopped || 0}
          glowColor="danger"
          description={`${kpis?.policy_override_rate || 0}% of agent actions stopped by policy overrides.`}
        />
        <MetricCard
          icon={Users}
          label="Human Review Escorted"
          value={kpis?.reviews_pending || 0}
          glowColor="warning"
          description="Pending human override or approval in the review queue."
        />
        <MetricCard
          icon={Activity}
          label="Managed Customers"
          value={kpis?.total_customers || 0}
          glowColor="info"
          description="Total database synthetic client segments protected."
        />
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Recovery area chart */}
        <div className="lg:col-span-2 glass-panel rounded-xl p-4 sm:p-6 border border-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-6">
            <h3 className="text-base sm:text-lg font-semibold text-slate-200">Recovery Pipeline Progress</h3>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                At Risk
              </span>
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Recovered
              </span>
            </div>
          </div>
          <div className="h-60 sm:h-72 lg:h-80">
            {historyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorAtRisk" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorRecovered" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis
                    stroke="#64748b"
                    width={54}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v: number) =>
                      v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                    }
                  />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#f1f5f9', fontSize: '12px' }} />
                  <Area type="monotone" dataKey="AtRisk" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorAtRisk)" name="At Risk" />
                  <Area type="monotone" dataKey="Recovered" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorRecovered)" name="Recovered" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                Run a simulation to view recovery progression.
              </div>
            )}
          </div>
        </div>

        {/* Pie Breakdown */}
        <div className="glass-panel rounded-xl p-4 sm:p-6 border border-slate-900 flex flex-col justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-200 mb-1">Decision Outcomes</h3>
            <p className="text-xs text-slate-400 mb-4 sm:mb-6">Split of AgentGuard policy interventions.</p>
          </div>
          <div className="h-48 flex justify-center items-center relative">
            {pieData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={78}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#f1f5f9', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold font-mono text-slate-100">{totalDecisions}</span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Total</span>
                </div>
              </>
            ) : (
              <div className="text-slate-500 text-sm">No decisions logged.</div>
            )}
          </div>
          <div className="space-y-2 mt-4">
            {pieData.map((entry, index) => (
              <div key={index} className="flex justify-between text-xs sm:text-sm items-center">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
                  <span className="text-slate-400 uppercase font-medium">{entry.name}</span>
                </span>
                <span className="font-mono text-slate-200 font-semibold">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tables section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {/* Recent Conflicts */}
        <div className="glass-panel rounded-xl p-4 sm:p-6 border border-slate-900">
          <div className="flex justify-between items-center mb-4 sm:mb-6">
            <h3 className="text-base sm:text-lg font-semibold text-slate-200">Recent Inter-Agent Collisions</h3>
            <Link to="/conflicts" className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 shrink-0">
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {conflicts.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No collisions detected yet.</p>
          ) : (
            <>
              <div className="md:hidden space-y-3">
                {conflicts.map((c) => (
                  <div key={c.id} className="rounded-lg bg-slate-950/60 border border-slate-900 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-200">{c.customer_id}</span>
                      <span className="text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded font-semibold">
                        {c.conflict_type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{c.resolution_reason}</p>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase font-semibold">
                      <th className="pb-3 pr-3">Customer ID</th>
                      <th className="pb-3 pr-3">Type</th>
                      <th className="pb-3">Resolution Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40 text-sm">
                    {conflicts.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-900/20">
                        <td className="py-3 pr-3 font-mono text-slate-300 whitespace-nowrap">{c.customer_id}</td>
                        <td className="py-3 pr-3 text-slate-400 text-xs font-semibold whitespace-nowrap">{c.conflict_type.replace('_', ' ')}</td>
                        <td className="py-3 text-slate-400 max-w-xs truncate">{c.resolution_reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Recent Decisions */}
        <div className="glass-panel rounded-xl p-4 sm:p-6 border border-slate-900">
          <div className="flex justify-between items-center mb-4 sm:mb-6">
            <h3 className="text-base sm:text-lg font-semibold text-slate-200">Recent Decision Outcomes</h3>
            <Link to="/decisions" className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 shrink-0">
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {decisions.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No decisions recorded yet.</p>
          ) : (
            <>
              <div className="md:hidden space-y-3">
                {decisions.map((d) => (
                  <div key={d.id} className="rounded-lg bg-slate-950/60 border border-slate-900 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-200">{d.transaction_id}</span>
                      <StatusBadge status={d.policy_decision} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-indigo-400">{d.ai_recommended_action}</span>
                      <span className="font-mono font-semibold text-slate-200">{formatCurrency(d.recovered_amount || 0)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase font-semibold">
                      <th className="pb-3 pr-3">Tx ID</th>
                      <th className="pb-3 pr-3">AI Action</th>
                      <th className="pb-3 pr-3">Policy Intercept</th>
                      <th className="pb-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40 text-sm">
                    {decisions.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-900/20">
                        <td className="py-3 pr-3 font-mono text-slate-300 whitespace-nowrap">{d.transaction_id}</td>
                        <td className="py-3 pr-3 font-mono text-xs text-indigo-400 whitespace-nowrap">{d.ai_recommended_action}</td>
                        <td className="py-3 pr-3"><StatusBadge status={d.policy_decision} /></td>
                        <td className="py-3 font-mono text-slate-300 whitespace-nowrap">{formatCurrency(d.recovered_amount || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
export default Overview;
