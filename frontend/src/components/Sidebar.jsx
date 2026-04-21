import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import {
  LayoutDashboard, Bell, FileText, Bot, GitBranch,
  Shield, ChevronRight, LogOut, Activity, Settings,
  User, Zap
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', id: 'nav-dashboard' },
  { to: '/alerts', icon: Bell, label: 'Alerts', id: 'nav-alerts' },
  { to: '/logs', icon: Activity, label: 'Live Logs', id: 'nav-logs' },
  { to: '/graph', icon: GitBranch, label: 'Attack Graph', id: 'nav-graph' },
  { to: '/reports', icon: FileText, label: 'Reports', id: 'nav-reports' },
  { to: '/copilot', icon: Bot, label: 'AI Copilot', id: 'nav-copilot' },
];

export default function Sidebar({ wsConnected }) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <aside className="flex flex-col h-full" style={{
      width: '240px',
      minWidth: '240px',
      background: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border)',
    }}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}>
          <Shield size={18} color="white" />
        </div>
        <div>
          <div className="font-bold text-sm gradient-text">NexGen SIEM</div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>v1.0 · AI Security</div>
        </div>
      </div>

      {/* Live status */}
      <div className="mx-4 my-3 px-3 py-2 rounded-lg flex items-center gap-2"
        style={{ background: wsConnected ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
          border: `1px solid ${wsConnected ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)'}` }}>
        <div className="live-dot" style={{ background: wsConnected ? 'var(--accent-green)' : '#ef4444' }} />
        <span className="text-xs font-medium" style={{ color: wsConnected ? 'var(--accent-green)' : '#ef4444' }}>
          {wsConnected ? 'Live Stream Active' : 'Connecting…'}
        </span>
        {wsConnected && <Zap size={11} style={{ color: 'var(--accent-green)', marginLeft: 'auto' }} />}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-2 flex flex-col gap-1 overflow-y-auto">
        <div className="text-xs font-semibold px-3 mb-2 mt-1" style={{ color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
          NAVIGATION
        </div>
        {navItems.map(({ to, icon: Icon, label, id }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            id={id}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} />
            <span className="flex-1">{label}</span>
            <ChevronRight size={13} style={{ opacity: 0.3 }} />
          </NavLink>
        ))}

        {isAdmin && (
          <>
            <div className="text-xs font-semibold px-3 mt-4 mb-2" style={{ color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
              ADMIN
            </div>
            <NavLink to="/settings" id="nav-settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Settings size={17} />
              <span className="flex-1">Settings</span>
              <ChevronRight size={13} style={{ opacity: 0.3 }} />
            </NavLink>
          </>
        )}
      </nav>

      {/* User */}
      <div className="p-4" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}>
            <User size={15} color="white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {user?.email?.split('@')[0] || 'User'}
            </div>
            <div className="text-xs capitalize" style={{ color: 'var(--text-muted)' }}>
              {user?.role || 'analyst'}
            </div>
          </div>
        </div>
        <button id="btn-logout" onClick={handleLogout}
          className="btn btn-ghost w-full justify-center"
          style={{ fontSize: '12px', padding: '7px' }}>
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
