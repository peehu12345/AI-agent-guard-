import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Shield,
  LayoutDashboard,
  Activity,
  AlertTriangle,
  Users,
  CreditCard,
  CheckCircle,
  FileText,
  ShieldCheck,
  Sliders,
  Settings,
  X
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { user } = useAuth();

  useEffect(() => {
    if (!isOpen || !onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const menuItems = [
    { label: 'Overview', path: '/', icon: LayoutDashboard },
    { label: 'Live Activity', path: '/activity', icon: Activity },
    { label: 'Sandbox & Webhooks', path: '/sandbox', icon: Sliders },
    { label: 'Agent Conflicts', path: '/conflicts', icon: AlertTriangle },
    { label: 'Human Review', path: '/reviews', icon: Users },
    { label: 'Transactions', path: '/transactions', icon: CreditCard },
    { label: 'Decisions', path: '/decisions', icon: CheckCircle },
    { label: 'Audit Trail', path: '/audit', icon: FileText },
    { label: 'Policies', path: '/policies', icon: ShieldCheck },
    { label: 'Settings & Team', path: '/settings', icon: Settings },
  ];

  const initials = (user?.full_name || user?.username || 'AG')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          aria-hidden="true"
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 lg:hidden"
        />
      )}

      <aside
        aria-label="Primary Navigation"
        className={clsx(
          "fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-slate-950/95 backdrop-blur-xl border-r border-slate-900 flex flex-col h-dvh transition-transform duration-200 ease-out lg:static lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="p-5 border-b border-slate-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-indigo-500/15 rounded-xl border border-indigo-500/30 text-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.18)] shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-lg text-slate-100 tracking-tight leading-none">AgentGuard</h1>
              <span className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest mt-1 block">Control Tower</span>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-3.5 py-4 space-y-1 overflow-y-auto overscroll-contain">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={onClose}
              className={({ isActive }) => clsx(
                "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.12)]"
                  : "border border-transparent text-slate-400 hover:bg-slate-900/70 hover:text-slate-200"
              )}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3.5 border-t border-slate-900 space-y-2.5">
          {user && (
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-200 truncate">{user.full_name || user.username}</p>
                <p className="text-[10px] text-slate-400 truncate">{user.organization || 'AgentGuard HQ'}</p>
              </div>
            </div>
          )}
          <p className="text-[10px] text-center text-slate-600 font-semibold tracking-wider uppercase">AgentGuard v1.2.0</p>
        </div>
      </aside>
    </>
  );
};
export default Sidebar;
