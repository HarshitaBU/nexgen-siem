import { useState, useEffect, useCallback } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { useWebSocket } from '../lib/useWebSocket';
import { logsAPI, alertsAPI, healthAPI } from '../lib/api';
import { formatNumber, truncate, CHART_COLORS } from '../lib/utils';
import TopBar from '../components/TopBar';
import LiveLogFeed from '../components/LiveLogFeed';
import RiskMeter from '../components/RiskMeter';
import {
  ShieldAlert, Activity, AlertTriangle, Eye, TrendingUp, Zap, Shield, Server, Bell, Globe, PlayCircle, Network
} from 'lucide-react';

// Enhanced Tooltip Styling
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-xl p-2 shadow-2xl" style={{ border: '1px solid var(--border-bright)', minWidth: '120px' }}>
      <p className="text-[9px] font-bold mb-1 uppercase tracking-wider text-slate-400">{label}</p>
      <div className="space-y-1">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <span className="text-[9px] font-medium text-slate-300">{p.name}</span>
            <span className="text-[9px] font-bold" style={{ color: p.color || p.fill }}>
              {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Improved StatCard - Summary Cards
function StatCard({ icon: Icon, label, value, color, trend }) {
  return (
    <div className="glass rounded-xl px-4 py-3 flex flex-col justify-center shadow-lg hover:scale-[1.02] transition-all duration-300 h-[80px] border border-white/5 bg-white/[0.02]">
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-white/5 border border-white/10">
            <Icon size={14} style={{ color }} />
          </div>
          <div className="text-xl font-black text-white tracking-tight leading-none">
            {formatNumber(value ?? 0)}
          </div>
        </div>
        {trend !== undefined && (
          <div className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${trend >= 0 ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </div>
        )}
      </div>
      <div className="text-[8px] font-bold uppercase tracking-[0.2em] text-slate-500 mt-2 opacity-60">
        {label}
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
  const { messages } = useWebSocket(['logs', 'alerts']);

  const fetchData = useCallback(async () => {
    try {
      const [ls, as, sys] = await Promise.all([
        logsAPI.stats(),
        alertsAPI.stats(),
        healthAPI.check()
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

  useEffect(() => {
    const t = setInterval(fetchData, 30000);
    return () => clearInterval(t);
  }, [fetchData]);

  const hourlyData = (logStats?.hourly_data || []).map((h) => ({
    time: `${String(h._id?.hour ?? 0).padStart(2, '0')}:00`,
    Events: h.count,
    'Risk Score': +(h.avg_risk ?? 0).toFixed(1),
  }));

  const severityData = (logStats?.severity_distribution || []).map((s) => ({
    name: s.severity || 'unknown',
    value: s.count,
  }));

  const alertSummary = [
    { name: 'Open', value: alertStats?.open || 0, color: '#f59e0b' },
    { name: 'Critical', value: alertStats?.critical_open || 0, color: '#ef4444' },
    { name: 'Acknowledged', value: alertStats?.acknowledged || 0, color: '#3b82f6' },
    { name: 'Resolved', value: alertStats?.resolved || 0, color: '#10b981' },
  ];

  const avgRisk = logStats?.hourly_data?.length
    ? logStats.hourly_data.reduce((a, h) => a + (h.avg_risk || 0), 0) / logStats.hourly_data.length
    : 0;

  const recentAlerts = messages.filter((m) => m.type === 'alert').slice(0, 5);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0a0e1a]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Syncing...</p>
        </div>
      </div>
    );
  }

  const riskLevel = avgRisk > 70 ? 'CRITICAL' : avgRisk > 40 ? 'MEDIUM' : 'LOW';
  const riskColor = avgRisk > 70 ? '#ef4444' : avgRisk > 40 ? '#f59e0b' : '#10b981';

  return (
    <div className="flex flex-col flex-1 min-h-screen overflow-x-hidden bg-[#0a0e1a] scrollbar-hide">
      <TopBar
        title="Security Operations Center"
        subtitle="Live Monitoring Dashboard"
        onRefresh={fetchData}
        lastUpdated={lastUpdated}
      />

      <div className="flex-1 overflow-y-auto p-5 space-y-5">

        {/* TOP ROW: 4 Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Globe} label="Total Events" value={logStats?.total_logs} color="#3b82f6" trend={+5} />
          <StatCard icon={ShieldAlert} label="Critical Logs" value={logStats?.critical_logs} color="#ef4444" trend={+12} />
          <StatCard icon={Bell} label="Open Alerts" value={alertStats?.open} color="#f59e0b" trend={-2} />
          <StatCard icon={Eye} label="Anomalies" value={logStats?.anomalies} color="#8b5cf6" trend={+8} />
        </div>

        {/* MIDDLE ROW: Chart (8/12) + Risk Card (4/12) - COMPACT HEIGHT */}
        <div className="grid grid-cols-12 gap-5 mt-4">

          {/* LEFT: CHART (8/12) */}
          <div className="col-span-12 lg:col-span-8">
            <div className="glass rounded-xl p-4 h-[240px] overflow-hidden flex flex-col border border-white/5 bg-white/[0.02]">
              <h2 className="text-xs font-semibold mb-3 text-white uppercase tracking-wider flex items-center gap-2">
                <Activity size={12} className="text-blue-400" /> Traffic & Risk
              </h2>
              <div className="flex-1 min-h-0 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlyData} margin={{ top: 0, right: 0, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gEv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                    <XAxis dataKey="time" tick={{ fill: '#475569', fontSize: 9 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: '#475569', fontSize: 9 }} tickLine={false} axisLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="Events" stroke="#3b82f6" strokeWidth={1.5} fill="url(#gEv)" />
                    <Area type="monotone" dataKey="Risk Score" stroke="#ef4444" strokeWidth={1.5} fill="transparent" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* RIGHT: SECURITY POSTURE (4/12) */}
          <div className="col-span-12 lg:col-span-4">
            <div className="glass rounded-xl p-4 h-[240px] flex flex-col justify-center items-center border border-white/5 bg-white/[0.02]">
              <h2 className="text-xs font-semibold mb-3 text-white uppercase tracking-wider w-full text-center">
                Security Posture
              </h2>
              <div className="relative flex items-center justify-center flex-1">
                <RiskMeter score={avgRisk} size="md" />
              </div>
            </div>
          </div>

        </div>

        {/* LOWER SECTION GRID (3 Equal Cards) - COMPACT HEIGHT */}
        <div className="grid grid-cols-12 gap-5 mt-4">

          {/* Severity Distribution */}
          <div className="col-span-12 lg:col-span-4">
            <div className="glass rounded-xl p-4 h-[220px] overflow-hidden flex flex-col border border-white/5 bg-white/[0.02]">
              <h2 className="text-xs font-semibold mb-3 text-white uppercase tracking-wider">Severity</h2>
              <div className="flex-1 min-h-0 relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={severityData} cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={4} dataKey="value" stroke="none">
                      {severityData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-3 mt-3">
                {severityData.slice(0, 3).map((d, i) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="text-[9px] font-bold text-slate-600 uppercase truncate">{d.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top Log Sources */}
          <div className="col-span-12 lg:col-span-4">
            <div className="glass rounded-xl p-4 h-[220px] overflow-hidden flex flex-col border border-white/5 bg-white/[0.02]">
              <h2 className="text-xs font-semibold mb-3 text-white uppercase tracking-wider">Sources</h2>
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(logStats?.top_sources || []).slice(0, 4)} layout="vertical" margin={{ left: -25, right: 10 }}>
                    <XAxis type="number" hide />
                    <YAxis dataKey="source" type="category" tick={{ fill: '#475569', fontSize: 9 }} tickLine={false} axisLine={false} width={80} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Incident Lifecycle */}
          <div className="col-span-12 lg:col-span-4">
            <div className="glass rounded-xl p-4 h-[220px] overflow-hidden flex flex-col border border-white/5 bg-white/[0.02]">
              <h2 className="text-xs font-semibold mb-3 text-white uppercase tracking-wider">Status</h2>
              <div className="space-y-3 flex-1 overflow-y-auto scrollbar-hide">
                {alertSummary.map((a) => (
                  <div key={a.name}>
                    <div className="flex justify-between text-[9px] font-bold mb-1 uppercase tracking-widest text-slate-600">
                      <span>{a.name}</span>
                      <span style={{ color: a.color }}>{a.value}</span>
                    </div>
                    <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width: `${Math.min((a.value / Math.max(alertStats?.total || 1, 1)) * 100, 100)}%`,
                        background: a.color
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* FEED ROW - COMPACT */}
        <div className="grid grid-cols-12 gap-5 mt-4 pb-4">

          <div className="col-span-12 lg:col-span-8">
            <div className="glass rounded-xl p-4 h-[200px] overflow-hidden flex flex-col border border-white/5 bg-white/[0.02]">
              <h2 className="text-xs font-semibold mb-3 text-white uppercase tracking-wider flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Signal
              </h2>
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
                <LiveLogFeed messages={messages} />
              </div>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-4">
            <div className="glass rounded-xl p-4 h-[200px] overflow-hidden flex flex-col border border-white/5 bg-white/[0.02]">
              <h2 className="text-xs font-semibold mb-3 text-white uppercase tracking-wider flex items-center gap-2">
                <Zap size={12} className="text-orange-500" /> Alerts
              </h2>
              <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
                {recentAlerts.length === 0 ? (
                  <div className="h-full flex items-center justify-center opacity-10 text-[10px] uppercase font-bold tracking-widest text-white">
                    Clear
                  </div>
                ) : (
                  recentAlerts.map((m, i) => {
                    const a = m.alert || m;
                    return (
                      <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-white/[0.01] border border-white/5">
                        <ShieldAlert size={12} className="text-red-500 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-[9px] font-bold text-white truncate uppercase">{truncate(a.message || a.type, 25)}</p>
                        </div>
                        <span className="text-[10px] font-black text-red-500">{Math.round(a.risk_score || 0)}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
