import { useState, useEffect, useCallback } from 'react';
import { reportsAPI } from '../lib/api';
import { formatTime, timeAgo, truncate } from '../lib/utils';
import TopBar from '../components/TopBar';
import toast from 'react-hot-toast';
import {
  FileText, Plus, X, ChevronDown, ChevronUp,
  Clock, AlertTriangle, Shield, Download, Eye
} from 'lucide-react';

const REPORT_TYPES = [
  { value: 'incident', label: 'Incident Report', icon: '🚨', desc: 'Detailed incident timeline & attack chain' },
  { value: 'daily', label: 'Daily Summary', icon: '📊', desc: 'Last 24h events, alerts, and risk overview' },
  { value: 'threat_intel', label: 'Threat Intelligence', icon: '🔍', desc: 'IOC analysis & threat actor profiling' },
  { value: 'compliance', label: 'Compliance Report', icon: '✅', desc: 'Policy adherence and audit trail' },
];

function ReportCard({ report, onView }) {
  const [expanded, setExpanded] = useState(false);
  const summary = report.summary || {};

  return (
    <div className="glass rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
      {/* Header */}
      <div className="flex items-center gap-4 p-5 cursor-pointer hover:bg-white/[0.02] transition-colors"
        onClick={() => setExpanded(e => !e)}>
        <div className="w-10 h-10 rounded-lg flex items-center justify-center text-lg flex-shrink-0"
          style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)' }}>
          {REPORT_TYPES.find(t => t.value === report.type)?.icon || '📄'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
              {report.title || 'Security Report'}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full capitalize"
              style={{ background: 'rgba(139,92,246,0.15)', color: '#a78bfa', border: '1px solid rgba(139,92,246,0.25)' }}>
              {report.type}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Clock size={11} /> {timeAgo(report.generated_at || report.timestamp)}
            </span>
            {summary.total_events !== undefined && (
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {summary.total_events} events
              </span>
            )}
            {summary.critical_alerts !== undefined && (
              <span className="text-xs flex items-center gap-1" style={{ color: '#ef4444' }}>
                <AlertTriangle size={11} /> {summary.critical_alerts} critical
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost" style={{ padding: '6px 10px', fontSize: '12px' }}
            onClick={e => { e.stopPropagation(); onView(report); }}>
            <Eye size={13} /> View
          </button>
          {expanded ? <ChevronUp size={16} style={{ color: 'var(--text-muted)' }} /> :
            <ChevronDown size={16} style={{ color: 'var(--text-muted)' }} />}
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="px-5 pb-5 border-t" style={{ borderColor: 'var(--border)' }}>
          {/* Natural language summary */}
          {report.narrative && (
            <div className="mt-4 p-4 rounded-lg" style={{
              background: 'rgba(59,130,246,0.05)',
              border: '1px solid rgba(59,130,246,0.15)'
            }}>
              <p className="text-xs font-semibold mb-2" style={{ color: 'var(--accent-blue)' }}>
                🤖 AI NARRATIVE SUMMARY
              </p>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {report.narrative}
              </p>
            </div>
          )}

          {/* Timeline */}
          {report.timeline && report.timeline.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold mb-3" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                ATTACK TIMELINE
              </p>
              <div className="relative pl-4" style={{ borderLeft: '2px solid var(--border)' }}>
                {report.timeline.slice(0, 8).map((event, i) => (
                  <div key={i} className="mb-3 relative">
                    <div className="absolute -left-5 w-2 h-2 rounded-full mt-1.5"
                      style={{ background: i === 0 ? '#ef4444' : 'var(--border-bright)' }} />
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {event.action || event.event || '—'}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {formatTime(event.timestamp)} · {event.source_ip || event.source || '—'}
                    </div>
                    {event.message && (
                      <div className="text-xs mt-1 font-mono" style={{ color: 'var(--text-muted)' }}>
                        {truncate(event.message, 80)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attack chain */}
          {report.attack_chain && report.attack_chain.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold mb-3" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                ATTACK CHAIN
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {report.attack_chain.map((step, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                      style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>
                      {step.technique || step.step || step}
                    </div>
                    {i < report.attack_chain.length - 1 && (
                      <span style={{ color: 'var(--text-muted)' }}>→</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Key metrics */}
          {summary && Object.keys(summary).length > 0 && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              {Object.entries(summary).slice(0, 8).map(([k, v]) => (
                <div key={k} className="p-3 rounded-lg" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                  <div className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{String(v)}</div>
                  <div className="text-xs mt-0.5 capitalize" style={{ color: 'var(--text-muted)' }}>
                    {k.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GenerateModal({ onClose, onGenerated }) {
  const [type, setType] = useState('daily');
  const [generating, setGenerating] = useState(false);

  async function handleGenerate() {
    setGenerating(true);
    try {
      await reportsAPI.generate({ type });
      toast.success('Report generated successfully!');
      onGenerated();
      onClose();
    } catch {
      toast.error('Failed to generate report');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="glass rounded-2xl p-6 w-full max-w-md mx-4 animate-fade-in-up"
        style={{ border: '1px solid var(--border-bright)' }}
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold" style={{ color: 'var(--text-primary)' }}>Generate Report</h2>
          <button onClick={onClose} className="btn btn-ghost" style={{ padding: '6px' }}><X size={16} /></button>
        </div>

        <div className="space-y-3 mb-5">
          {REPORT_TYPES.map((rt) => (
            <label key={rt.value}
              className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all"
              style={{
                border: `1px solid ${type === rt.value ? 'rgba(59,130,246,0.5)' : 'var(--border)'}`,
                background: type === rt.value ? 'rgba(59,130,246,0.08)' : 'var(--bg-secondary)',
              }}>
              <input type="radio" name="report-type" value={rt.value} checked={type === rt.value}
                onChange={() => setType(rt.value)} className="sr-only" />
              <span className="text-xl">{rt.icon}</span>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{rt.label}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{rt.desc}</div>
              </div>
              {type === rt.value && (
                <div className="ml-auto w-4 h-4 rounded-full flex-shrink-0"
                  style={{ background: 'var(--accent-blue)' }} />
              )}
            </label>
          ))}
        </div>

        <button id="btn-generate-report"
          className="btn btn-primary w-full justify-center"
          style={{ padding: '12px' }}
          onClick={handleGenerate}
          disabled={generating}>
          {generating ? (
            <span className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Generating…
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <FileText size={15} /> Generate Report
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewReport, setViewReport] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const handleDownload = async (report) => {
    if (!report || !report.id) return;
    try {
      const response = await reportsAPI.download(report.id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Incident_Report_${report.id}.docx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to download document');
      console.error(err);
    }
  };

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportsAPI.list({ limit: 20 });
      setReports(res.data.data || res.data || []);
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar
        title="Incident Reports"
        subtitle="Auto-generated security reports with AI narrative"
        onRefresh={fetchReports}
        lastUpdated={lastUpdated}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Action bar */}
        <div className="flex items-center justify-between">
          <div className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {reports.length} report{reports.length !== 1 ? 's' : ''} available
          </div>
          <button id="btn-new-report" className="btn btn-primary"
            onClick={() => setShowModal(true)}>
            <Plus size={15} />
            Generate Report
          </button>
        </div>

        {/* Reports list */}
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          </div>
        ) : reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <FileText size={40} style={{ color: 'var(--text-muted)' }} />
            <p style={{ color: 'var(--text-muted)' }}>No reports yet</p>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Plus size={15} /> Generate your first report
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => (
              <ReportCard key={report.id} report={report} onView={setViewReport} />
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <GenerateModal
          onClose={() => setShowModal(false)}
          onGenerated={fetchReports}
        />
      )}

      {/* Full view modal */}
      {viewReport && (
        <div className="modal-overlay" onClick={() => setViewReport(null)}>
          <div className="glass rounded-2xl p-6 w-full max-w-4xl mx-4 animate-fade-in-up flex flex-col"
            style={{ border: '1px solid var(--border-bright)', maxHeight: '90vh' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6 flex-shrink-0">
              <div>
                <h2 className="font-bold text-xl mb-1" style={{ color: 'var(--text-primary)' }}>
                  {viewReport.title || 'Incident Report'}
                </h2>
                <div className="flex gap-4 text-sm font-semibold mt-2">
                  <span style={{ color: 'var(--text-secondary)' }}>Threat Level: <span style={{ color: viewReport.severity?.toLowerCase() === 'high' || viewReport.severity?.toLowerCase() === 'critical' ? '#ef4444' : '#f59e0b' }}>{(viewReport.severity || 'Medium').toUpperCase()}</span></span>
                  <span style={{ color: 'var(--text-secondary)' }}>Risk Score: <span style={{ color: '#ef4444' }}>{viewReport.risk_score || 0}</span></span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button className="btn" style={{ background: '#22c55e', color: 'white', padding: '8px 16px' }} onClick={() => handleDownload(viewReport)}>
                  <Download size={16} className="mr-2" /> Download Report
                </button>
                <button onClick={() => setViewReport(null)} className="btn btn-ghost" style={{ padding: '8px' }}>
                  <X size={20} />
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 rounded-xl space-y-6" style={{ background: '#0f172a', border: '1px solid #1e293b' }}>
              {/* Summary / Executive Summary */}
              <div>
                <h3 className="font-semibold text-sm mb-2" style={{ color: 'var(--accent-blue)' }}>Executive Summary</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {viewReport.summary || 'No summary available.'}
                </p>
              </div>

              {/* Attack Narrative */}
              {viewReport.attack_chain && viewReport.attack_chain.length > 0 && (
                <div>
                  <h3 className="font-semibold text-sm mb-2" style={{ color: 'var(--accent-blue)' }}>Attack Narrative</h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    The attacker potentially executed the following sequence: {viewReport.attack_chain.join(" → ")}.
                  </p>
                </div>
              )}

              {/* Risk Assessment */}
              <div>
                <h3 className="font-semibold text-sm mb-2" style={{ color: 'var(--accent-blue)' }}>Risk Assessment</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  The risk score of {viewReport.risk_score || 0} indicates a {(viewReport.severity || 'moderate').toLowerCase()} risk. The potential impact of this attack could be significant, and immediate review is advised.
                </p>
              </div>

              {/* Recommended Actions */}
              {viewReport.recommendations && viewReport.recommendations.length > 0 && (
                <div>
                  <h3 className="font-semibold text-sm mb-2" style={{ color: 'var(--accent-blue)' }}>Recommended Actions</h3>
                  <ol className="list-decimal list-inside space-y-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {viewReport.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Estimated Impact */}
              {viewReport.affected_entities && viewReport.affected_entities.length > 0 && (
                <div>
                  <h3 className="font-semibold text-sm mb-2" style={{ color: 'var(--accent-blue)' }}>Estimated Impact</h3>
                  <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>The following entities are affected:</p>
                  <ul className="list-disc list-inside space-y-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {viewReport.affected_entities.map((entity, i) => (
                      <li key={i}>{entity}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
