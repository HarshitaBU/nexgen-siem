import { useState, useEffect } from 'react';
import { healthAPI } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import TopBar from '../components/TopBar';
import toast from 'react-hot-toast';
import { Settings, Server, Activity, Play, Square, ShieldCheck, User, Key, Info } from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);
  const [simStatus, setSimStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  async function fetchStatus() {
    try {
      const [h, s] = await Promise.all([healthAPI.check(), healthAPI.simulatorStatus()]);
      setHealth(h.data);
      setSimStatus(s.data);
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to fetch system status');
    }
  }

  useEffect(() => { fetchStatus(); }, []);

  async function toggleSimulator() {
    setLoading(true);
    try {
      if (simStatus?.running) {
        await healthAPI.simulatorStop();
        toast.success('Simulator stopped');
      } else {
        await healthAPI.simulatorStart();
        toast.success('Simulator started');
      }
      await fetchStatus();
    } catch {
      toast.error('Failed to toggle simulator');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar title="Settings" subtitle="System configuration & status"
        onRefresh={fetchStatus} lastUpdated={lastUpdated} />

      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {/* System health */}
        <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-4">
            <Server size={16} style={{ color: 'var(--accent-blue)' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>System Health</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'API Status', value: health ? '✅ Online' : '❌ Offline', color: health ? '#10b981' : '#ef4444' },
              { label: 'Version', value: health?.version || '—', color: 'var(--text-primary)' },
              { label: 'WS Connections', value: health?.ws_connections ?? '—', color: '#3b82f6' },
              { label: 'Simulator', value: health?.simulator_running ? '🟢 Running' : '🔴 Stopped',
                color: health?.simulator_running ? '#10b981' : '#ef4444' },
            ].map(({ label, value, color }) => (
              <div key={label} className="p-3 rounded-lg" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</div>
                <div className="text-sm font-semibold" style={{ color }}>{String(value)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Simulator control */}
        <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-4">
            <Activity size={16} style={{ color: 'var(--accent-purple)' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Log Simulator</h3>
          </div>
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
            The log simulator generates realistic security events — authentication attempts, network traffic,
            file operations, and attack scenarios — to populate the SIEM with live data.
          </p>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="live-dot" style={{ background: simStatus?.running ? 'var(--accent-green)' : '#ef4444' }} />
              <span className="text-sm font-semibold"
                style={{ color: simStatus?.running ? 'var(--accent-green)' : '#ef4444' }}>
                {simStatus?.running ? 'Running' : 'Stopped'}
              </span>
            </div>
            <button id="btn-toggle-simulator"
              className={`btn ${simStatus?.running ? 'btn-danger' : 'btn-success'}`}
              onClick={toggleSimulator}
              disabled={loading}>
              {loading ? (
                <div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : simStatus?.running ? (
                <><Square size={14} /> Stop Simulator</>
              ) : (
                <><Play size={14} /> Start Simulator</>
              )}
            </button>
          </div>
        </div>

        {/* User info */}
        <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-4">
            <User size={16} style={{ color: 'var(--accent-cyan)' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Current Session</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { label: 'Email', value: user?.email || '—' },
              { label: 'Role', value: user?.role || '—' },
              { label: 'Session', value: 'Active' },
            ].map(({ label, value }) => (
              <div key={label} className="p-3 rounded-lg" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</div>
                <div className="text-sm font-semibold capitalize" style={{ color: 'var(--text-primary)' }}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Default credentials */}
        <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-4">
            <Key size={16} style={{ color: 'var(--accent-orange)' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Default Accounts</h3>
          </div>
          <div className="space-y-3">
            {[
              { role: 'Admin', email: 'admin@siem.local', password: 'Admin@123', color: '#ef4444' },
              { role: 'Analyst', email: 'analyst@siem.local', password: 'Analyst@123', color: '#3b82f6' },
            ].map(({ role, email, password, color }) => (
              <div key={role} className="flex items-center gap-4 p-3 rounded-lg"
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={{ background: `${color}20`, color }}>
                  {role[0]}
                </div>
                <div>
                  <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{role}</div>
                  <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    {email} · {password}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Stack info */}
        <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-4">
            <Info size={16} style={{ color: 'var(--accent-blue)' }} />
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Technology Stack</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              { label: 'Backend', value: 'FastAPI + Python', icon: '⚡' },
              { label: 'Database', value: 'MongoDB (Motor)', icon: '🍃' },
              { label: 'Cache', value: 'Redis', icon: '🔴' },
              { label: 'Realtime', value: 'WebSockets', icon: '🔌' },
              { label: 'Frontend', value: 'React + Vite', icon: '⚛️' },
              { label: 'AI/ML', value: 'scikit-learn + rules', icon: '🤖' },
            ].map(({ label, value, icon }) => (
              <div key={label} className="flex items-center gap-3 p-3 rounded-lg"
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <span className="text-lg">{icon}</span>
                <div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</div>
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{value}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
