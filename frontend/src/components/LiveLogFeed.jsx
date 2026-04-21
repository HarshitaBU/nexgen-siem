import { severityClass, formatTime, truncate, timeAgo } from '../lib/utils';

export default function LiveLogFeed({ messages }) {
  const logs = messages.filter((m) => m.type === 'log' || m.log_id);

  if (logs.length === 0) {
    return (
      <div className="flex items-center justify-center h-40" style={{ color: 'var(--text-muted)' }}>
        <div className="text-center">
          <div className="text-2xl mb-2">📡</div>
          <div className="text-sm">Waiting for live logs…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 max-h-80 overflow-y-auto pr-1">
      {logs.slice(0, 50).map((msg, i) => {
        const log = msg.log || msg;
        const sev = log.severity || 'low';
        return (
          <div key={i}
            className="flex items-start gap-3 px-3 py-2 rounded-lg animate-fade-in-up"
            style={{ background: i === 0 ? 'rgba(59,130,246,0.05)' : 'rgba(17,24,39,0.4)', border: '1px solid var(--border)' }}>
            <span className={`badge ${severityClass(sev)} text-xs px-2 py-0.5 rounded-md flex-shrink-0 uppercase font-bold`}
              style={{ fontSize: '10px', minWidth: '52px', textAlign: 'center' }}>
              {sev}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-mono text-xs truncate" style={{ color: 'var(--text-primary)' }}>
                {truncate(log.message || log.msg || '—', 80)}
              </p>
              <div className="flex items-center gap-3 mt-0.5">
                {log.source_ip && (
                  <span className="text-xs font-mono" style={{ color: 'var(--accent-cyan)' }}>{log.source_ip}</span>
                )}
                {log.source && (
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{log.source}</span>
                )}
              </div>
            </div>
            <span className="text-xs flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
              {timeAgo(log.timestamp || msg.ts)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
