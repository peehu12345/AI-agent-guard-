import React, { useState, useEffect } from 'react';
import { Activity, FileText, Power } from 'lucide-react';
import api from '../services/api';
import { Agent, DashboardKPIs } from '../types';
import { AgentBadge } from '../components/ui/AgentBadge';
import { StatusBadge } from '../components/ui/StatusBadge';
import { AgentFlowDiagram } from '../components/flow/AgentFlowDiagram';
import { formatDateTime } from '../utils/formatters';

export const LiveActivity: React.FC = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [feed, setFeed] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [agentRes, feedRes, confRes, kpiRes] = await Promise.all([
        api.getAgents(),
        api.getRecentActivity(),
        api.getConflicts(),
        api.getDashboardKPIs()
      ]);
      setAgents(agentRes);
      setFeed(feedRes.slice(0, 15));
      setConflicts(confRes);
      setKpis(kpiRes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 8000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleAgent = async (agentId: string) => {
    try {
      await api.toggleAgent(agentId);
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  if (loading && agents.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <Activity className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">Live Agent Activity</h2>
        <p className="text-xs sm:text-sm text-slate-400">Real-time supervision of active payment agent recommendations and policies.</p>
      </div>

      {/* Agents Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {agents.map((agent) => (
          <div key={agent.id} className="glass-panel rounded-xl p-4 sm:p-5 border border-slate-900 flex flex-col justify-between min-w-0">
            <div className="flex flex-wrap justify-between items-center gap-1.5 mb-3">
              <AgentBadge agentId={agent.agent_id} />
              <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono font-semibold shrink-0">
                P{agent.priority} • PRIORITY
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">{agent.description}</p>
            <div className="flex justify-between items-center text-xs text-slate-500 border-t border-slate-900 pt-3">
              <span className={`flex items-center gap-1.5 font-semibold ${agent.is_active ? 'text-emerald-400' : 'text-slate-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${agent.is_active ? 'bg-emerald-500 animate-ping' : 'bg-slate-600'}`}></span>
                {agent.is_active ? 'ACTIVE' : 'PAUSED'}
              </span>
              <button
                type="button"
                onClick={() => handleToggleAgent(agent.agent_id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                  agent.is_active
                    ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-amber-500/40 hover:text-amber-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                }`}
              >
                <Power className="w-3 h-3" />
                {agent.is_active ? 'Pause' : 'Enable'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Visual Centerpiece and Activity Feed Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* React Flow Visual Canvas */}
        <div className="lg:col-span-2 space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
            <h3 className="text-base sm:text-lg font-semibold text-slate-200">Autonomous Governance Topology</h3>
            <span className="text-xs text-slate-400">Visual Left-to-Right Decision Stream</span>
          </div>
          <AgentFlowDiagram conflicts={conflicts} kpis={kpis} />
        </div>

        {/* Live Feed Sidebar */}
        <div className="glass-panel rounded-xl p-4 sm:p-6 border border-slate-900 flex flex-col h-[340px] sm:h-[420px] lg:h-[450px]">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-900">
            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
            <h3 className="text-sm font-semibold text-slate-200">Real-time Control Log</h3>
          </div>
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 sm:pr-2">
            {feed.map((event) => (
              <div key={event.id} className="border-b border-slate-900/60 pb-3 last:border-b-0 space-y-1.5 min-w-0">
                <div className="flex flex-wrap justify-between items-center gap-1 text-xs">
                  <span className="font-mono text-slate-400 truncate">{event.transaction_id || 'SYSTEM'}</span>
                  <span className="text-[10px] text-slate-500 shrink-0">{formatDateTime(event.created_at)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300">
                    {event.event_type === 'CONFLICT'
                      ? 'COLLISION'
                      : event.event_type === 'HUMAN_REVIEW'
                      ? 'HUMAN REVIEW'
                      : event.event_type === 'WEBHOOK_INGEST'
                      ? 'WEBHOOK'
                      : 'DECISION'}
                  </span>
                  {event.policy_decision && <StatusBadge status={event.policy_decision} />}
                </div>
                <p className="text-xs text-slate-400 font-medium leading-relaxed break-words">{event.reason}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
export default LiveActivity;
