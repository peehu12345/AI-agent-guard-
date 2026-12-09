import React, { useState } from 'react';
import { Sliders, Play, Activity, ShieldCheck, AlertTriangle, Sparkles, Cpu, Webhook, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { AgentBadge } from '../components/ui/AgentBadge';
import { StatusBadge } from '../components/ui/StatusBadge';
import { RiskBadge } from '../components/ui/RiskBadge';
import { formatCurrency, formatConfidence } from '../utils/formatters';

export const Sandbox: React.FC = () => {
  const [ingestMode, setIngestMode] = useState<'dryrun' | 'webhook'>('dryrun');
  const [customerName, setCustomerName] = useState('Rohan Verma');
  const [customerEmail, setCustomerEmail] = useState('rohan.verma@example.com');
  const [paymentMethod, setPaymentMethod] = useState('UPI Autopay');
  const [failureReason, setFailureReason] = useState('insufficient_funds');

  const [amount, setAmount] = useState(65000);
  const [retryCount, setRetryCount] = useState(0);
  const [recoveryProb, setRecoveryProb] = useState(0.75);
  const [interventionCost, setInterventionCost] = useState(400);
  const [prevPayments, setPrevPayments] = useState(3);
  const [lastContactHours, setLastContactHours] = useState(48);
  const [optOut, setOptOut] = useState(false);
  const [riskLevel, setRiskLevel] = useState('HIGH');
  const [useLlm, setUseLlm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (ingestMode === 'webhook') {
        const res = await api.ingestWebhook({
          customer_email: customerEmail,
          customer_name: customerName,
          amount,
          currency: 'INR',
          payment_method: paymentMethod,
          failure_reason: failureReason,
          retry_count: retryCount,
          recovery_probability: recoveryProb,
          intervention_cost: interventionCost,
          previous_successful_payments: prevPayments,
          last_contact_hours_ago: lastContactHours,
          customer_opt_out: optOut,
          risk_level: riskLevel,
          use_llm: useLlm,
        });
        setResult({ ...res, mode: 'webhook' });
      } else {
        const res = await api.evaluateTransaction({
          amount,
          retry_count: retryCount,
          recovery_probability: recoveryProb,
          intervention_cost: interventionCost,
          previous_successful_payments: prevPayments,
          last_contact_hours_ago: lastContactHours,
          customer_opt_out: optOut,
          risk_level: riskLevel,
          use_llm: useLlm,
        });
        setResult({ ...res, mode: 'dryrun' });
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to process transaction.');
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (preset: 'opt_out' | 'high_value' | 'conflict' | 'safe') => {
    if (preset === 'opt_out') {
      setAmount(4500); setRetryCount(0); setRecoveryProb(0.85); setInterventionCost(100);
      setPrevPayments(4); setLastContactHours(72); setOptOut(true); setRiskLevel('LOW');
    } else if (preset === 'high_value') {
      setAmount(85000); setRetryCount(0); setRecoveryProb(0.8); setInterventionCost(500);
      setPrevPayments(5); setLastContactHours(48); setOptOut(false); setRiskLevel('HIGH');
    } else if (preset === 'conflict') {
      setAmount(35000); setRetryCount(0); setRecoveryProb(0.55); setInterventionCost(300);
      setPrevPayments(3); setLastContactHours(48); setOptOut(false); setRiskLevel('MEDIUM');
    } else {
      setAmount(6000); setRetryCount(0); setRecoveryProb(0.88); setInterventionCost(120);
      setPrevPayments(4); setLastContactHours(72); setOptOut(false); setRiskLevel('LOW');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">Transaction Sandbox &amp; Live Webhook Ingest</h2>
          <p className="text-xs sm:text-sm text-slate-400">Dry-run a What-If scenario or ingest a real failed-payment webhook event into the live database.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => applyPreset('safe')} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 cursor-pointer">Safe Allow</button>
          <button type="button" onClick={() => applyPreset('conflict')} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 cursor-pointer">Multi-Agent Conflict</button>
          <button type="button" onClick={() => applyPreset('high_value')} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 border border-amber-500/20 text-amber-400 cursor-pointer">High Value Review</button>
          <button type="button" onClick={() => applyPreset('opt_out')} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 border border-red-500/20 text-red-400 cursor-pointer">Opt-Out Block</button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex bg-slate-900/80 p-1 rounded-xl border border-slate-800 gap-1">
        <button
          type="button"
          onClick={() => setIngestMode('dryrun')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
            ingestMode === 'dryrun' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Dry-Run What-If
        </button>
        <button
          type="button"
          onClick={() => setIngestMode('webhook')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
            ingestMode === 'webhook' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Webhook className="w-3.5 h-3.5" />
          Live Webhook Ingest (Saves to DB)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleEvaluate} className="lg:col-span-5 glass-panel rounded-xl p-5 sm:p-6 border border-slate-900 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-900 pb-3">
            <span className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              {ingestMode === 'webhook' ? <Webhook className="w-4 h-4 text-emerald-400" /> : <Sliders className="w-4 h-4 text-indigo-400" />}
              {ingestMode === 'webhook' ? 'Webhook Payload' : 'Transaction Parameters'}
            </span>
            <button
              type="button"
              onClick={() => setUseLlm(!useLlm)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                useLlm ? 'bg-violet-500/15 border-violet-500/40 text-violet-300' : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              {useLlm ? <Sparkles className="w-3.5 h-3.5" /> : <Cpu className="w-3.5 h-3.5" />}
              {useLlm ? 'Gemini AI' : 'Mock Mode'}
            </button>
          </div>

          {ingestMode === 'webhook' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2 border-b border-slate-900">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400 font-medium">Customer Name</span>
                <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400 font-medium">Customer Email</span>
                <input type="email" required value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400 font-medium">Payment Method</span>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm">
                  <option value="UPI Autopay">UPI Autopay</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="NetBanking">NetBanking</option>
                  <option value="Invoice NEFT">Invoice NEFT</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400 font-medium">Gateway Failure Code</span>
                <input type="text" required value={failureReason} onChange={(e) => setFailureReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Amount (INR)</span>
              <input type="number" min={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Retry Count</span>
              <input type="number" min={0} max={10} value={retryCount} onChange={(e) => setRetryCount(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Recovery Prob (0-1)</span>
              <input type="number" step="0.05" min={0} max={1} value={recoveryProb} onChange={(e) => setRecoveryProb(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Intervention Cost (INR)</span>
              <input type="number" min={0} value={interventionCost} onChange={(e) => setInterventionCost(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Prior Successful Payments</span>
              <input type="number" min={0} max={100} value={prevPayments} onChange={(e) => setPrevPayments(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Last Contact (hours ago)</span>
              <input type="number" min={0} value={lastContactHours} onChange={(e) => setLastContactHours(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm" />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Risk Level</span>
              <select value={riskLevel} onChange={(e) => setRiskLevel(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-sm">
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </label>
            <label className="flex items-center gap-2.5 pt-5 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={optOut} onChange={(e) => setOptOut(e.target.checked)}
                className="w-4 h-4 accent-indigo-500" />
              <span>Customer Opted Out</span>
            </label>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          >
            {loading ? <Activity className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>
              {loading
                ? 'Processing Pipeline...'
                : ingestMode === 'webhook'
                ? 'Send Webhook Event & Persist'
                : 'Evaluate Through AgentGuard'}
            </span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {!result ? (
            <div className="glass-panel rounded-xl p-8 border border-slate-900 text-center text-slate-400 text-sm h-full flex flex-col items-center justify-center gap-2">
              <ShieldCheck className="w-10 h-10 text-indigo-400/70" />
              <p>Pick a preset or enter values to dry-run or ingest a live payment failure webhook.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {result.mode === 'webhook' && (
                <div className="rounded-xl p-3.5 bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    Persisted to live database as <span className="font-mono text-white">{result.transaction_id}</span>
                  </span>
                  <span className="font-mono">Customer: {result.customer_id} • Status: {result.transaction_status}</span>
                </div>
              )}

              <div className="glass-panel rounded-xl p-5 border border-slate-900 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Final Policy Engine Verdict</span>
                  <div className="flex items-center gap-2">
                    <RiskBadge risk={result.policy.risk_level} />
                    <StatusBadge status={result.policy.decision} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="text-slate-400">Final Action:</span>
                  <span className="font-mono font-bold text-indigo-400">{result.policy.final_action}</span>
                  {result.policy.overrides_ai && (
                    <span className="text-[11px] bg-red-500/10 border border-red-500/30 text-red-400 px-2 py-0.5 rounded font-semibold">
                      OVERRIDES AI
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{result.policy.reason}</p>
                {result.policy.triggered_policies.length > 0 && (
                  <p className="text-xs font-mono text-amber-400">
                    Triggered Rules: {result.policy.triggered_policies.join(', ')}
                  </p>
                )}
              </div>

              <div className="glass-panel rounded-xl p-5 border border-slate-900 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                    1. Active Agent Proposals ({result.proposals.length})
                  </span>
                  {result.conflict_detected && (
                    <span className="text-[11px] bg-red-500/10 border border-red-500/20 text-red-400 px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      {result.conflict.join(', ')}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {result.proposals.map((p: any) => (
                    <div key={p.agent_id} className="bg-slate-950/80 border border-slate-900 rounded-lg p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <AgentBadge agentId={p.agent_id} />
                        <span className="font-mono text-[11px] text-indigo-400 font-semibold">{p.proposed_action}</span>
                      </div>
                      <p className="text-[11px] text-slate-400">{p.reasoning}</p>
                      <div className="flex justify-between text-[10px] font-mono text-slate-500 pt-1">
                        <span>Conf: {formatConfidence(p.confidence)}</span>
                        <span>Est: {formatCurrency(p.estimated_recovery)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                {result.resolution && (
                  <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-3 text-xs text-emerald-300">
                    <strong>Conflict Winner:</strong> {result.resolution.winning_agent_id} ({result.resolution.winning_action}) — {result.resolution.resolution_reason}
                  </div>
                )}
              </div>

              <div className="glass-panel rounded-xl p-5 border border-slate-900 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">2. AI Supervisor Advice</span>
                  <span className="text-[11px] font-mono text-violet-300">
                    {result.supervisor.used_llm ? 'Live Gemini 2.0' : 'Deterministic Mock'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-mono text-indigo-400 font-bold">{result.supervisor.recommended_action}</span>
                  <span className="text-slate-400">Confidence: {formatConfidence(result.supervisor.confidence)}</span>
                  <RiskBadge risk={result.supervisor.risk_level} />
                </div>
                <p className="text-xs text-slate-400">{result.supervisor.reason}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default Sandbox;
