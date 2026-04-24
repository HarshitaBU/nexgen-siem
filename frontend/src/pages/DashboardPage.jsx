import { useState, useEffect, useCallback } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
  XAxis as RechartsXAxis, YAxis as RechartsYAxis
} from 'recharts';
import { useWebSocket } from '../lib/useWebSocket';
import { logsAPI, alertsAPI, healthAPI } from '../lib/api';
import { formatNumber, truncate, CHART_COLORS } from '../lib/utils';
import TopBar from '../components/TopBar';
import LiveLogFeed from '../components/LiveLogFeed';
import RiskMeter from '../components/RiskMeter';
import {
  ShieldAlert, Activity, AlertTriangle, Eye, TrendingUp, Zap, Shield, Server, Bell, Globe, PlayCircle, Network,
  Search, Info, Database, Layers
} from 'lucide-react';

// Enhanced Tooltip Styling
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#0f172a]/95 backdrop-blur-xl rounded-lg p-3 shadow-2xl border border-white/10 ring-1 ring-white/5 min-w-[140px]">
      <p className="text-[10px] font-black mb-2 uppercase tracking-widest text-slate-400 border-b border-white/5 pb-1">{label}</p>
      <div className="space-y-1.5">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.color || p.fill }} />
              <span className="text-[10px] font-semibold text-slate-300">{p.name}</span>
            </div>
            <span className="text-[10px] font-black text-white">
              {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Power BI Style StatCard
function StatCard({ icon: Icon, label, value, color, trend, glowColor }) {
  return (
    <div className={`group relative bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-5 border border-white/5 hover:border-white/20 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl overflow-hidden`}>
      {/* Background Accent Glow */}
      <div className="absolute top-0 right-0 -mr-8 -mt-8 w-24 h-24 blur-[60px] opacity-20 transition-opacity group-hover:opacity-40" style={{ backgroundColor: glowColor || color }} />
      
      <div className="flex items-start justify-between relative z-10">
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">{label}</p>
          <h3 className="text-3xl font-black text-white tracking-tighter">
            {formatNumber(value ?? 0)}
          </h3>
        </div>
        <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 group-hover:scale-110 transition-transform shadow-inner">
          <Icon size={20} style={{ color }} />
        </div>
      </div>
      
      {trend !== undefined && (
        <div className="mt-4 flex items-center gap-2 relative z-10">
          <span className={`text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 ${trend >= 0 ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
          <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest">vs last 24h</span>
        </div>
      )}
    </div>
  );
}

// Section Header
const SectionHeader = ({ title, icon: Icon, subtitle }) => (
  <div className="flex items-center justify-between mb-4 px-1">
    <div className="flex items-center gap-3">
      {Icon && <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20"><Icon size={16} /></div>}
      <div>
        <h2 className="text-xs font-black text-white uppercase tracking-[0.2em]">{title}</h2>
        {subtitle && <p className="text-[10px] text-slate-500 font-bold tracking-wide mt-0.5">{subtitle}</p>}
      </div>
    </div>
  </div>
);

export default function DashboardPage() {
  const [logStats, setLogStats] = useState(null);
  const [alertStats, setAlertStats] = useState(null);
  const [sysStatus, setSysStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [liveData, setLiveData] = useState([]);
  const [logs, setLogs] = useState([]);
  const { messages } = useWebSocket(['logs', 'alerts']);

  const fetchData = useCallback(async () => {
    try {
      const [ls, as, sys, lRes] = await Promise.all([
        logsAPI.stats(),
        alertsAPI.stats(),
        healthAPI.check(),
        logsAPI.list({ limit: 100 })
      ]);
      setLogStats(ls.data);
      setAlertStats(as.data);
      setSysStatus(sys.data);
      setLogs(lRes.data.data || []);
      setLastUpdated(new Date());
    } catch (e) {
      console.error('Dashboard fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveData(current => {
        const lastPoint = current[current.length - 1] || { Events: 100, 'Risk Score': 20 };
        const fluctuation = (Math.random() - 0.5) * 20;
        const riskFluctuation = (Math.random() - 0.5) * 8;
        const isSpike = Math.random() > 0.92;
        const spikeAmount = isSpike ? Math.random() * 100 : 0;
        const riskSpike = isSpike ? Math.random() * 25 : 0;

        const newPoint = {
          time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          Events: Math.max(20, Math.floor(lastPoint.Events + fluctuation + spikeAmount)),
          'Risk Score': Math.max(0, Math.min(100, +(lastPoint['Risk Score'] + riskFluctuation + riskSpike).toFixed(1))),
        };

        const next = [...current, newPoint];
        return next.length > 24 ? next.slice(1) : next;
      });
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (logStats?.hourly_data && liveData.length === 0) {
      const initial = logStats.hourly_data.slice(-20).map((h) => ({
        time: `${String(h._id?.hour ?? 0).padStart(2, '0')}:00`,
        Events: h.count,
        'Risk Score': +(h.avg_risk ?? 0).toFixed(1),
      }));
      setLiveData(initial);
    }
  }, [logStats]);

  useEffect(() => {
    const t = setInterval(fetchData, 30000);
    return () => clearInterval(t);
  }, [fetchData]);

  const severityData = (logStats?.severity_distribution || []).map((s) => ({
    name: s.severity || 'unknown',
    value: s.count,
  }));

  const alertSummary = [
    { name: 'Critical', value: alertStats?.critical_open || 0, color: '#ef4444' },
    { name: 'High', value: alertStats?.high_open || 0, color: '#f97316' },
    { name: 'Medium', value: alertStats?.medium_open || 0, color: '#f59e0b' },
    { name: 'Low', value: alertStats?.low_open || 0, color: '#3b82f6' },
  ];

  const avgRisk = logStats?.hourly_data?.length
    ? logStats.hourly_data.reduce((a, h) => a + (h.avg_risk || 0), 0) / logStats.hourly_data.length
    : 0;

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#020617]">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-blue-500/10 border-t-blue-500 rounded-full animate-spin mx-auto mb-6" />
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 animate-pulse">Initializing SOC</p>
        </div>
      </div>
    );
  }

  const anomalyCount = Array.isArray(logs) ? logs.filter(l => l.risk_score > 75).length : 0;

  return (
    <div className="flex flex-col flex-1 min-h-screen bg-[#020617] text-slate-200 overflow-hidden font-sans">
      <TopBar
        title="NexGen SOC Terminal"
        subtitle="Global Intelligence Command"
        onRefresh={fetchData}
        lastUpdated={lastUpdated}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide custom-scrollbar">
        
        {/* 1. TOP KPI ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Globe} label="Total Traffic" value={logStats?.total_logs} color="#3b82f6" trend={+4.2} />
          <StatCard icon={ShieldAlert} label="Critical Events" value={alertStats?.critical_open} color="#ef4444" trend={+12.8} glowColor="#ef4444" />
          <StatCard icon={Bell} label="Open Alerts" value={alertStats?.total} color="#f59e0b" trend={-2.1} />
          <StatCard icon={Zap} label="Anomalies Detected" value={anomalyCount} color="#a855f7" trend={+8.5} glowColor="#a855f7" />
        </div>

        {/* 2. PRIMARY ANALYTICS ROW */}
        <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
          <div className="lg:col-span-7 h-full">
            <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[360px] flex flex-col group hover:border-white/10 transition-colors">
              <SectionHeader title="Telemetry Analysis" subtitle="Real-time Event Flow & Risk Index" icon={Activity} />
              <div className="flex-1 w-full min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={liveData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorEv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                    <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }} tickLine={false} axisLine={false} minTickGap={40} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }} tickLine={false} axisLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="Events" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorEv)" />
                    <Area type="monotone" dataKey="Risk Score" stroke="#ef4444" strokeWidth={3} fillOpacity={1} fill="url(#colorRisk)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          <div className="lg:col-span-3 h-full">
            <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[360px] flex flex-col items-center justify-center group hover:border-white/10 transition-colors">
              <SectionHeader title="Security Posture" subtitle="Aggregate Threat Level" />
              <div className="flex-1 flex items-center justify-center scale-110">
                <RiskMeter score={avgRisk} size="lg" />
              </div>
              <div className="w-full grid grid-cols-2 gap-3 mt-4">
                <div className="p-3 rounded-xl bg-white/5 border border-white/5 text-center">
                  <p className="text-[8px] font-bold uppercase text-slate-500 mb-1">Health Index</p>
                  <p className="text-xs font-black text-emerald-400">92.4%</p>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/5 text-center">
                  <p className="text-[8px] font-bold uppercase text-slate-500 mb-1">Defense Readiness</p>
                  <p className="text-xs font-black text-blue-400">OPTIMAL</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. SECURITY DISTRIBUTION SECTION */}
        <div>
          <SectionHeader title="Defensive Distribution" subtitle="Structural Analysis of Alerts & Events" icon={Layers} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
            <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[300px] flex flex-col">
              <p className="text-[10px] font-black uppercase text-slate-500 mb-6 tracking-widest">Severity Breakdown</p>
              <div className="flex-1 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={severityData} cx="50%" cy="50%" innerRadius={60} outerRadius={85} paddingAngle={8} dataKey="value" stroke="none">
                      {severityData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} className="hover:opacity-80 transition-opacity outline-none" />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-y-2 mt-4">
                {severityData.slice(0, 4).map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="text-[9px] font-bold text-slate-400 uppercase truncate">{d.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[300px] flex flex-col">
              <p className="text-[10px] font-black uppercase text-slate-500 mb-6 tracking-widest">Attack Vectors (Top Sources)</p>
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(logStats?.top_sources || []).slice(0, 5)} layout="vertical" margin={{ left: -30, right: 10 }}>
                    <XAxis type="number" hide />
                    <YAxis dataKey="source" type="category" tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 800 }} width={100} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={12} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[300px] flex flex-col">
              <p className="text-[10px] font-black uppercase text-slate-500 mb-6 tracking-widest">Incident Lifecycle</p>
              <div className="space-y-4 flex-1 overflow-y-auto scrollbar-hide py-2">
                {alertSummary.map((a) => (
                  <div key={a.name}>
                    <div className="flex justify-between text-[9px] font-black mb-1.5 uppercase tracking-[0.1em] text-slate-500">
                      <span>{a.name} Priority</span>
                      <span style={{ color: a.color }}>{a.value} Active</span>
                    </div>
                    <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                      <div className="h-full rounded-full transition-all duration-1000 shadow-[0_0_10px_rgba(255,255,255,0.1)]" style={{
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

        {/* 4. EVENT ANALYTICS SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[320px] flex flex-col">
            <SectionHeader title="Event Density" subtitle="Hourly Log Distribution" icon={Database} />
            <div className="flex-1 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={logStats?.hourly_data?.slice(-12) || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                  <XAxis dataKey="_id.hour" tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[320px] flex flex-col">
            <SectionHeader title="Risk Progression" subtitle="Chronological Average Risk Index" icon={TrendingUp} />
            <div className="flex-1 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={logStats?.hourly_data?.slice(-12) || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                  <XAxis dataKey="_id.hour" tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="avg_risk" stroke="#ef4444" strokeWidth={3} fill="#ef4444" fillOpacity={0.08} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 5. INTELLIGENCE PANELS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 flex flex-col justify-between hover:border-blue-500/30 transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400 group-hover:scale-110 transition-transform">
                <Shield size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">MITRE Coverage</p>
                <p className="text-sm font-bold text-white">78.2% Optimized</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                <span>Techniques Detected</span>
                <span>42 / 184</span>
              </div>
              <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 w-[78%]" />
              </div>
            </div>
          </div>

          <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 flex flex-col justify-between hover:border-emerald-500/30 transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition-transform">
                <Server size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">System Health</p>
                <p className="text-sm font-bold text-white">Command Center Online</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex -space-x-2">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="w-5 h-5 rounded-full border border-[#020617] bg-emerald-500/20 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  </div>
                ))}
              </div>
              <span className="text-[10px] font-bold text-slate-500 uppercase ml-2">Node Latency: 42ms</span>
            </div>
          </div>

          <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 flex flex-col justify-between hover:border-purple-500/30 transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-400 group-hover:scale-110 transition-transform">
                <Network size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Risky Entities</p>
                <p className="text-sm font-bold text-white">{logStats?.top_sources?.[0]?.source || 'None'} identified</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black px-2 py-1 rounded bg-purple-500/20 text-purple-400 tracking-tighter uppercase">Investigation Req.</span>
              <span className="text-[10px] font-bold text-slate-600 uppercase">3 Nodes Flagged</span>
            </div>
          </div>
        </div>

        {/* 6. LIVE OPERATIONS SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6">
          <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[400px] flex flex-col shadow-inner">
            <SectionHeader title="Operational Signal" subtitle="Live Intelligence Stream" icon={PlayCircle} />
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar mt-2 pr-2">
              <LiveLogFeed messages={messages} />
            </div>
          </div>
          
          <div className="bg-[#0f172a]/40 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[400px] flex flex-col shadow-inner">
            <SectionHeader title="High-Risk Forensic Feed" subtitle="Immediate Intervention Required" icon={ShieldAlert} />
            <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar mt-2 pr-2">
              {(logs || []).filter(l => l.risk_score > 70).slice(0, 10).length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center opacity-20">
                    <Search size={40} className="mx-auto mb-4 text-white" />
                    <p className="text-[10px] uppercase font-black tracking-[0.4em] text-white">No Critical Anomalies</p>
                  </div>
                </div>
              ) : (
                (logs || []).filter(l => l.risk_score > 70).slice(0, 10).map((l, i) => (
                  <div key={i} className="flex items-center gap-4 p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all group">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)] animate-pulse" />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-black text-red-400 uppercase tracking-tight">
                          {l.source_ip || 'Internal'}
                        </span>
                        <span className="text-[9px] text-slate-500 font-mono font-bold">
                          {l.timestamp ? new Date(l.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '00:00:00'}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-white truncate uppercase tracking-wide">
                        {l.user || 'SYSTEM'}: <span className="text-slate-400">{l.event_type}</span>
                      </p>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-red-500/20 text-red-400 text-xs font-black ring-1 ring-red-500/30">
                      {Math.round(l.risk_score || 0)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
