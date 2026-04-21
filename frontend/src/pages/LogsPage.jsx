import { useState, useEffect, useCallback, useRef } from 'react';
import { logsAPI } from '../lib/api';
import { useWebSocket } from '../lib/useWebSocket';
import { severityClass, formatTime, timeAgo, truncate, eventTypeLabel } from '../lib/utils';
import TopBar from '../components/TopBar';
import toast from 'react-hot-toast';
import { Activity, Search, Filter, Pause, Play, ChevronLeft, ChevronRight, X } from 'lucide-react';

const SEVERITY_OPTIONS = ['', 'critical', 'high', 'medium', 'low'];
const EVENT_TYPES = ['', 'authentication', 'network', 'file_access', 'process', 'dns', 'web', 'database', 'system'];

export default function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [paused, setPaused] = useState(false);
  const [filters, setFilters] = useState({ severity: '', event_type: '', search: '' });
  const [lastUpdated, setLastUpdated] = useState(null);
  const { messages, connected } = useWebSocket(['logs']);
  const wsLogs = messages.filter(m => m.type === 'log' || m.log_id);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 50 };
      if (filters.severity) params.severity = filters.severity;
      if (filters.event_type) params.event_type = filters.event_type;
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

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  // Auto-refresh every 10s if not paused
  useEffect(() => {
    if (paused) return;
    const t = setInterval(fetchLogs, 10000);
    return () => clearInterval(t);
  }, [fetchLogs, paused]);

  function setFilter(key, val) {
    setFilters(f => ({ ...f, [key]: val }));
    setPage(1);
  }

  // Show live WebSocket logs at top when not paused
  const displayLogs = !paused && wsLogs.length > 0
    ? [...wsLogs.slice(0, 10).map(m => ({ ...m.log, _live: true })), ...logs]
    : logs;

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar
        title="Live Logs"
        subtitle={`${total.toLocaleString()} total events`}
        onRefresh={fetchLogs}
        lastUpdated={lastUpdated}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {/* Controls */}
        <div className="glass rounded-xl p-4 flex flex-wrap gap-3 items-center"
          style={{ border: '1px solid var(--border)' }}>

          {/* Live indicator */}
          <div className="flex items-center gap-2 mr-2">
            {!paused && <div className="live-dot" />}
            <span className="text-xs font-semibold" style={{ color: paused ? 'var(--text-muted)' : 'var(--accent-green)' }}>
              {paused ? 'PAUSED' : 'LIVE'}
            </span>
          </div>

          <button id="btn-pause-resume" className={`btn ${paused ? 'btn-primary' : 'btn-ghost'} text-xs`}
            style={{ padding: '6px 12px' }}
            onClick={() => setPaused(p => !p)}>
            {paused ? <Play size={13} /> : <Pause size={13} />}
            {paused ? 'Resume' : 'Pause'}
          </button>

          <Filter size={14} style={{ color: 'var(--text-muted)' }} />

          <select id="filter-log-severity" className="siem-select text-xs"
            value={filters.severity} onChange={e => setFilter('severity', e.target.value)}>
            {SEVERITY_OPTIONS.map(o => (
              <option key={o} value={o}>{o || 'All Severities'}</option>
            ))}
          </select>

          <select id="filter-event-type" className="siem-select text-xs"
            value={filters.event_type} onChange={e => setFilter('event_type', e.target.value)}>
            {EVENT_TYPES.map(o => (
              <option key={o} value={o}>{o || 'All Types'}</option>
            ))}
          </select>

          <div className="relative flex-1" style={{ minWidth: '180px', maxWidth: '300px' }}>
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }} />
            <input id="filter-log-search" type="text" className="siem-input text-xs"
              style={{ paddingLeft: '30px' }}
              placeholder="Search logs…"
              value={filters.search}
              onChange={e => setFilter('search', e.target.value)} />
          </div>

          {Object.values(filters).some(Boolean) && (
            <button className="btn btn-ghost text-xs"
              onClick={() => { setFilters({ severity: '', event_type: '', search: '' }); setPage(1); }}>
              <X size={13} /> Clear
            </button>
          )}

          <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
            {connected ? '🟢 WS Connected' : '🔴 WS Offline'}
          </span>
        </div>

        {/* Log table */}
        <div className="glass rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          {loading && logs.length === 0 ? (
            <div className="flex items-center justify-center h-48">
              <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="siem-table">
                <thead>
                  <tr>
                    <th style={{ width: 80 }}>Severity</th>
                    <th style={{ width: 80 }}>Type</th>
                    <th>Message</th>
                    <th style={{ width: 130 }}>Source IP</th>
                    <th style={{ width: 80 }}>User</th>
                    <th style={{ width: 80 }}>Source</th>
                    <th style={{ width: 90 }}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {displayLogs.map((log, i) => (
                    <>
                      <tr key={log.id || log.log_id || i}
                        style={{ cursor: 'pointer', background: log._live ? 'rgba(59,130,246,0.04)' : undefined }}
                        onClick={() => setExpanded(expanded === i ? null : i)}>
                        <td>
                          <span className={`badge ${severityClass(log.severity)} text-xs px-2 py-0.5 rounded-md uppercase font-bold`}
                            style={{ fontSize: '10px' }}>
                            {log.severity || 'low'}
                          </span>
                          {log._live && (
                            <span className="ml-1 text-xs" style={{ color: 'var(--accent-green)' }}>●</span>
                          )}
                        </td>
                        <td>
                          <span className="text-xs px-2 py-0.5 rounded"
                            style={{ background: 'rgba(99,102,241,0.12)', color: '#a78bfa', fontSize: '10px' }}>
                            {eventTypeLabel(log.event_type)}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {truncate(log.message, 70)}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono text-xs" style={{ color: 'var(--accent-cyan)' }}>
                            {log.source_ip || '—'}
                          </span>
                        </td>
                        <td>
                          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {log.user || '—'}
                          </span>
                        </td>
                        <td>
                          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {log.source || '—'}
                          </span>
                        </td>
                        <td>
                          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {timeAgo(log.timestamp)}
                          </span>
                        </td>
                      </tr>
                      {/* Expanded raw JSON row */}
                      {expanded === i && (
                        <tr key={`exp-${i}`}>
                          <td colSpan={7} style={{ background: 'rgba(17,24,39,0.95)', padding: '12px 16px' }}>
                            <div className="rounded-lg p-3 font-mono text-xs overflow-x-auto"
                              style={{ background: 'var(--bg-primary)', color: 'var(--accent-cyan)', border: '1px solid var(--border)' }}>
                              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                                {JSON.stringify(log, null, 2)}
                              </pre>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Page {page} of {totalPages} · {total.toLocaleString()} events
            </span>
            <div className="flex gap-2">
              <button className="btn btn-ghost" style={{ padding: '6px 10px' }}
                disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft size={14} />
              </button>
              {/* page numbers */}
              {[...Array(Math.min(5, totalPages))].map((_, idx) => {
                const p = Math.max(1, Math.min(page - 2, totalPages - 4)) + idx;
                return (
                  <button key={p} className={`btn ${p === page ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ padding: '6px 10px', minWidth: '34px' }}
                    onClick={() => setPage(p)}>
                    {p}
                  </button>
                );
              })}
              <button className="btn btn-ghost" style={{ padding: '6px 10px' }}
                disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
