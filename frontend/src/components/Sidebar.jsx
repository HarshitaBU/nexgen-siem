import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import {
  LayoutDashboard, Bell, FileText, Bot, GitBranch,
  Shield, ChevronRight, LogOut, Activity, Settings,
  User, Zap, Brain, PlayCircle
} from 'lucide-react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', id: 'nav-dashboard' },
  { to: '/alerts', icon: Bell, label: 'Alerts', id: 'nav-alerts' },
  { to: '/logs', icon: Activity, label: 'Live Logs', id: 'nav-logs' },
  { to: '/graph', icon: GitBranch, label: 'Attack Graph', id: 'nav-graph' },
  { to: '/reports', icon: FileText, label: 'Reports', id: 'nav-reports' },
  { to: '/predictive', icon: Brain, label: 'Predictive Engine', id: 'nav-predictive' },
  { to: '/simulation', icon: PlayCircle, label: 'Simulation', id: 'nav-simulation' },
  { to: '/copilot', icon: Bot, label: 'AI Copilot', id: 'nav-copilot' },
];

export default function Sidebar({ wsConnected }) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <aside className="flex flex-col h-full shadow-2xl transition-all duration-300" style={{
      width: '260px',
      minWidth: '260px',
      background: '#0f172a',
      borderRight: '1px solid rgba(255,255,255,0.05)',
    }}>
      {/* Logo Section */}
      <div className="flex flex-col gap-1 px-6 py-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-500/20"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}>
            <Shield size={20} color="white" />
          </div>
          <div className="flex flex-col">
             <span className="font-black text-lg tracking-tight leading-none text-white uppercase">Aegis</span>
             <span className="font-bold text-[10px] tracking-[0.3em] text-blue-400 uppercase">Defense Core</span>
          </div>
        </div>
        <div className="mt-4 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05] flex items-center justify-between">
           <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-green-500 shadow-[0_0_8px_#10b981]' : 'bg-red-500 animate-pulse'}`} />
              <span className="text-[10px] font-black uppercase tracking-widest opacity-60 text-white">
                {wsConnected ? 'Signal Live' : 'Offline'}
              </span>
           </div>
           {wsConnected && <Zap size={10} className="text-blue-400" />}
        </div>
      </div>

      {/* Navigation Section */}
      <nav className="flex-1 px-4 py-4 flex flex-col gap-2 overflow-y-auto custom-scrollbar">
        <p className="text-[10px] font-black text-slate-500 px-4 mb-2 tracking-[0.2em] uppercase">Operations</p>
        
        {navItems.map(({ to, icon: Icon, label, id }) => (
          <NavLink
            key={to}
            to={to}
            id={id}
            className={({ isActive }) => `
              group flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all duration-200
              ${isActive 
                ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20 shadow-lg shadow-blue-500/5' 
                : 'text-slate-400 hover:text-white hover:bg-white/[0.03] border border-transparent'}
            `}
          >
            <Icon size={18} className="transition-transform duration-200 group-hover:scale-110" />
            <span className="flex-1">{label}</span>
            <ChevronRight size={14} className={`opacity-0 transition-all duration-200 group-hover:opacity-40 group-hover:translate-x-1`} />
          </NavLink>
        ))}

        {isAdmin && (
          <>
            <p className="text-[10px] font-black text-slate-500 px-4 mt-6 mb-2 tracking-[0.2em] uppercase">Intelligence</p>
            <NavLink 
              to="/settings" 
              id="nav-settings" 
              className={({ isActive }) => `
                group flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all duration-200
                ${isActive 
                  ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20 shadow-lg shadow-blue-500/5' 
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.03] border border-transparent'}
              `}
            >
              <Settings size={18} className="transition-transform duration-200 group-hover:scale-110" />
              <span className="flex-1">Settings</span>
              <ChevronRight size={14} className="opacity-0 transition-all duration-200 group-hover:opacity-40 group-hover:translate-x-1" />
            </NavLink>
          </>
        )}
      </nav>

      {/* User Session Section */}
      <div className="p-6 bg-black/20" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <div className="flex items-center gap-3 mb-5 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.05]">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-inner"
            style={{ background: 'linear-gradient(135deg, #1e293b, #0f172a)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <User size={18} className="text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-black text-white truncate uppercase tracking-tight">
              {user?.email?.split('@')[0] || 'Operator'}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
               <div className="w-1 h-1 rounded-full bg-blue-500" />
               <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">
                {user?.role || 'analyst'}
               </p>
            </div>
          </div>
        </div>
        
        <button id="btn-logout" onClick={handleLogout}
          className="group flex items-center justify-center gap-2 w-full py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-200 text-slate-500 hover:text-red-400 hover:bg-red-500/5 border border-transparent hover:border-red-500/10">
          <LogOut size={14} className="transition-transform group-hover:-translate-x-1" />
          Terminate Session
        </button>
      </div>
    </aside>
  );
}
