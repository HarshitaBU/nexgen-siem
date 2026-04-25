import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { logsAPI } from '../lib/api';
import { useWebSocket } from '../lib/useWebSocket';
import { severityClass, timeAgo, truncate, eventTypeLabel, getLocationFromIP } from '../lib/utils';
import TopBar from '../components/TopBar';
import toast from 'react-hot-toast';
import { 
  Activity, Search, Filter, Pause, Play, ChevronLeft, ChevronRight, X, 
  MapPin, User, Shield, Terminal, Database, Globe, ArrowRightLeft
} from 'lucide-react';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';

const SEVERITY_OPTIONS = ['', 'critical', 'high', 'medium', 'low'];
const EVENT_TYPES = ['', 'authentication', 'network', 'file_access', 'process', 'dns', 'web', 'database', 'system'];
const STATUS_OPTIONS = ['', 'success', 'failed', 'blocked', 'open'];

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316'];

export default function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [paused, setPaused] = useState(false);
  const [filters, setFilters] = useState({ severity: '', event_type: '', status: '', search: '' });
  const [lastUpdated, setLastUpdated] = useState(null);
  const { messages, connected } = useWebSocket(['logs']);
  
  // Location Caching
  const [locations, setLocations] = useState({});
  const locationCache = useRef(new Map());

  const wsLogs = messages.filter(m => m.type === 'log' || m.log_id);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 50 };
      if (filters.severity) params.severity = filters.severity;
      if (filters.event_type) params.event_type = filters.event_type;
      if (filters.status) params.status = filters.status;
      if (filters.search) params.search = filters.search;
      const res = await logsAPI.list(params);
      setLogs(res.data.data || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.pages || 1);
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to load logs');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  // Geolocation Enrichment
  const enrichLocations = useCallback(async (logList) => {
    const uniqueIPs = [...new Set(logList.map(l => l.source_ip).filter(ip => ip && !locationCache.current.has(ip)))];
    
    // Fetch missing locations
    for (const ip of uniqueIPs) {
      // Set temporary state to show "Fetching..."
      locationCache.current.set(ip, "Fetching...");
      getLocationFromIP(ip).then(loc => {
        locationCache.current.set(ip, loc);
        setLocations(prev => ({ ...prev, [ip]: loc }));
      });
    }
  }, []);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  useEffect(() => {
    if (logs.length > 0) enrichLocations(logs);
  }, [logs, enrichLocations]);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(fetchLogs, 10000);
    return () => clearInterval(t);
  }, [fetchLogs, paused]);

  function setFilter(key, val) {
    setFilters(f => ({ ...f, [key]: val }));
    setPage(1);
  }

  const displayLogs = useMemo(() => {
    return !paused && wsLogs.length > 0
      ? [...wsLogs.slice(0, 10).map(m => ({ ...m.log, _live: true })), ...logs]
      : logs;
  }, [paused, wsLogs, logs]);

  // Enrich WebSocket logs too
  useEffect(() => {
    if (wsLogs.length > 0) enrichLocations(wsLogs.map(m => m.log).filter(Boolean));
  }, [wsLogs, enrichLocations]);

  // Analytics Aggregation
  const chartData = useMemo(() => {
    const typeCounts = {};
    const ipCounts = {};

    displayLogs.forEach(log => {
      const type = log.event_type || 'unknown';
      typeCounts[type] = (typeCounts[type] || 0) + 1;

      const ip = log.source_ip || 'unknown';
      ipCounts[ip] = (ipCounts[ip] || 0) + 1;
    });

    const pie = Object.entries(typeCounts).map(([name, value]) => ({ name, value }));
    const bar = Object.entries(ipCounts)
      .map(([name, count]) => ({ name: truncate(name, 12), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { pie, bar };
  }, [displayLogs]);

  const getStatusBadge = (log) => {
    let s = log.status;
    if (!s) {
      const sev = log.severity?.toLowerCase();
      if (sev === 'high' || sev === 'critical') s = 'BLOCKED';
      else if (sev === 'medium') s = 'OPEN';
      else s = 'ALLOWED';
    }
    
    const s_lower = s.toLowerCase();
    const color = s_lower === 'success' || s_lower === 'allowed' ? 'var(--accent-green)' : 
                 s_lower === 'failed' || s_lower === 'blocked' ? 'var(--accent-red)' : 'var(--accent-blue)';
    
    return (
      <span className="badge text-[9px] uppercase font-black px-1.5 py-0.5 rounded" 
            style={{ background: `${color}15`, color, border: `1px solid ${color}30` }}>
        {s}
      </span>
    );
  };

  const renderFallback = (val, placeholder) => {
    if (val) return val;
    return (
      <span className="text-slate-500 italic text-[10px]" title="Forensic data normalization applied">
        {placeholder}
      </span>
    );
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar title="Security Logs" subtitle={`${total.toLocaleString()} events`} onRefresh={fetchLogs} lastUpdated={lastUpdated} />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Analytics Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass rounded-xl p-4 h-64" style={{ border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
              <Shield size={14} /> EVENT TYPE DISTRIBUTION
            </h3>
            <ResponsiveContainer width="100%" height="80%">
              <PieChart>
                <Pie data={chartData.pie} innerRadius={40} outerRadius={70} paddingAngle={5} dataKey="value">
                  {chartData.pie.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '10px' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="glass rounded-xl p-4 h-64" style={{ border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
              <Terminal size={14} /> TOP SOURCE IPS
            </h3>
            <ResponsiveContainer width="100%" height="80%">
              <BarChart data={chartData.bar} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" fontSize={10} stroke="var(--text-muted)" />
                <YAxis fontSize={10} stroke="var(--text-muted)" />
                <Tooltip cursor={{ fill: 'var(--white-05)' }} contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '10px' }} />
                <Bar dataKey="count" fill="var(--accent-blue)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Controls */}
        <div className="glass rounded-xl p-4 flex flex-wrap gap-3 items-center" style={{ border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mr-2">
            {!paused && <div className="live-dot" />}
            <span className="text-xs font-semibold" style={{ color: paused ? 'var(--text-muted)' : 'var(--accent-green)' }}>
              {paused ? 'PAUSED' : 'LIVE'}
            </span>
          </div>

          <button className={`btn ${paused ? 'btn-primary' : 'btn-ghost'} text-xs`} style={{ padding: '6px 12px' }} onClick={() => setPaused(p => !p)}>
            {paused ? <Play size={13} /> : <Pause size={13} />}
            {paused ? 'Resume' : 'Pause'}
          </button>

          <div className="h-4 w-px bg-white/10 mx-1" />

          <select className="siem-select text-xs" value={filters.severity} onChange={e => setFilter('severity', e.target.value)}>
            {SEVERITY_OPTIONS.map(o => <option key={o} value={o}>{o || 'All Severities'}</option>)}
          </select>

          <div className="relative flex-1" style={{ minWidth: '180px', maxWidth: '300px' }}>
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input type="text" className="siem-input text-xs" style={{ paddingLeft: '30px' }} placeholder="Search source, user, msg..." value={filters.search} onChange={e => setFilter('search', e.target.value)} />
          </div>

          {Object.values(filters).some(Boolean) && (
            <button className="btn btn-ghost text-xs" onClick={() => { setFilters({ severity: '', event_type: '', status: '', search: '' }); setPage(1); }}>
              <X size={13} /> Clear
            </button>
          )}
        </div>

        {/* Table */}
        <div className="glass rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          <div className="overflow-x-auto">
            <table className="siem-table">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>Severity</th>
                  <th style={{ width: 80 }}>Type</th>
                  <th>Source IP</th>
                  <th>Dest IP</th>
                  <th>User</th>
                  <th>Status</th>
                  <th>Location</th>
                  <th>Time</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayLogs.map((log, i) => (
                  <tr key={log.id || i} style={{ cursor: 'pointer', background: log._live ? 'rgba(59,130,246,0.04)' : undefined }} onClick={() => setExpanded(expanded === i ? null : i)}>
                    <td>
                      <span className={`badge ${severityClass(log.severity)} text-[10px] px-1.5 py-0.5 rounded font-bold uppercase`}>
                        {log.severity || 'low'}
                      </span>
                    </td>
                    <td>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 font-medium">
                        {renderFallback(eventTypeLabel(log.event_type), "System Event")}
                      </span>
                    </td>
                    <td className="text-xs" title={`IP: ${log.source_ip || 'Public Node'}`}>
                      {log.source_system_name ? (
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-200">{log.source_system_name}</span>
                          <span className="text-[10px] font-mono text-blue-400/70">{log.source_ip}</span>
                        </div>
                      ) : (
                        <span className="font-mono text-blue-400">{renderFallback(log.source_ip, "Public Node")}</span>
                      )}
                    </td>
                    <td className="text-xs" title={`IP: ${log.destination_ip || 'Internet Gateway'}`}>
                      {log.destination_system_name ? (
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-300">{log.destination_system_name}</span>
                          <span className="text-[10px] font-mono text-slate-400/70">{log.destination_ip}</span>
                        </div>
                      ) : (
                        <span className="font-mono text-slate-400">{renderFallback(log.destination_ip, "Internet Gateway")}</span>
                      )}
                    </td>
                    <td className="text-xs text-slate-300">
                      <div className="flex items-center gap-1">
                        <User size={10} className="text-slate-500" />
                        {renderFallback(log.username || log.user, "General System")}
                      </div>
                    </td>
                    <td>{getStatusBadge(log)}</td>
                    <td className="text-xs text-slate-400">
                      <div className="flex items-center gap-1">
                        <MapPin size={10} className="text-slate-500" />
                        {log.source_ip ? (
                          locations[log.source_ip] === "Fetching..." ? (
                            <span className="text-[10px] text-blue-400 animate-pulse">Fetching...</span>
                          ) : locations[log.source_ip]?.startsWith("Internal Network") ? (
                            <div className="flex flex-col leading-tight">
                              <span className="text-[10px] text-indigo-400 font-bold tracking-tight">Internal Network</span>
                              <span className="text-[9px] text-slate-500 italic">
                                {locations[log.source_ip].match(/\((.*)\)/)?.[1] || "Unknown Segment"}
                              </span>
                            </div>
                          ) : (
                            renderFallback(locations[log.source_ip] || log.geolocation?.country || log.geo?.country, "Unknown Location")
                          )
                        ) : (
                          renderFallback(null, "Unknown Location")
                        )}
                      </div>
                    </td>
                    <td className="text-[10px] text-slate-500 whitespace-nowrap">
                      {log.timestamp ? timeAgo(log.timestamp) : renderFallback(null, "Time Not Available")}
                    </td>
                    <td className="text-xs text-slate-400 font-mono">
                      {truncate(log.action || log.event_type || "System Process", 15)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pb-4">
            <span className="text-xs text-slate-500">Page {page} of {totalPages} · {total.toLocaleString()} events</span>
            <div className="flex gap-2">
              <button className="btn btn-ghost p-2" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={14} /></button>
              <button className="btn btn-ghost p-2" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
