import React from 'react';
import { Shield, ShieldCheck, GitMerge, Cpu, FileCheck2, Lock } from 'lucide-react';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: GitMerge,
    title: 'Inter-Agent Conflict Resolution',
    desc: 'Detects duplicate retries, competing incentives, and message spam across 4 recovery agents.',
  },
  {
    icon: Cpu,
    title: 'Gemini AI Advisory Layer',
    desc: 'Context-aware risk scoring and action recommendations with deterministic fallback.',
  },
  {
    icon: ShieldCheck,
    title: 'Deterministic Policy Guardrails',
    desc: 'Hard & soft rules enforce opt-outs, retry caps, cost-benefit checks, and human escalation.',
  },
  {
    icon: FileCheck2,
    title: 'Immutable Compliance Audit Trail',
    desc: 'Every recommendation, override, webhook ingest, and human approval is logged end-to-end.',
  },
];

export const AuthShell: React.FC<AuthShellProps> = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 grid grid-cols-1 lg:grid-cols-12 relative overflow-x-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.18),transparent_50%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.08),transparent_45%)] pointer-events-none" />
      <div className="absolute inset-0 bg-grid-pattern opacity-35 pointer-events-none" />

      {/* Left Brand Showcase (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-10 xl:p-12 border-r border-slate-900/90 bg-slate-950/60 relative z-10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/15 rounded-xl border border-indigo-500/30 text-indigo-400 shadow-[0_0_20px_rgba(99,102,241,0.18)]">
            <Shield className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-slate-100 block leading-none">AgentGuard</span>
            <span className="text-[11px] font-semibold text-indigo-400 uppercase tracking-widest mt-1 block">
              AI Payment Control Tower
            </span>
          </div>
        </div>

        <div className="max-w-xl space-y-8 my-auto py-8">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
              LLM Recommends. Policy Engine Decides.
            </span>
            <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Govern Autonomous Revenue Agents Without Losing Control.
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Centralized supervision for subscription recovery, failed payments, abandoned checkouts, and high-value receivables.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="glass-panel rounded-xl p-4 border border-slate-800/80 hover:border-indigo-500/30 transition-colors space-y-1.5"
              >
                <div className="flex items-center gap-2 text-indigo-400">
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold text-slate-200">{item.title}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-900 pt-5">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            PBKDF2-SHA256 &amp; Signed Session Security
          </span>
          <span className="font-mono">v1.2.0 • Production</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center items-center px-3.5 py-6 sm:px-8 sm:py-10 relative z-10">
        {/* Compact Brand Header on Mobile & Tablet */}
        <div className="lg:hidden flex flex-col items-center text-center mb-5 sm:mb-6 gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-500/15 rounded-xl border border-indigo-500/30 text-indigo-400 shadow-[0_0_16px_rgba(99,102,241,0.2)]">
              <Shield className="w-6 h-6" />
            </div>
            <div className="text-left">
              <span className="text-lg sm:text-xl font-bold text-slate-100 block leading-none">AgentGuard</span>
              <span className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest mt-0.5 block">
                AI Control Tower
              </span>
            </div>
          </div>
          <div className="hidden sm:flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-400">
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900/80 border border-slate-800 text-indigo-300 font-medium">
              Conflict Guard
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900/80 border border-slate-800 text-emerald-300 font-medium">
              Policy Engine
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900/80 border border-slate-800 text-violet-300 font-medium">
              Gemini AI Supervisor
            </span>
          </div>
        </div>

        <div className="w-full max-w-md glass-panel rounded-2xl border border-slate-800/90 p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/60 to-transparent" />
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">{title}</h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{subtitle}</p>
          </div>
          {children}
        </div>

        <p className="lg:hidden mt-5 text-[11px] text-slate-500 flex items-center gap-1.5">
          <Lock className="w-3 h-3 text-emerald-400" />
          PBKDF2-SHA256 &amp; Signed Session Security
        </p>
      </div>
    </div>
  );
};
export default AuthShell;
