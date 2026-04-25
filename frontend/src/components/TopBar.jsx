import { useState, useEffect } from 'react';
import { RefreshCw, Bell, Search } from 'lucide-react';
import { formatTime } from '../lib/utils';

export default function TopBar({ title, subtitle, onRefresh, lastUpdated }) {
  const [currentTime, setCurrentTime] = useState(new Date());
  
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="flex items-center justify-between px-6 py-4 flex-shrink-0"
      style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
      <div>
        <h1 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h1>
        {subtitle && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{subtitle}</p>}
      </div>
      <div className="flex items-center gap-6">
        <div className="flex flex-col items-end">
          <span className="text-[11px] font-black text-slate-400 font-mono tracking-tighter">SYSTEM TIME</span>
          <span className="text-xs font-bold text-cyan-400 font-mono">
            {currentTime.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })} | {currentTime.toLocaleTimeString('en-US', { hour12: false })}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {onRefresh && (
            <button id="btn-refresh" onClick={onRefresh}
              className="btn btn-ghost"
              style={{ padding: '7px 12px' }}>
              <RefreshCw size={14} />
              <span className="hidden md:inline">Refresh</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
