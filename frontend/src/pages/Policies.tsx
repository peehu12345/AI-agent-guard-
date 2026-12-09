import React, { useState, useEffect } from 'react';
import { Activity, Edit3, Check, X } from 'lucide-react';
import api from '../services/api';
import { Policy } from '../types';

export const Policies: React.FC = () => {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchPolicies = async () => {
    try {
      const data = await api.getPolicies();
      setPolicies(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolicies();
  }, []);

  const handleToggle = async (id: string) => {
    try {
      setErrorMsg(null);
      await api.togglePolicy(id);
      fetchPolicies();
    } catch (e) {
      console.error(e);
      setErrorMsg('Failed to toggle policy status.');
    }
  };

  const startEdit = (policy: Policy) => {
    setEditingId(policy.id);
    setDraftValue(policy.parameter_value);
    setErrorMsg(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftValue('');
    setErrorMsg(null);
  };

  const handleSave = async (id: string) => {
    try {
      setSaving(true);
      setErrorMsg(null);
      await api.updatePolicy(id, draftValue);
      setEditingId(null);
      await fetchPolicies();
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      setErrorMsg(typeof detail === 'string' ? detail : 'Invalid policy parameter value.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Activity className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">Deterministic Safety Guardrails</h2>
        <p className="text-sm text-slate-400">Manage rules and thresholds governing autonomous recovery agent jurisdictions. LLMs advise, Policies decide.</p>
      </div>

      {errorMsg && (
        <div className="glass-panel rounded-xl p-4 border border-red-500/30 bg-red-500/10 text-xs text-red-400 font-medium">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6">
        {policies.map((p) => {
          const isEditing = editingId === p.id;
          return (
            <div key={p.id} className="glass-panel rounded-xl p-6 border border-slate-900 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-semibold text-slate-200 text-sm">{p.name}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold border ${
                    p.rule_type === 'HARD'
                      ? 'bg-red-500/10 border-red-500/20 text-red-400'
                      : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                  }`}>
                    {p.rule_type} RULE
                  </span>
                  <span className="text-[10px] bg-slate-800 text-slate-500 px-2 py-0.5 rounded font-mono font-semibold">
                    TRIGGER: {p.action_on_trigger}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed font-medium">{p.description}</p>
                <div className="flex items-center gap-2 pt-2 text-[11px] font-mono text-slate-500 flex-wrap">
                  <span className="text-slate-600 font-semibold">Param Key:</span>
                  <span className="text-slate-400">{p.parameter_key}</span>
                  <span className="text-slate-600 ml-3 font-semibold">Param Value:</span>
                  {isEditing ? (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="text"
                        value={draftValue}
                        onChange={(e) => setDraftValue(e.target.value)}
                        className="bg-slate-950 border border-indigo-500/40 rounded px-2 py-0.5 text-slate-100 text-xs focus:outline-none focus:border-indigo-400 w-40"
                      />
                      <button
                        onClick={() => handleSave(p.id)}
                        disabled={saving}
                        className="p-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                        title="Save"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="p-1 rounded bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2">
                      <span className="text-slate-200 font-semibold">{p.parameter_value}</span>
                      <button
                        onClick={() => startEdit(p)}
                        className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 cursor-pointer"
                        title="Edit parameter value"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 md:border-l md:border-slate-900 md:pl-6 w-full md:w-auto md:min-w-[150px] justify-end">
                <button
                  onClick={() => handleToggle(p.id)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-all duration-200 cursor-pointer ${
                    p.is_active
                      ? 'bg-indigo-500/10 border-indigo-500/20 hover:bg-indigo-500/20 text-indigo-400'
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                  }`}
                >
                  {p.is_active ? 'Active Guard' : 'Disabled Guard'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default Policies;
