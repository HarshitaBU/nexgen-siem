import { useNavigate } from 'react-router-dom';
import {
  Shield, BarChart3, GitBranch, Brain, Bot, Play, FileText,
  ArrowRight, Sparkles, Lock, ChevronRight, Zap
} from 'lucide-react';

const FEATURES = [
  {
    icon: BarChart3,
    title: 'Real-Time Dashboard',
    desc: 'Monitor live metrics, threat visualization, and security posture at a glance with dynamic charts and KPIs.',
    color: '#3b82f6',
    gradient: 'from-blue-500/20 to-blue-600/5',
  },
  {
    icon: GitBranch,
    title: 'Attack Graph',
    desc: 'Visualize relationships between entities, lateral movement paths, and attack chain progressions.',
    color: '#10b981',
    gradient: 'from-emerald-500/20 to-emerald-600/5',
  },
  {
    icon: Brain,
    title: 'Predictive Engine',
    desc: 'AI-powered risk forecasting using Isolation Forest to predict future attacks before they happen.',
    color: '#8b5cf6',
    gradient: 'from-violet-500/20 to-violet-600/5',
  },
  {
    icon: Bot,
    title: 'AI Copilot',
    desc: 'Gemini-powered security assistant that analyzes logs, predicts threats, and recommends actions in real-time.',
    color: '#ec4899',
    gradient: 'from-pink-500/20 to-pink-600/5',
  },
  {
    icon: Play,
    title: 'Threat Simulation',
    desc: 'Interactive mitigation testing — simulate blocking IPs, enabling MFA, and quarantining hosts.',
    color: '#f59e0b',
    gradient: 'from-amber-500/20 to-amber-600/5',
  },
  {
    icon: FileText,
    title: 'Incident Reports',
    desc: 'Auto-generated DOCX reports with executive summaries, risk assessments, and response recommendations.',
    color: '#06b6d4',
    gradient: 'from-cyan-500/20 to-cyan-600/5',
  },
];

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: '#0a0e1a' }}>
      {/* Background effects */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(rgba(59,130,246,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.5) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }} />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] rounded-full opacity-15"
        style={{ background: 'radial-gradient(ellipse, #3b82f6, transparent 70%)', filter: 'blur(80px)' }} />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] rounded-full opacity-10"
        style={{ background: 'radial-gradient(circle, #8b5cf6, transparent 70%)', filter: 'blur(80px)' }} />

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}>
            <Shield size={20} color="white" />
          </div>
          <div>
            <span className="text-lg font-bold" style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>NexGen SIEM</span>
            <p className="text-[10px] text-slate-500 -mt-0.5">AI-Powered Security</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/login')}
            className="px-5 py-2 rounded-lg text-sm font-semibold transition-all hover:bg-white/5"
            style={{ color: '#94a3b8', border: '1px solid rgba(148,163,184,0.2)' }}>
            Login
          </button>
          <button onClick={() => navigate('/register')}
            className="px-5 py-2 rounded-lg text-sm font-semibold transition-all hover:scale-105"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white' }}>
            Get Started <ArrowRight size={14} className="inline ml-1" />
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 text-center px-6 pt-20 pb-16 max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-8 text-xs font-semibold"
          style={{ background: 'rgba(139,92,246,0.1)', color: '#a78bfa', border: '1px solid rgba(139,92,246,0.2)' }}>
          <Sparkles size={12} /> Powered by Google Gemini AI
        </div>

        <h1 className="text-5xl md:text-6xl font-extrabold leading-tight mb-6"
          style={{ background: 'linear-gradient(135deg, #f1f5f9, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Next-Gen AI Powered
          <br />
          <span style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            SIEM Platform
          </span>
        </h1>

        <p className="text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed" style={{ color: '#94a3b8' }}>
          Real-time threat detection, prediction & response.
          <br />Protect your organization with AI-driven security intelligence.
        </p>

        <div className="flex items-center justify-center gap-4">
          <button onClick={() => navigate('/register')}
            className="px-8 py-3.5 rounded-xl text-sm font-bold transition-all hover:scale-105 shadow-lg shadow-blue-500/20 flex items-center gap-2"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white' }}>
            <Zap size={16} /> Start Free
          </button>
          <button onClick={() => navigate('/login')}
            className="px-8 py-3.5 rounded-xl text-sm font-bold transition-all hover:bg-white/5 flex items-center gap-2"
            style={{ color: '#cbd5e1', border: '1px solid rgba(203,213,225,0.15)' }}>
            <Lock size={16} /> Sign In
          </button>
        </div>

        {/* Stats */}
        <div className="flex items-center justify-center gap-8 mt-16">
          {[
            { value: '99.9%', label: 'Uptime SLA' },
            { value: '<1s', label: 'Detection Speed' },
            { value: 'AI', label: 'Gemini Powered' },
            { value: '24/7', label: 'Monitoring' },
          ].map(({ value, label }) => (
            <div key={label} className="text-center">
              <div className="text-2xl font-bold" style={{ color: '#e2e8f0' }}>{value}</div>
              <div className="text-[11px] mt-1" style={{ color: '#64748b' }}>{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="relative z-10 px-6 pb-24 max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold mb-3" style={{ color: '#e2e8f0' }}>
            Everything you need for
            <span style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}> modern security</span>
          </h2>
          <p className="text-sm max-w-lg mx-auto" style={{ color: '#64748b' }}>
            Built for SOC teams who demand real-time intelligence and automated response.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc, color, gradient }) => (
            <div key={title}
              className={`rounded-2xl p-6 bg-gradient-to-br ${gradient} transition-all hover:scale-[1.03] hover:shadow-lg cursor-default group`}
              style={{ border: `1px solid ${color}20`, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(12px)' }}>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110"
                style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                <Icon size={20} style={{ color }} />
              </div>
              <h3 className="text-base font-bold mb-2" style={{ color: '#e2e8f0' }}>{title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: '#94a3b8' }}>{desc}</p>
              <div className="mt-4 flex items-center gap-1 text-xs font-semibold transition-colors group-hover:gap-2" style={{ color }}>
                Learn more <ChevronRight size={12} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 px-6 pb-20">
        <div className="max-w-3xl mx-auto text-center rounded-2xl p-12"
          style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.08), rgba(139,92,246,0.08))', border: '1px solid rgba(59,130,246,0.15)' }}>
          <h2 className="text-2xl font-bold mb-3" style={{ color: '#e2e8f0' }}>Ready to secure your network?</h2>
          <p className="text-sm mb-8" style={{ color: '#94a3b8' }}>Get started in under 2 minutes. No credit card required.</p>
          <button onClick={() => navigate('/register')}
            className="px-8 py-3.5 rounded-xl text-sm font-bold transition-all hover:scale-105 shadow-lg shadow-blue-500/20"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white' }}>
            Create Free Account <ArrowRight size={14} className="inline ml-1" />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 text-center py-8 border-t" style={{ borderColor: 'rgba(148,163,184,0.1)' }}>
        <p className="text-xs" style={{ color: '#475569' }}>© 2026 NexGen SIEM · AI-Powered Threat Detection & Response</p>
      </footer>
    </div>
  );
}
