import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
    let timer: number | null = null;
    if (isRunning) {
      timer = window.setInterval(checkStatus, 1500);
    }
    return () => {
      if (timer !== null) window.clearInterval(timer);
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
    <header className="border-b border-slate-900 bg-slate-950/85 backdrop-blur-md sticky top-0 z-30">
      <div className="min-h-16 px-3.5 sm:px-6 lg:px-8 py-2.5 flex justify-between items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 hidden sm:inline">
              System Live
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 sm:hidden">
              Live
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          {isRunning && (
            <div className="hidden md:flex flex-col items-end gap-1 mr-1">
              <span className="text-xs text-slate-400 font-semibold">{statusText}</span>
              <div className="w-28 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setUseLlm(!useLlm)}
            disabled={isRunning}
            title="Toggle between fast deterministic mock supervisor and live Gemini AI supervisor"
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] rounded-lg text-xs font-semibold border transition-all duration-200 cursor-pointer disabled:opacity-50 shrink-0 ${
              useLlm
                ? 'bg-violet-500/15 border-violet-500/40 text-violet-300'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {useLlm ? <Sparkles className="w-3.5 h-3.5 text-violet-400" /> : <Cpu className="w-3.5 h-3.5 text-slate-400" />}
            <span className="hidden sm:inline">{useLlm ? 'Gemini AI' : 'Mock Mode'}</span>
            <span className="sm:hidden">{useLlm ? 'AI' : 'Mock'}</span>
          </button>

          <button
            type="button"
            onClick={handleStartSimulation}
            disabled={isRunning}
            className="flex items-center gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 disabled:from-slate-800 disabled:to-slate-800 text-slate-100 px-2.5 sm:px-4 min-h-[36px] rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 shadow-[0_0_15px_rgba(99,102,241,0.2)] disabled:shadow-none cursor-pointer shrink-0"
          >
            {isRunning ? (
              <>
                <Activity className="w-4 h-4 animate-spin" />
                <span className="hidden xs:inline sm:inline">Simulating...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Run Simulation</span>
                <span className="sm:hidden">Run</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleResetDemo}
            disabled={isRunning || resetting}
            title="Reset demo data back to initial seeded state"
            aria-label="Reset demo data"
            className="flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg text-xs font-semibold border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-700 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">Reset</span>
          </button>

          {user && (
            <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-slate-800 shrink-0">
              <Link
                to="/settings"
                title={user.full_name || user.username}
                className="hidden md:flex items-center gap-1.5 text-xs text-slate-300 bg-slate-900/80 border border-slate-800 hover:border-indigo-500/40 px-2.5 min-h-[36px] rounded-lg transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5 text-indigo-400" />
                <span className="max-w-[130px] truncate font-medium">{user.full_name || user.username}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Sign Out"
                aria-label="Sign out"
                className="flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg text-xs font-semibold border border-slate-800 bg-slate-900 text-slate-400 hover:text-red-400 hover:border-red-500/30 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile simulation progress strip */}
      {isRunning && (
        <div className="md:hidden px-3.5 pb-2 flex items-center gap-3">
          <span className="text-[11px] text-slate-400 font-medium shrink-0">{statusText}</span>
          <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </header>
  );
};
export default TopBar;
