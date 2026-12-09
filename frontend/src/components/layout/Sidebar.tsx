import React from 'react';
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

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 lg:hidden"
        />
      )}

      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 border-r border-slate-900 flex flex-col h-screen transition-transform duration-200 ease-out lg:static lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="p-5 border-b border-slate-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 rounded-lg border border-indigo-500/20 text-indigo-400">
              <Shield className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-slate-100 tracking-tight leading-none">AgentGuard</h1>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mt-1 block">Control Tower</span>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) => clsx(
                "flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-indigo-500/10 border-l-2 border-indigo-500 text-indigo-400"
                  : "text-slate-400 hover:bg-slate-900/60 hover:text-slate-200"
              )}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-900 text-center space-y-0.5">
          <p className="text-[11px] text-slate-400 font-semibold truncate">{user?.organization || 'AgentGuard HQ'}</p>
          <p className="text-[10px] text-slate-600 font-semibold tracking-wider uppercase">AgentGuard v1.2.0</p>
        </div>
      </aside>
    </>
  );
};
export default Sidebar;
