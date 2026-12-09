import React, { useState, useEffect } from 'react';
import { Play, Activity, Sparkles, Cpu, Menu, RotateCcw, LogOut, User as UserIcon } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface TopBarProps {
  onRefreshData?: () => void;
  onMenuClick?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onRefreshData, onMenuClick }) => {
  const { user, logout } = useAuth();
  const [isRunning, setIsRunning] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [useLlm, setUseLlm] = useState(false);
  const [statusText, setStatusText] = useState('Idle');
  const [progress, setProgress] = useState(0);

  const checkStatus = async () => {
    try {
      const data = await api.getSimulationStatus();
      if (data.status === 'RUNNING') {
        setIsRunning(true);
        setStatusText(`Running (${data.processed_events}/${data.total_events})`);
        const pct = data.total_events > 0 ? (data.processed_events / data.total_events) * 100 : 0;
        setProgress(pct);
      } else {
        setIsRunning(false);
        setStatusText(data.status === 'COMPLETED' ? 'Completed' : 'Idle');
        setProgress(100);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    checkStatus();
    let timer: any = null;
    if (isRunning) {
      timer = setInterval(checkStatus, 1500);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRunning]);

  const handleStartSimulation = async () => {
    if (isRunning) return;
    try {
      setIsRunning(true);
      setStatusText('Starting...');
      setProgress(0);
      await api.runSimulation(useLlm);
      if (onRefreshData) onRefreshData();
    } catch (e) {
      console.error(e);
      setIsRunning(false);
      setStatusText('Error');
    }
  };

  const handleResetDemo = async () => {
    if (isRunning || resetting) return;
    try {
      setResetting(true);
      await api.resetDemoData();
      window.location.reload();
    } catch (e) {
      console.error(e);
    } finally {
      setResetting(false);
    }
  };

  return (
    <header className="min-h-16 border-b border-slate-900 bg-slate-950/80 backdrop-blur px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap justify-between items-center gap-3 sticky top-0 z-30">
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">System Live</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {isRunning && (
          <div className="hidden sm:flex flex-col items-end gap-1">
            <span className="text-xs text-slate-400 font-semibold">{statusText}</span>
            <div className="w-28 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setUseLlm(!useLlm)}
          disabled={isRunning}
          title="Toggle between fast deterministic mock supervisor and live Gemini AI supervisor"
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-semibold border transition-all duration-200 cursor-pointer disabled:opacity-50 ${
            useLlm
              ? 'bg-violet-500/15 border-violet-500/40 text-violet-300'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          {useLlm ? <Sparkles className="w-3.5 h-3.5 text-violet-400" /> : <Cpu className="w-3.5 h-3.5 text-slate-400" />}
          <span className="hidden sm:inline">{useLlm ? 'Gemini AI' : 'Mock Mode'}</span>
          <span className="sm:hidden">{useLlm ? 'Gemini' : 'Mock'}</span>
        </button>

        <button
          type="button"
          onClick={handleStartSimulation}
          disabled={isRunning}
          className="flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 disabled:from-slate-800 disabled:to-slate-800 text-slate-100 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 shadow-[0_0_15px_rgba(99,102,241,0.2)] disabled:shadow-none cursor-pointer"
        >
          {isRunning ? (
            <>
              <Activity className="w-4 h-4 animate-spin" />
              <span>Simulating...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span className="hidden sm:inline">Run Simulation</span>
              <span className="sm:hidden">Simulate</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleResetDemo}
          disabled={isRunning || resetting}
          title="Reset demo data back to initial seeded state"
          className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
          <span className="hidden md:inline">Reset</span>
        </button>

        {user && (
          <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-300 bg-slate-900/80 border border-slate-800 px-2.5 py-1.5 rounded-lg">
              <UserIcon className="w-3.5 h-3.5 text-indigo-400" />
              <span className="max-w-[140px] truncate font-medium">{user.full_name || user.username}</span>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold border border-slate-800 bg-slate-900 text-slate-400 hover:text-red-400 hover:border-red-500/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
export default TopBar;
