import { useState, useRef, useEffect } from 'react';
import { copilotAPI } from '../lib/api';
import TopBar from '../components/TopBar';
import { Bot, Send, User, Zap, RotateCcw, CheckCircle, AlertTriangle, Shield } from 'lucide-react';

const SUGGESTED_QUESTIONS = [
  'What should I do about a brute force attack?',
  'How do I handle lateral movement detection?',
  'Explain the current threat landscape',
  'What are the top 3 risks right now?',
  'I suspect ransomware — what are the immediate steps?',
  'How to investigate a suspicious outbound connection?',
];

function TypingIndicator() {
  return (
    <div className="flex gap-1 items-center px-2 py-1">
      {[0, 1, 2].map(i => (
        <div key={i} className="w-1.5 h-1.5 rounded-full"
          style={{
            background: 'var(--accent-blue)',
            animation: `pulse-glow 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
      ))}
    </div>
  );
}

function ChatMessage({ msg }) {
  const isUser = msg.role === 'user';
  const confidence = msg.confidence;

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 self-start ${
        isUser
          ? 'bg-gradient-to-br from-blue-500 to-indigo-600'
          : 'bg-gradient-to-br from-purple-500 to-cyan-500'
      }`}>
        {isUser ? <User size={14} color="white" /> : <Bot size={14} color="white" />}
      </div>

      <div className={isUser ? 'chat-bubble-user' : 'chat-bubble-ai'}>
        {/* AI answer */}
        {!isUser && msg.answer && (
          <p className="text-sm leading-relaxed mb-3" style={{ color: 'var(--text-primary)' }}>
            {msg.answer}
          </p>
        )}

        {/* User message */}
        {isUser && (
          <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{msg.content}</p>
        )}

        {/* Actions list */}
        {!isUser && msg.actions && msg.actions.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold mb-2" style={{ color: 'var(--accent-blue)', letterSpacing: '0.06em' }}>
              RECOMMENDED ACTIONS
            </p>
            {msg.actions.map((action, i) => (
              <div key={i} className="flex items-start gap-2">
                <CheckCircle size={13} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--accent-green)' }} />
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{action}</p>
              </div>
            ))}
          </div>
        )}

        {/* Confidence + timestamp */}
        {!isUser && (
          <div className="flex items-center gap-3 mt-3 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
            {confidence !== undefined && (
              <div className="flex items-center gap-1">
                <Shield size={11} style={{ color: 'var(--accent-blue)' }} />
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Confidence: <span style={{ color: 'var(--accent-blue)' }}>{(confidence * 100).toFixed(0)}%</span>
                </span>
              </div>
            )}
            <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
              {new Date(msg.ts).toLocaleTimeString()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CopilotPage() {
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      answer: "Hello! I'm your AI Security Copilot. I have full visibility into your SIEM environment — current alerts, log patterns, and threat intelligence. Ask me anything about your security posture or what actions to take.",
      actions: [],
      confidence: 0.99,
      ts: Date.now(),
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage(question) {
    const q = (question || input).trim();
    if (!q) return;

    const userMsg = { role: 'user', content: q, ts: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await copilotAPI.ask(q, {});
      const { answer, actions, confidence } = res.data;
      setMessages(prev => [...prev, {
        role: 'ai',
        answer,
        actions: actions || [],
        confidence,
        ts: Date.now(),
      }]);
    } catch {
      setMessages(prev => [...prev, {
        role: 'ai',
        answer: 'Sorry, I encountered an error. Please check the backend connection and try again.',
        actions: ['Verify backend is running on port 8000', 'Check /health endpoint'],
        confidence: 0,
        ts: Date.now(),
      }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar
        title="AI Security Copilot"
        subtitle="Context-aware security advisor powered by AI"
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Chat area */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {messages.map((msg, i) => (
              <ChatMessage key={i} msg={msg} />
            ))}
            {loading && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                  <Bot size={14} color="white" />
                </div>
                <div className="chat-bubble-ai">
                  <TypingIndicator />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-4" style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
            <div className="flex gap-3 items-end">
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
              <button id="btn-copilot-send"
                className="btn btn-primary flex-shrink-0"
                style={{ padding: '12px 16px', alignSelf: 'flex-end' }}
                onClick={() => sendMessage()}
                disabled={loading || !input.trim()}>
                <Send size={16} />
              </button>
              <button className="btn btn-ghost flex-shrink-0"
                style={{ padding: '12px', alignSelf: 'flex-end' }}
                onClick={() => setMessages([messages[0]])}
                title="Clear conversation">
                <RotateCcw size={16} />
              </button>
            </div>
            <p className="text-xs mt-2 text-center" style={{ color: 'var(--text-muted)' }}>
              Press Enter to send · Shift+Enter for new line
            </p>
          </div>
        </div>

        {/* Right panel: suggestions */}
        <div className="hidden lg:flex flex-col p-4 gap-3 overflow-y-auto"
          style={{ width: 260, borderLeft: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Zap size={14} style={{ color: 'var(--accent-orange)' }} />
              <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                SUGGESTED QUESTIONS
              </p>
            </div>
            <div className="space-y-2">
              {SUGGESTED_QUESTIONS.map((q, i) => (
                <button key={i}
                  className="w-full text-left text-xs p-3 rounded-lg transition-all"
                  style={{
                    background: 'rgba(59,130,246,0.05)',
                    border: '1px solid rgba(59,130,246,0.15)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                  onClick={() => sendMessage(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <p className="text-xs font-semibold mb-3" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
              CAPABILITIES
            </p>
            {[
              { icon: <AlertTriangle size={12} />, text: 'Real-time alert context', color: '#f59e0b' },
              { icon: <Shield size={12} />, text: 'MITRE ATT&CK mapping', color: '#3b82f6' },
              { icon: <Bot size={12} />, text: 'Natural language reasoning', color: '#8b5cf6' },
              { icon: <CheckCircle size={12} />, text: 'Actionable recommendations', color: '#10b981' },
            ].map(({ icon, text, color }) => (
              <div key={text} className="flex items-center gap-2 mb-2">
                <span style={{ color }}>{icon}</span>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
