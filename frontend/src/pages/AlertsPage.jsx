import { useState, useEffect, useCallback } from 'react';
import { alertsAPI } from '../lib/api';
import { severityClass, formatTime, riskColor, truncate, timeAgo, statusClass, formatAlertRow } from '../lib/utils';
import TopBar from '../components/TopBar';
import AlertModal from '../components/AlertModal';
import RiskMeter from '../components/RiskMeter';
import toast from 'react-hot-toast';
import {
  ShieldAlert, Filter, Search, Bell, CheckCircle,
  XCircle, Clock, AlertTriangle, RefreshCw, ChevronLeft, ChevronRight
} from 'lucide-react';

const SEVERITY_OPTIONS = ['', 'critical', 'high', 'medium', 'low'];
const STATUS_OPTIONS = ['', 'open', 'resolved', 'blocked'];

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ severity: '', status: '', source_ip: '' });
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 25 };
      if (filters.severity) params.severity = filters.severity;
      if (filters.status) params.status = filters.status;
      if (filters.source_ip) params.source_ip = filters.source_ip;

      const [ar, sr] = await Promise.all([
        alertsAPI.list(params),
        alertsAPI.stats(),
      ]);
      setAlerts(ar.data.data || []);
      setTotalPages(ar.data.pages || 1);
      setTotal(ar.data.total || 0);
      setStats(sr.data);
      setLastUpdated(new Date());
    } catch (e) {
      toast.error('Failed to load alerts');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => { fetchAlerts(); }, [fetchAlerts]);

  async function handleResolve(id) {
    try {
      await alertsAPI.updateStatus(id, 'resolved');
      toast.success('Alert resolved');
      fetchAlerts();
      setSelected(null);
    } catch { toast.error('Failed to resolve'); }
  }

  function setFilter(key, val) {
    setFilters(f => ({ ...f, [key]: val }));
    setPage(1);
  }

  const statCards = [
    { label: 'Total Alerts', value: stats?.total ?? 0, icon: Bell, color: '#3b82f6' },
    { label: 'Open Threats', value: stats?.open ?? 0, icon: AlertTriangle, color: '#ef4444' },
    { label: 'Critical', value: stats?.critical_open ?? 0, icon: ShieldAlert, color: '#dc2626' },
    { label: 'Blocked IPs', value: stats?.blocked_ips_count ?? 0, icon: XCircle, color: '#6366f1' },
  ];

  const renderFallback = (val, placeholder) => {
    if (val) return val;
    return (
      <span className="text-slate-500 italic text-[10px]" title="Data not available from source logs">
        {placeholder}
      </span>
    );
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar title="Alerts" subtitle={`${total} alerts matching filters`}
        onRefresh={fetchAlerts} lastUpdated={lastUpdated} />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="glass rounded-xl p-4 flex items-center gap-4"
              style={{ border: '1px solid var(--border)' }}>
              <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: `${color}18` }}>
                <Icon size={20} style={{ color }} />
              </div>
              <div>
                <div className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{value}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="glass rounded-xl p-4 flex flex-wrap gap-3 items-center"
          style={{ border: '1px solid var(--border)' }}>
          <Filter size={15} style={{ color: 'var(--text-muted)' }} />
          <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>FILTERS:</span>

          <select id="filter-severity" className="siem-select text-xs"
            value={filters.severity} onChange={e => setFilter('severity', e.target.value)}>
            {SEVERITY_OPTIONS.map(o => (
              <option key={o} value={o}>{o || 'All Severities'}</option>
            ))}
          </select>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }} />
            <input id="filter-ip" type="text" className="siem-input text-xs"
              style={{ paddingLeft: '30px', width: '160px' }}
              placeholder="Filter by IP…"
              value={filters.source_ip}
              onChange={e => setFilter('source_ip', e.target.value)} />
          </div>

          <button className="btn btn-ghost text-xs ml-auto"
            onClick={() => { setFilters({ severity: '', status: '', source_ip: '' }); setPage(1); }}>
            Clear
          </button>
        </div>

        {/* Table */}
        <div className="glass rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
            </div>
          ) : alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-2">
              <CheckCircle size={32} style={{ color: 'var(--accent-green)' }} />
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No alerts match your filters</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="siem-table">
                <thead>
                  <tr>
                    <th>Severity</th>
                    <th>Type</th>
                    <th>Message</th>
                    <th>Source IP</th>
                    <th>Risk</th>
                    <th>Status</th>
                    <th>Time</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.map((alert) => {
                    const row = formatAlertRow(alert);
                    return (
                      <tr key={alert.id} style={{ cursor: 'pointer' }}
                        className={`${(alert.severity === 'high' || alert.severity === 'critical') && alert.status !== 'resolved' ? 'bg-red-500/[0.03] shadow-[inset_0_0_15px_rgba(239,68,68,0.05)]' : ''} transition-all hover:bg-white/[0.02]`}
                        onClick={() => setSelected(alert)}>
                        <td>
                          <div className="flex flex-col">
                            <span className={`badge ${severityClass(alert.severity)} text-xs px-2 py-0.5 rounded-md uppercase font-bold`}
                              style={{ fontSize: '10px' }}>
                              {alert.severity}
                            </span>
                            {alert.auto_blocked && (
                              <span className="text-[7px] font-black text-red-500 mt-1 uppercase tracking-tighter">Auto Blocked</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="text-xs font-mono" style={{ color: 'var(--text-primary)' }}>
                            {renderFallback(alert.type && alert.type !== 'Unclassified Activity' ? alert.type : null, row.type)}
                          </span>
                        </td>
                        <td>
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {truncate(alert.message && alert.message !== 'No message available' ? alert.message : row.message, 55)}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono text-xs" style={{ color: 'var(--accent-cyan)' }}>
                            {renderFallback(alert.source_ip, row.source_ip)}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="risk-bar" style={{ width: '50px' }}>
                              <div className="risk-fill" style={{
                                width: `${row.risk}%`,
                                background: riskColor(row.risk),
                              }} />
                            </div>
                            <span className="text-xs font-bold" style={{ color: riskColor(row.risk) }}>
                              {Math.round(row.risk)}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`text-[10px] uppercase font-black tracking-widest ${statusClass(alert.status)}`}>
                            {alert.status === 'blocked' ? '🔴 BLOCKED' : (alert.status || row.status)}
                          </span>
                        </td>
                        <td>
                          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {alert.timestamp ? timeAgo(alert.timestamp) : row.time}
                          </span>
                        </td>
                        <td onClick={e => e.stopPropagation()}>
                          <div className="flex gap-1">
                            {alert.status === 'open' && (
                              <button className="btn btn-success text-[8px] uppercase font-black" style={{ padding: '4px 8px' }}
                                onClick={() => handleResolve(alert.id)}>
                                Resolve
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} · {total} total
            </span>
            <div className="flex gap-2">
              <button className="btn btn-ghost" style={{ padding: '6px 10px' }}
                disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft size={14} />
              </button>
              <button className="btn btn-ghost" style={{ padding: '6px 10px' }}
                disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Alert Detail Modal */}
      {selected && (
        <AlertModal
          alert={selected}
          onClose={() => setSelected(null)}
          onResolve={handleResolve}
        />
      )}
    </div>
  );
}
