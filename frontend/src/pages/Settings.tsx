import React, { useState, useEffect } from 'react';
import { User as UserIcon, Lock, Users, Server, CheckCircle2, Activity, Eye, EyeOff } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SystemStatus, User } from '../types';
import { extractApiError, formatDateTime } from '../utils/formatters';

export const Settings: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [jobTitle, setJobTitle] = useState(user?.job_title || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [team, setTeam] = useState<User[]>([]);
  const [sysStatus, setSysStatus] = useState<SystemStatus | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);

  useEffect(() => {
    Promise.all([api.getTeam(), api.getSystemStatus()])
      .then(([teamRes, sysRes]) => {
        setTeam(teamRes);
        setSysStatus(sysRes);
      })
      .catch(e => console.error(e))
      .finally(() => setLoadingMeta(false));
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      await api.updateProfile({ full_name: fullName, organization, job_title: jobTitle });
      await refreshUser();
      const updatedTeam = await api.getTeam();
      setTeam(updatedTeam);
      setProfileMsg('Profile and workspace details updated.');
    } catch (err: unknown) {
      setProfileErr(extractApiError(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    setSavingPw(true);
    try {
      await api.changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setPwMsg('Password changed successfully.');
    } catch (err: unknown) {
      setPwErr(extractApiError(err, 'Failed to change password.'));
    } finally {
      setSavingPw(false);
    }
  };

  const inputClass =
    'w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 text-base sm:text-sm focus:outline-none focus:border-indigo-500';

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100">Workspace &amp; Account Settings</h2>
        <p className="text-xs sm:text-sm text-slate-400">Manage operator profile, security credentials, workspace team, and system health telemetry.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="glass-panel rounded-xl p-4 sm:p-6 border border-slate-900 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-900 pb-3">
            <UserIcon className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-slate-200">Operator Profile &amp; Organization</h3>
          </div>

          {profileMsg && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{profileMsg}</span>
            </div>
          )}
          {profileErr && <p className="text-xs text-red-400">{profileErr}</p>}

          <div className="space-y-3">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Login ID</span>
              <input type="text" disabled value={user?.username || ''}
                className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-2 text-slate-500 text-base sm:text-sm cursor-not-allowed" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Full Name</span>
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="text-slate-400 font-medium">Organization</span>
                <input type="text" required value={organization} onChange={(e) => setOrganization(e.target.value)} className={inputClass} />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-slate-400 font-medium">Job Title</span>
                <input type="text" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className={inputClass} />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>

        {/* Change Password Form */}
        <form onSubmit={handleChangePassword} className="glass-panel rounded-xl p-4 sm:p-6 border border-slate-900 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-900 pb-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-slate-200">Security &amp; Password</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords(!showPasswords)}
              className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPasswords ? 'Hide' : 'Show'}</span>
            </button>
          </div>

          {pwMsg && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{pwMsg}</span>
            </div>
          )}
          {pwErr && <p className="text-xs text-red-400">{pwErr}</p>}

          <div className="space-y-3">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400 font-medium">Current Password</span>
              <input type={showPasswords ? 'text' : 'password'} required value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400 font-medium">New Password (min 6 chars)</span>
              <input type={showPasswords ? 'text' : 'password'} required minLength={6} value={newPw} onChange={(e) => setNewPw(e.target.value)} className={inputClass} />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* System Telemetry */}
      <div className="glass-panel rounded-xl p-4 sm:p-6 border border-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900 pb-3">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-200">System Health &amp; Integrations</h3>
          </div>
          {sysStatus && (
            <span className="text-[11px] font-mono text-slate-400">
              {sysStatus.database_engine} • v{sysStatus.version}
            </span>
          )}
        </div>

        {loadingMeta || !sysStatus ? (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Activity className="w-4 h-4 animate-spin text-indigo-400" />
            Loading system telemetry...
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-slate-950/70 border border-slate-900 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">AI Supervisor</span>
              <span className={`text-xs font-bold ${sysStatus.gemini_configured ? 'text-emerald-400' : 'text-amber-400'}`}>
                {sysStatus.gemini_configured ? 'Gemini Live Ready' : 'Mock Fallback'}
              </span>
            </div>
            <div className="bg-slate-950/70 border border-slate-900 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">Active Agents</span>
              <span className="text-sm font-mono font-bold text-slate-200">
                {sysStatus.counts.active_agents} / {sysStatus.counts.total_agents}
              </span>
            </div>
            <div className="bg-slate-950/70 border border-slate-900 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">Active Policies</span>
              <span className="text-sm font-mono font-bold text-slate-200">
                {sysStatus.counts.active_policies} / {sysStatus.counts.total_policies}
              </span>
            </div>
            <div className="bg-slate-950/70 border border-slate-900 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">Transactions</span>
              <span className="text-sm font-mono font-bold text-slate-200">{sysStatus.counts.transactions}</span>
            </div>
            <div className="bg-slate-950/70 border border-slate-900 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">Pending Reviews</span>
              <span className="text-sm font-mono font-bold text-amber-400">{sysStatus.counts.reviews_pending}</span>
            </div>
            <div className="bg-slate-950/70 border border-slate-900 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">Team Operators</span>
              <span className="text-sm font-mono font-bold text-indigo-400">{sysStatus.counts.team_members}</span>
            </div>
          </div>
        )}
      </div>

      {/* Team Directory */}
      <div className="glass-panel rounded-xl overflow-hidden border border-slate-900">
        <div className="p-4 sm:p-5 border-b border-slate-900 flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-slate-200">Workspace Operators</h3>
        </div>

        {/* Mobile Cards View */}
        <div className="md:hidden divide-y divide-slate-800/60">
          {team.map((member) => (
            <div key={member.id} className="p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-200">{member.full_name}</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-bold">
                  {member.role}
                </span>
              </div>
              <p className="font-mono text-xs text-indigo-300 break-all">{member.username}</p>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-400 pt-1">
                <span>{member.organization} • {member.job_title || 'Operator'}</span>
                <span className="text-slate-500">{member.created_at ? formatDateTime(member.created_at) : 'Seeded'}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-900 bg-slate-900/10 text-xs text-slate-400 uppercase font-semibold">
                <th className="p-4">Name</th>
                <th className="p-4">Login ID</th>
                <th className="p-4">Organization</th>
                <th className="p-4">Title</th>
                <th className="p-4">Role</th>
                <th className="p-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-sm">
              {team.map((member) => (
                <tr key={member.id} className="hover:bg-slate-900/20">
                  <td className="p-4 font-semibold text-slate-200">{member.full_name}</td>
                  <td className="p-4 font-mono text-xs text-indigo-300">{member.username}</td>
                  <td className="p-4 text-xs text-slate-300">{member.organization}</td>
                  <td className="p-4 text-xs text-slate-400">{member.job_title || 'Operator'}</td>
                  <td className="p-4">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-bold">
                      {member.role}
                    </span>
                  </td>
                  <td className="p-4 text-xs text-slate-500 whitespace-nowrap">{member.created_at ? formatDateTime(member.created_at) : 'Seeded'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default Settings;
