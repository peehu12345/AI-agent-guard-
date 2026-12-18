import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Building2, Briefcase, Eye, EyeOff, ArrowRight, Activity, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/auth/AuthShell';
import { extractApiError } from '../utils/formatters';

const REDIRECT_DELAY_MS = 1800;

export const SignUp: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [jobTitle, setJobTitle] = useState('Risk & Payment Operations');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [createdUsername, setCreatedUsername] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const goToLogin = (loginUsername: string, message: string) => {
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    const formattedMsg = /[.!?]$/.test(message) ? message : `${message}!`;
    navigate('/login', {
      replace: true,
      state: {
        accountCreated: true,
        prefillUsername: loginUsername,
        successMessage: `${formattedMsg} Please sign in with your new credentials.`,
      },
    });
  };

  const strengthScore =
    (password.length >= 6 ? 1 : 0) +
    (password.length >= 10 ? 1 : 0) +
    (/[A-Z]/.test(password) && /[0-9]/.test(password) ? 1 : 0);

  const passwordsMismatch = Boolean(confirmPassword) && password !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (successMsg) return;
    setError(null);

    const cleanUsername = username.trim();
    const cleanFullName = fullName.trim();
    const cleanOrganization = organization.trim() || 'AgentGuard Workspace';
    const cleanJobTitle = jobTitle.trim() || 'Payment Operations';

    if (cleanFullName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (cleanUsername.length < 3) {
      setError('Work email or login ID must be at least 3 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        username: cleanUsername,
        full_name: cleanFullName,
        password,
        organization: cleanOrganization,
        job_title: cleanJobTitle,
      });

      const confirmedUser = res?.user?.username || cleanUsername;
      const confirmedMsg = res?.message || 'Account created successfully!';
      setCreatedUsername(confirmedUser);
      setSuccessMsg(confirmedMsg);

      redirectTimerRef.current = window.setTimeout(() => {
        goToLogin(confirmedUser, confirmedMsg);
      }, REDIRECT_DELAY_MS);
    } catch (err: unknown) {
      setError(extractApiError(err, 'Could not create account. Please verify your inputs.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full bg-slate-950/90 border border-slate-800 rounded-lg px-3 py-2.5 text-base sm:text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition-colors';

  return (
    <AuthShell
      title="Create your account"
      subtitle="Set up your AgentGuard operator login to govern payment recovery agents."
    >
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300 font-medium flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg ? (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-5 space-y-4 text-center animate-fadeIn"
        >
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-emerald-300">{successMsg}</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your operator account <span className="font-mono text-white font-semibold">{createdUsername}</span> is ready. Redirecting you to the login page...
            </p>
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-400 to-indigo-400 animate-progressFill" />
          </div>
          <button
            type="button"
            onClick={() => goToLogin(createdUsername, successMsg)}
            className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[44px]"
          >
            <span>Go to Login Now</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-indigo-400" />
                <span>Full Name</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>Organization</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Acme FinTech"
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
              <span>Role / Title</span>
            </label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Payment Risk Analyst"
              className={inputClass}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-indigo-400" />
              <span>Work Email or Login ID</span>
            </label>
            <input
              type="text"
              required
              minLength={3}
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="priya@acmefintech.com"
              className={inputClass}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              <span>Password</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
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
            {password && (
              <div className="flex items-center gap-1.5 pt-1">
                {[1, 2, 3].map((level) => (
                  <div
                    key={level}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      strengthScore >= level
                        ? strengthScore === 3
                          ? 'bg-emerald-500'
                          : strengthScore === 2
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                        : 'bg-slate-800'
                    }`}
                  />
                ))}
                <span className="text-[10px] text-slate-400 ml-1 font-medium">
                  {strengthScore === 3 ? 'Strong' : strengthScore === 2 ? 'Good' : 'Weak'}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Confirm Password</label>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className={`${inputClass} ${passwordsMismatch ? 'border-red-500/60 focus:border-red-500' : ''}`}
            />
            {passwordsMismatch && (
              <p className="text-[11px] text-red-400">Passwords do not match.</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 disabled:opacity-50 text-white py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-all cursor-pointer shadow-lg shadow-indigo-500/20 mt-2"
          >
            {submitting ? (
              <>
                <Activity className="w-4 h-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}

      <p className="text-center text-xs text-slate-400">
        Already have an account?{' '}
        <Link to="/login" className="text-indigo-400 hover:text-indigo-300 font-semibold">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export default SignUp;
