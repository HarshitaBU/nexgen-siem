import { useState, useEffect, useCallback } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { logsAPI, alertsAPI, healthAPI } from '../lib/api';
import { useWebSocket } from '../lib/useWebSocket';
import { formatNumber, severityClass, timeAgo, truncate, CHART_COLORS } from '../lib/utils';
import TopBar from '../components/TopBar';
import LiveLogFeed from '../components/LiveLogFeed';
import RiskMeter from '../components/RiskMeter';
import {
  ShieldAlert, Activity, AlertTriangle, Eye, Wifi, Server,
  TrendingUp, Zap, Bug, Network
} from 'lucide-react';

// Custom tooltip
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-lg p-3" style={{ border: '1px solid var(--border-bright)', fontSize: '12px' }}>
      <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || p.fill }}>
          {p.name}: <strong>{typeof p.value === 'number' ? p.value.toFixed(1) : p.value}</strong>
        </p>
      ))}
    </div>
  );
};

function StatCard({ icon: Icon, label, value, delta, color, glow }) {
  return (
    <div className={`glass rounded-xl p-5 flex flex-col gap-2 ${glow || ''}`}
      style={{ border: '1px solid var(--border)', transition: 'all 0.2s' }}>
      <div className="flex items-center justify-between">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{ background: `${color}18` }}>
          <Icon size={18} style={{ color }} />
        </div>
        {delta !== undefined && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: delta >= 0 ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
              color: delta >= 0 ? '#f87171' : '#34d399' }}>
            {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}
          </span>
        )}
      </div>
      <div>
        <div className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
          {formatNumber(value ?? 0)}
        </div>
        <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{label}</div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [logStats, setLogStats] = useState(null);
  const [alertStats, setAlertStats] = useState(null);
  const [sysStatus, setSysStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const { messages, connected } = useWebSocket(['logs', 'alerts']);

  const fetchData = useCallback(async () => {
    try {
      const [ls, as, sys] = await Promise.all([
        logsAPI.stats(),
        alertsAPI.stats(),
        healthAPI.check(),
      ]);
      setLogStats(ls.data);
      setAlertStats(as.data);
      setSysStatus(sys.data);
      setLastUpdated(new Date());
    } catch (e) {
      console.error('Dashboard fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Auto-refresh every 30s
  useEffect(() => {
    const t = setInterval(fetchData, 30000);
    return () => clearInterval(t);
  }, [fetchData]);

  // Build hourly chart data
  const hourlyData = (logStats?.hourly_data || []).map((h) => ({
    time: `${String(h._id?.hour ?? 0).padStart(2, '0')}:00`,
    events: h.count,
    risk: +(h.avg_risk ?? 0).toFixed(1),
  }));

  // Severity pie data
  const severityData = (logStats?.severity_distribution || []).map((s) => ({
    name: s.severity || 'unknown',
    value: s.count,
  }));

  // Alert type breakdown
  const alertSummary = [
    { name: 'Open', value: alertStats?.open || 0, color: '#ef4444' },
    { name: 'Critical', value: alertStats?.critical_open || 0, color: '#dc2626' },
    { name: 'Acked', value: alertStats?.acknowledged || 0, color: '#f59e0b' },
    { name: 'Resolved', value: alertStats?.resolved || 0, color: '#10b981' },
  ];

  const avgRisk = logStats?.hourly_data?.length
    ? logStats.hourly_data.reduce((a, h) => a + (h.avg_risk || 0), 0) / logStats.hourly_data.length
    : 0;

  const recentAlerts = messages.filter((m) => m.type === 'alert').slice(0, 5);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-3" />
          <p style={{ color: 'var(--text-muted)' }}>Loading dashboard…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar
        title="Security Dashboard"
        subtitle="Real-time threat monitoring & analytics"
        onRefresh={fetchData}
        lastUpdated={lastUpdated}
      />

      <div className="flex-1 overflow-y-auto p-6 grid grid-cols-12 gap-4">
        {/* KPI Cards */}
        <div className="col-span-12 grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={Activity} label="Total Events" value={logStats?.total_logs} color="#3b82f6" />
          <StatCard icon={ShieldAlert} label="Critical Events" value={logStats?.critical_logs} color="#ef4444" glow="card-glow-red" />
          <StatCard icon={AlertTriangle} label="Open Alerts" value={alertStats?.open} color="#f59e0b" />
          <StatCard icon={Eye} label="Anomalies" value={logStats?.anomalies} color="#8b5cf6" />
        </div>

        {/* Main row: chart + risk + alerts */}
        <div className="col-span-12 grid grid-cols-12 gap-4">
          {/* Events over time */}
          <div className="col-span-12 lg:col-span-8 glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Events Over Time</h3>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Last 24 hours — events &amp; avg risk</p>
              </div>
              <TrendingUp size={18} style={{ color: 'var(--accent-blue)' }} />
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={hourlyData}>
                <defs>
                  <linearGradient id="gEvents" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gRisk" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="time" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="events" stroke="#3b82f6" fill="url(#gEvents)" strokeWidth={2} name="Events" />
                <Area type="monotone" dataKey="risk" stroke="#ef4444" fill="url(#gRisk)" strokeWidth={2} name="Avg Risk" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Risk Meter + System Status */}
          <div className="glass rounded-xl p-5 flex flex-col gap-4" style={{ border: '1px solid var(--border)' }}>
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>System Risk Score</h3>
            <div className="flex items-center justify-center flex-1">
              <RiskMeter score={avgRisk} size="lg" />
            </div>
            <div className="space-y-2">
              {[
                { label: 'Simulator', value: sysStatus?.simulator_running ? 'Active' : 'Stopped',
                  color: sysStatus?.simulator_running ? '#10b981' : '#ef4444' },
                { label: 'WS Clients', value: sysStatus?.ws_connections ?? 0, color: '#3b82f6' },
                { label: 'High Alerts', value: alertStats?.high_open ?? 0, color: '#f59e0b' },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                  <span className="font-semibold" style={{ color }}>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Second row: severity pie + top sources + alert bar */}
        <div className="col-span-12 grid grid-cols-12 gap-4">
          {/* Severity pie */}
          <div
            className="col-span-12 lg:col-span-4 glass rounded-xl p-5"
            style={{ border: '1px solid var(--border)' }}
          >
            <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Severity Distribution</h3>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={severityData} cx="50%" cy="50%" innerRadius={40} outerRadius={68}
                  paddingAngle={3} dataKey="value">
                  {severityData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-2 mt-2">
              {severityData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-1 text-xs">
                  <div className="w-2 h-2 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                  <span style={{ color: 'var(--text-muted)' }}>{d.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top sources bar chart */}
          <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
            <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Top Log Sources</h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={(logStats?.top_sources || []).slice(0, 6)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis dataKey="source" type="category" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} width={70} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} name="Events" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Alert status */}
          <div className="col-span-12 lg:col-span-4 glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
            <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Alert Status</h3>
            <div className="space-y-3">
              {alertSummary.map((a) => (
                <div key={a.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: 'var(--text-secondary)' }}>{a.name}</span>
                    <span className="font-bold" style={{ color: a.color }}>{a.value}</span>
                  </div>
                  <div className="risk-bar">
                    <div className="risk-fill" style={{
                      width: `${Math.min((a.value / Math.max(alertStats?.total || 1, 1)) * 100, 100)}%`,
                      background: a.color,
                    }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Top threat IPs */}
            <div className="mt-4">
              <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>TOP THREAT IPs</p>
              {(alertStats?.top_threat_ips || []).slice(0, 3).map((ip) => (
                <div key={ip.ip} className="flex items-center justify-between text-xs mb-1">
                  <span className="font-mono" style={{ color: 'var(--accent-cyan)' }}>{ip.ip}</span>
                  <span style={{ color: '#ef4444' }}>{ip.count} alerts</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom row: live feed + recent WS alerts */}
        <div className="col-span-12 grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-8 glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2 mb-4">
              <div className="live-dot" />
              <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Live Log Stream</h3>
              <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>WebSocket</span>
            </div>
            <LiveLogFeed messages={messages} />
          </div>

          <div className="col-span-12 lg:col-span-4 glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Zap size={16} style={{ color: 'var(--accent-orange)' }} />
              <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Live Alerts</h3>
            </div>
            {recentAlerts.length === 0 ? (
              <div className="flex items-center justify-center h-40 text-sm" style={{ color: 'var(--text-muted)' }}>
                No live alerts yet…
              </div>
            ) : (
              <div className="space-y-2">
                {recentAlerts.map((m, i) => {
                  const a = m.alert || m;
                  return (
                    <div key={i} className="flex items-center gap-3 px-3 py-2 rounded-lg animate-fade-in-up"
                      style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                      <ShieldAlert size={14} style={{ color: '#ef4444', flexShrink: 0 }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs truncate" style={{ color: 'var(--text-primary)' }}>{truncate(a.message || a.type, 50)}</p>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{a.source_ip || '—'}</p>
                      </div>
                      <span className="text-xs font-bold" style={{ color: '#ef4444' }}>
                        {Math.round(a.risk_score || 0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
