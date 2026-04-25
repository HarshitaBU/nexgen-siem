import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { copilotAPI, logsAPI, alertsAPI } from '../lib/api';
import TopBar from '../components/TopBar';
import {
  Bot, Send, User, Zap, RotateCcw, CheckCircle, AlertTriangle,
  Shield, Sparkles, XCircle, Activity, TrendingUp, Eye, Play,
  RefreshCw, Radio
} from 'lucide-react';

const QUICK_QUERIES = [
  { label: 'Current Risk Assessment', query: 'Give me a full risk assessment of my current SIEM environment' },
  { label: 'How to mitigate risks?', query: 'How to mitigate the current risks in my network?' },
  { label: 'Highest threat right now', query: 'What is the highest threat entity right now and why?' },
  { label: 'What should I do next?', query: 'Based on alerts and logs, what should I prioritize next?' },
  { label: 'Explain latest anomalies', query: 'Explain the latest anomalies detected in my system' },
  { label: 'Predict next attack', query: 'Predict the next most likely attack vector based on current log patterns' },
];

function TypingIndicator() {
  return (
    <div className="flex gap-1.5 items-center px-2 py-2">
      {[0, 1, 2].map(i => (
        <div key={i} className="w-2 h-2 rounded-full"
          style={{
            background: 'var(--accent-blue)',
            animation: `pulse-glow 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
      ))}
      <span className="text-xs ml-2" style={{ color: 'var(--text-muted)' }}>Gemini is analyzing...</span>
    </div>
  );
}

function ActionButton({ action, onApply }) {
  const actionMap = {
    'block': { color: '#ef4444', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.25)', label: 'Block IP' },
    'rate limit': { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.25)', label: 'Rate Limit' },
    'quarantine': { color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)', border: 'rgba(139,92,246,0.25)', label: 'Quarantine' },
    'monitor': { color: '#3b82f6', bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.25)', label: 'Monitor' },
    'mfa': { color: '#10b981', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.25)', label: 'Enable MFA' },
  };

  const lowAction = action.toLowerCase();
  let style = { color: '#3b82f6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)', label: 'Apply' };
  for (const [key, val] of Object.entries(actionMap)) {
    if (lowAction.includes(key)) { style = val; break; }
  }

  return (
    <button
      onClick={() => onApply(action)}
      className="text-[10px] font-bold px-2 py-1 rounded-md transition-all hover:scale-105 active:scale-95 flex-shrink-0"
      style={{ background: style.bg, color: style.color, border: `1px solid ${style.border}` }}
      title={`Apply: ${action}`}
    >
      <Play size={8} className="inline mr-0.5 -mt-px" /> Apply
    </button>
  );
}

function getConfidenceBorderColor(confidence) {
  if (!confidence || confidence <= 0) return 'var(--border)';
  if (confidence >= 0.8) return 'rgba(16,185,129,0.3)';   // green - high confidence
  if (confidence >= 0.5) return 'rgba(245,158,11,0.3)';   // yellow - medium
  return 'rgba(239,68,68,0.3)';                            // red - low
}

function ChatMessage({ msg, onApplyAction }) {
  const isUser = msg.role === 'user';
  const isError = msg.isError;
  const borderColor = !isUser && !isError ? getConfidenceBorderColor(msg.confidence) : undefined;

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 self-start shadow-sm ${
        isUser ? 'bg-gradient-to-br from-blue-500 to-indigo-600'
          : isError ? 'bg-gradient-to-br from-red-500 to-orange-500'
          : 'bg-gradient-to-br from-purple-500 to-cyan-500'
      }`}>
        {isUser ? <User size={15} color="white" /> : isError ? <XCircle size={15} color="white" /> : <Bot size={15} color="white" />}
      </div>

      <div className={isUser ? 'chat-bubble-user' : 'chat-bubble-ai'} style={{ maxWidth: '85%', borderLeftColor: borderColor, borderLeftWidth: borderColor ? '3px' : undefined }}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-bold" style={{ color: isUser ? 'var(--accent-blue)' : isError ? '#ef4444' : '#8b5cf6' }}>
            {isUser ? 'You' : isError ? 'Error' : 'Gemini AI'}
          </span>
          {!isUser && !isError && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
              style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6', border: '1px solid rgba(139,92,246,0.2)' }}>
              <Sparkles size={8} className="inline mr-0.5 -mt-px" /> AI
            </span>
          )}
          {msg.isRealtime && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
              style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981', border: '1px solid rgba(16,185,129,0.2)' }}>
              <Radio size={8} className="inline mr-0.5 -mt-px" /> Live
            </span>
          )}
        </div>

        {/* Answer — render newlines properly */}
        {!isUser && msg.answer && (
          <div className="text-sm leading-relaxed mb-3 whitespace-pre-line" style={{ color: 'var(--text-primary)' }}>
            {msg.answer}
          </div>
        )}

        {isUser && (
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>{msg.content}</p>
        )}

        {/* Actions with Apply button */}
        {!isUser && msg.actions && msg.actions.length > 0 && (
          <div className="mt-3 pt-3 space-y-2" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-xs font-semibold mb-2" style={{ color: 'var(--accent-blue)', letterSpacing: '0.06em' }}>
              RECOMMENDED ACTIONS
            </p>
            {msg.actions.map((action, i) => (
              <div key={i} className="flex items-center gap-2.5 p-2.5 rounded-lg transition-colors hover:bg-white/[0.03]"
                style={{ background: 'rgba(16,185,129,0.03)', border: '1px solid var(--border)' }}>
                <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0 text-[10px] font-bold"
                  style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
                  {i + 1}
                </div>
                <p className="text-sm leading-snug flex-1" style={{ color: 'var(--text-secondary)' }}>{action}</p>
                {onApplyAction && (
                  <ActionButton action={action} onApply={onApplyAction} />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Sources */}
        {!isUser && msg.sources && msg.sources.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {msg.sources.map((src, i) => (
              <span key={i} className="text-[10px] px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(59,130,246,0.08)', color: 'var(--accent-blue)', border: '1px solid rgba(59,130,246,0.15)' }}>
                {src}
              </span>
            ))}
          </div>
        )}

        {/* Footer */}
        {!isUser && !isError && (
          <div className="flex items-center gap-3 mt-3 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
            {msg.confidence > 0 && (
              <div className="flex items-center gap-1">
                <Shield size={11} style={{ color: 'var(--accent-blue)' }} />
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Confidence: <span style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>{(msg.confidence * 100).toFixed(0)}%</span>
                </span>
              </div>
            )}
            <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
              {new Date(msg.ts).toLocaleTimeString()}
            </span>
          </div>
        )}

        {(isError || isUser) && (
          <div className={`mt-2 ${isUser ? 'text-right' : ''}`}>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{new Date(msg.ts).toLocaleTimeString()}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CopilotPage() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      answer: "Hello! I'm your AI Security Copilot powered by Google Gemini. I have real-time access to your SIEM environment — logs, alerts, risk scores, and threat intelligence.\n\nAsk me anything, or click 'Analyze Now' for a full threat assessment.",
      actions: [],
      sources: ['Gemini AI', 'SIEM Real-time'],
      confidence: 0.99,
      ts: Date.now(),
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveContext, setLiveContext] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const refreshRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Fetch live context
  const fetchLiveContext = useCallback(async () => {
    try {
      const [logsRes, alertsRes] = await Promise.all([
        logsAPI.list({ limit: 50 }),
        alertsAPI.stats(),
      ]);
      const logs = logsRes.data?.data || logsRes.data || [];
      const alertStats = alertsRes.data || {};

      const riskScores = logs.filter(l => l.risk_score).map(l => l.risk_score);
      const avgRisk = riskScores.length > 0 ? riskScores.reduce((a, b) => a + b, 0) / riskScores.length : 0;

      const entityMap = {};
      logs.forEach(l => {
        if (l.source_ip) entityMap[l.source_ip] = Math.max(entityMap[l.source_ip] || 0, l.risk_score || 0);
      });
      const topEntities = Object.entries(entityMap).sort((a, b) => b[1] - a[1]).slice(0, 3);

      setLiveContext({
        logsCount: logs.length,
        openAlerts: alertStats.open || 0,
        criticalAlerts: alertStats.critical || 0,
        avgRisk: avgRisk.toFixed(1),
        topEntity: topEntities[0]?.[0] || 'None',
      });
    } catch {
      // silent fail
    }
  }, []);

  useEffect(() => {
    fetchLiveContext();
  }, [fetchLiveContext]);

  // Auto-refresh every 15 seconds
  useEffect(() => {
    if (autoRefresh) {
      refreshRef.current = setInterval(fetchLiveContext, 15000);
    } else {
      clearInterval(refreshRef.current);
    }
    return () => clearInterval(refreshRef.current);
  }, [autoRefresh, fetchLiveContext]);

  async function sendMessage(question) {
    const q = (question || input).trim();
    if (!q || loading) return;

    const userMsg = { role: 'user', content: q, ts: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await copilotAPI.ask(q, {});
      const { answer, actions, confidence, sources } = res.data;
      setMessages(prev => [...prev, {
        role: 'ai',
        answer: answer || 'No response received.',
        actions: actions || [],
        confidence: confidence || 0.65,
        sources: sources || ['Gemini AI'],
        ts: Date.now(),
      }]);
    } catch (err) {
      const errMsg = err.response?.data?.detail || err.message || 'Unknown error';
      setMessages(prev => [...prev, {
        role: 'ai',
        answer: `Failed: ${errMsg}. Ensure GEMINI_API_KEY is set in .env and backend is running.`,
        actions: ['Check backend is running', 'Verify GEMINI_API_KEY', 'Retry the query'],
        confidence: 0,
        isError: true,
        ts: Date.now(),
      }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  async function runFullAnalysis() {
    if (loading) return;
    setLoading(true);

    const userMsg = { role: 'user', content: '🔍 Full SIEM Analysis (real-time context)', ts: Date.now() };
    setMessages(prev => [...prev, userMsg]);

    try {
      const res = await copilotAPI.analyze();
      const { answer, actions, confidence, sources, context_summary } = res.data;
      setMessages(prev => [...prev, {
        role: 'ai',
        answer: answer || 'Analysis complete.',
        actions: actions || [],
        confidence: confidence || 0.80,
        sources: sources || ['Gemini AI', 'SIEM Context'],
        isRealtime: true,
        ts: Date.now(),
      }]);

      if (context_summary) {
        setLiveContext({
          logsCount: context_summary.logs_analyzed,
          openAlerts: context_summary.open_alerts,
          criticalAlerts: context_summary.critical_alerts,
          avgRisk: context_summary.avg_risk,
          topEntity: context_summary.top_entities?.[0]?.ip || 'None',
        });
      }
    } catch (err) {
      const errMsg = err.response?.data?.detail || err.message || 'Analysis failed';
      setMessages(prev => [...prev, {
        role: 'ai',
        answer: `Analysis failed: ${errMsg}`,
        actions: ['Check backend connection', 'Verify API key'],
        confidence: 0,
        isError: true,
        ts: Date.now(),
      }]);
    } finally {
      setLoading(false);
    }
  }

  function handleApplyAction(action) {
    navigate('/simulation');
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function clearChat() {
    setMessages([messages[0]]);
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar
        title="AI Security Copilot"
        subtitle="Real-time intelligence system powered by Google Gemini"
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Chat area */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((msg, i) => (
                <ChatMessage key={i} msg={msg} onApplyAction={handleApplyAction} />
              ))}
              {loading && (
                <div className="flex gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center flex-shrink-0 shadow-sm">
                    <Bot size={15} color="white" />
                  </div>
                  <div className="chat-bubble-ai"><TypingIndicator /></div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Input */}
          <div className="px-6 py-4" style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
            <div className="max-w-3xl mx-auto">
              <div className="flex items-center gap-3 w-full">
                <div className="flex-1 relative">
                  <textarea
                    id="copilot-input"
                    ref={inputRef}
                    className="siem-input w-full resize-none"
                    style={{ minHeight: '48px', maxHeight: '120px', paddingRight: '12px', lineHeight: '1.5' }}
                    placeholder="Ask about threats, incidents, or what actions to take…"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={1}
                  />
                </div>
                <button id="btn-copilot-send" className="btn btn-primary flex-shrink-0"
                  style={{ padding: '12px 16px' }}
                  onClick={() => sendMessage()} disabled={loading || !input.trim()}>
                  {loading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send size={16} />}
                </button>
                <button className="btn btn-ghost flex-shrink-0"
                  style={{ padding: '12px' }}
                  onClick={clearChat} title="Clear conversation">
                  <RotateCcw size={16} />
                </button>
              </div>
              <div className="flex items-center justify-between mt-2">
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Enter to send · Shift+Enter for new line</p>
                <div className="flex items-center gap-1.5">
                  <Sparkles size={10} style={{ color: '#8b5cf6' }} />
                  <span className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>Powered by Gemini</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div className="hidden lg:flex flex-col p-4 gap-4 overflow-y-auto"
          style={{ width: 280, borderLeft: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>

          {/* Analyze Now button */}
          <button onClick={runFullAnalysis} disabled={loading}
            className="btn btn-primary w-full py-3 justify-center text-sm font-bold shadow-md transition-all hover:scale-[1.02] active:scale-[0.98]"
            style={{ background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)' }}>
            {loading ? (
              <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Analyzing...</span>
            ) : (
              <span className="flex items-center gap-2"><Eye size={16} /> Analyze Now</span>
            )}
          </button>

          {/* Live Context */}
          {liveContext && (
            <div className="rounded-xl p-4" style={{ background: 'rgba(59,130,246,0.04)', border: '1px solid rgba(59,130,246,0.15)' }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>LIVE CONTEXT</p>
                <button onClick={() => setAutoRefresh(!autoRefresh)} className="p-1 rounded-md transition-colors"
                  style={{ background: autoRefresh ? 'rgba(16,185,129,0.15)' : 'transparent' }}
                  title={autoRefresh ? 'Auto-refresh ON (15s)' : 'Enable auto-refresh'}>
                  <RefreshCw size={12} className={autoRefresh ? 'animate-spin' : ''} style={{ color: autoRefresh ? '#10b981' : 'var(--text-muted)' }} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Logs', value: liveContext.logsCount, icon: <Activity size={10} />, color: '#3b82f6' },
                  { label: 'Open Alerts', value: liveContext.openAlerts, icon: <AlertTriangle size={10} />, color: '#f59e0b' },
                  { label: 'Critical', value: liveContext.criticalAlerts, icon: <XCircle size={10} />, color: '#ef4444' },
                  { label: 'Avg Risk', value: liveContext.avgRisk, icon: <TrendingUp size={10} />, color: '#8b5cf6' },
                ].map(({ label, value, icon, color }) => (
                  <div key={label} className="p-2 rounded-lg" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                    <div className="flex items-center gap-1 mb-1">
                      <span style={{ color }}>{icon}</span>
                      <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{label}</span>
                    </div>
                    <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{value}</p>
                  </div>
                ))}
              </div>
              {liveContext.topEntity !== 'None' && (
                <div className="mt-2 p-2 rounded-lg flex items-center gap-2" style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.15)' }}>
                  <Shield size={10} style={{ color: '#ef4444' }} />
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Top Threat:</span>
                  <span className="text-xs font-mono font-bold" style={{ color: '#ef4444' }}>{liveContext.topEntity}</span>
                </div>
              )}
            </div>
          )}

          {/* Quick Queries */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Zap size={14} style={{ color: 'var(--accent-orange)' }} />
              <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>QUICK QUERIES</p>
            </div>
            <div className="space-y-1.5">
              {QUICK_QUERIES.map(({ label, query }, i) => (
                <button key={i}
                  className="w-full text-left text-xs p-2.5 rounded-lg transition-all hover:scale-[1.01]"
                  style={{ background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.12)', color: 'var(--text-secondary)' }}
                  onClick={() => sendMessage(query)} disabled={loading}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Capabilities */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <p className="text-xs font-semibold mb-3" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>CAPABILITIES</p>
            {[
              { icon: <Activity size={12} />, text: 'Real-time log analysis', color: '#f59e0b' },
              { icon: <Shield size={12} />, text: 'Threat prediction', color: '#3b82f6' },
              { icon: <Bot size={12} />, text: 'Gemini AI reasoning', color: '#8b5cf6' },
              { icon: <CheckCircle size={12} />, text: 'Actionable mitigation', color: '#10b981' },
              { icon: <Play size={12} />, text: 'Simulation integration', color: '#ec4899' },
            ].map(({ icon, text, color }) => (
              <div key={text} className="flex items-center gap-2 mb-2">
                <span style={{ color }}>{icon}</span>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{text}</span>
              </div>
            ))}
          </div>

          {/* Session */}
          <div className="mt-auto pt-3" style={{ borderTop: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Session Active</span>
              {autoRefresh && <span className="text-[10px] ml-auto px-1.5 py-0.5 rounded bg-green-500/10 text-green-500 font-bold">LIVE</span>}
            </div>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {messages.length - 1} messages · {messages.filter(m => m.role === 'ai' && !m.isError).length - 1} AI responses
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
