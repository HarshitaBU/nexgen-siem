import { RefreshCw, Bell, Search } from 'lucide-react';
import { formatTime } from '../lib/utils';

export default function TopBar({ title, subtitle, onRefresh, lastUpdated }) {
  return (
    <header className="flex items-center justify-between px-6 py-4 flex-shrink-0"
      style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
      <div>
        <h1 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h1>
        {subtitle && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        {lastUpdated && (
          <span className="text-xs hidden md:block" style={{ color: 'var(--text-muted)' }}>
            Updated {formatTime(lastUpdated)}
          </span>
        )}
        {onRefresh && (
          <button id="btn-refresh" onClick={onRefresh}
            className="btn btn-ghost"
            style={{ padding: '7px 12px' }}>
            <RefreshCw size={14} />
            <span className="hidden md:inline">Refresh</span>
          </button>
        )}
      </div>
    </header>
  );
}
