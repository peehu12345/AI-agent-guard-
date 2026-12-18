import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Activity, ChevronDown, KeyRound, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/auth/AuthShell';
import { extractApiError } from '../utils/formatters';

interface LoginLocationState {
  accountCreated?: boolean;
  prefillUsername?: string;
  successMessage?: string;
}

export const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = location.state as LoginLocationState | null;

  const [username, setUsername] = useState(() => routeState?.prefillUsername || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(() =>
    routeState?.successMessage ||
    (routeState?.accountCreated ? 'Account created successfully! Please sign in to continue.' : null)
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (routeState) {
      // Clear router state from browser history so a manual refresh doesn't replay the banner
      window.history.replaceState({}, '');
    }
  }, [routeState]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setError(extractApiError(err, 'Invalid email / login ID or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await login('admin@agentguard.ai', 'agentguard123');
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setError(extractApiError(err, 'Demo login failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full bg-slate-950/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-base sm:text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition-colors';

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your AgentGuard operator workspace."
    >
      {successNotice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-3 text-xs text-emerald-300 font-medium flex items-start justify-between gap-2 animate-fadeIn"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{successNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
            aria-label="Dismiss notification"
            className="text-emerald-400/70 hover:text-emerald-200 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300 font-medium flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-indigo-400" />
            <span>Work Email or Login ID</span>
          </label>
          <input
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="name@company.com"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              <span>Password</span>
            </label>
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-300 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 disabled:opacity-50 text-white py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-all cursor-pointer shadow-lg shadow-indigo-500/20"
        >
          {submitting ? (
            <>
              <Activity className="w-4 h-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-xs text-slate-400">
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="text-indigo-400 hover:text-indigo-300 font-semibold">
          Create an account
        </Link>
      </p>

      {/* Subtle collapsible evaluator access */}
      <div className="pt-3 border-t border-slate-800/80">
        <button
          type="button"
          onClick={() => setShowDemo(!showDemo)}
          className="w-full flex items-center justify-between text-xs text-slate-400 hover:text-slate-200 py-1 cursor-pointer"
        >
          <span className="flex items-center gap-1.5 text-left">
            <KeyRound className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Evaluating the platform? Use Demo Access</span>
          </span>
          <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${showDemo ? 'rotate-180' : ''}`} />
        </button>

        {showDemo && (
          <div className="mt-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5 animate-fadeIn">
            <div className="text-[11px] text-slate-400 font-mono flex flex-wrap justify-between gap-1.5">
              <span>ID: admin@agentguard.ai</span>
              <span>Pass: agentguard123</span>
            </div>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={submitting}
              className="w-full py-2 px-3 min-h-[38px] rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-semibold transition-all cursor-pointer"
            >
              Sign in with Demo Operator Account
            </button>
          </div>
        )}
      </div>
    </AuthShell>
  );
};

export default Login;
