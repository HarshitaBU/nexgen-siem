import { X, AlertTriangle, Info } from 'lucide-react';
import { severityClass, formatTime, riskColor } from '../lib/utils';
import RiskMeter from './RiskMeter';

export default function AlertModal({ alert, onClose, onAck, onResolve }) {
  if (!alert) return null;

  const risk = alert.risk_score || 0;
  const explanation = alert.explanation || {};

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="glass rounded-2xl p-6 w-full max-w-xl mx-4 animate-fade-in-up"
        style={{ border: '1px solid var(--border-bright)', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <AlertTriangle size={20} style={{ color: riskColor(risk) }} />
            <div>
              <h2 className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>
                {alert.type || 'Security Alert'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatTime(alert.timestamp)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${severityClass(alert.severity)} text-xs px-2 py-1 rounded-md uppercase font-bold`}>
              {alert.severity}
            </span>
            <button onClick={onClose} className="btn btn-ghost" style={{ padding: '6px' }}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="col-span-2 space-y-3">
            {/* Message */}
            <div className="p-3 rounded-lg" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
              <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>ALERT MESSAGE</p>
              <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{alert.message}</p>
            </div>

            {/* Details */}
            <div className="grid grid-cols-2 gap-2">
              {[
                ['Source IP', alert.source_ip],
                ['User', alert.user],
                ['Source', alert.source],
                ['Status', alert.status],
              ].filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="p-2 rounded-lg" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{k}</p>
                  <p className="text-sm font-mono mt-0.5" style={{ color: 'var(--text-primary)' }}>{v}</p>
                </div>
              ))}
            </div>

            {/* Explanation */}
            {explanation.reason && (
              <div className="p-3 rounded-lg" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)' }}>
                <div className="flex items-center gap-2 mb-2">
                  <Info size={14} style={{ color: 'var(--accent-blue)' }} />
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent-blue)' }}>AI EXPLANATION</p>
                </div>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{explanation.reason}</p>
                {explanation.factors && (
                  <ul className="mt-2 space-y-1">
                    {explanation.factors.map((f, i) => (
                      <li key={i} className="text-xs flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                        <span style={{ color: 'var(--accent-blue)' }}>▸</span> {f}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Risk meter */}
          <div className="flex flex-col items-center justify-center">
            <RiskMeter score={risk} size="lg" />
          </div>
        </div>

        {/* Actions */}
        {alert.status === 'open' && (
          <div className="flex gap-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
            <button onClick={() => onAck(alert.id)} className="btn btn-ghost flex-1 justify-center">
              Acknowledge
            </button>
            <button onClick={() => onResolve(alert.id)} className="btn btn-success flex-1 justify-center">
              Mark Resolved
            </button>
          </div>
        )}
        {alert.status === 'acknowledged' && (
          <div className="flex gap-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
            <button onClick={() => onResolve(alert.id)} className="btn btn-success flex-1 justify-center">
              Mark Resolved
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
