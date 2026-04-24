import { useNavigate } from 'react-router-dom';
import {
  Shield, BarChart3, GitBranch, Brain, Bot, Play, FileText,
  ArrowRight, Sparkles, Lock, Zap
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
    <div className="min-h-screen bg-[#030712] text-slate-200 selection:bg-blue-500/30 selection:text-blue-200 overflow-x-hidden font-sans">
      
      {/* Background Subtle Gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#020617] via-[#020617] to-[#0f172a] pointer-events-none -z-10" />
      
      {/* GLOBAL WRAPPER */}
      <div className="max-w-7xl mx-auto px-6">
        
        {/* NAVBAR */}
        <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 backdrop-blur-md bg-black/40 border-b border-white/5 -mx-6">
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <Shield size={20} className="text-white" />
            </div>
            <div>
              <span className="text-xl font-bold text-white">NexGen SIEM</span>
              <p className="text-[10px] text-slate-500 font-black tracking-widest uppercase -mt-0.5">AI-POWERED SECURITY</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <button onClick={() => navigate('/login')} className="text-sm font-semibold text-slate-400 hover:text-white transition-colors">
              Login
            </button>
            <button onClick={() => navigate('/register')} className="px-5 py-2.5 rounded-xl border border-white/20 text-white text-sm font-bold hover:bg-white hover:text-black transition-all hover:scale-[1.02] active:scale-[0.98]">
              Get Started <ArrowRight size={14} className="inline ml-1" />
            </button>
          </div>
        </nav>

        {/* HERO SECTION */}
        <section className="relative py-24">
          <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 text-xs font-semibold mb-8">
              <Sparkles size={12} /> Powered by Google Gemini AI
            </div>

            <h1 className="text-6xl md:text-7xl font-bold leading-tight tracking-tight text-white text-center">
              Next-Gen AI Powered
              <div className="mt-2 bg-clip-text text-transparent bg-gradient-to-r from-pink-500 to-rose-500">
                SIEM Platform
              </div>
            </h1>

            <p className="text-lg text-gray-400 mt-6 max-w-2xl leading-relaxed">
              Real-time threat detection, prediction & response.
              <br />Protect your organization with AI-driven security intelligence.
            </p>

            <div className="flex justify-center gap-4 mt-8">
              <button onClick={() => navigate('/register')} className="px-8 py-4 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 text-white text-sm font-bold shadow-xl shadow-pink-500/25 hover:shadow-pink-500/40 transition-all hover:scale-[1.02] flex items-center gap-2">
                <Zap size={16} /> Start Free
              </button>
              <button onClick={() => navigate('/login')} className="px-8 py-4 rounded-xl bg-white/5 border border-white/10 text-white text-sm font-bold hover:bg-white/10 transition-all flex items-center gap-2">
                <Lock size={16} /> Sign In
              </button>
            </div>

            {/* STATS SECTION */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-20 w-full max-w-4xl mx-auto pt-12 border-t border-white/5">
              {[
                { value: '99.9%', label: 'Uptime SLA' },
                { value: '<1s', label: 'Detection Speed' },
                { value: 'AI', label: 'Gemini Powered' },
                { value: '24/7', label: 'Monitoring' },
              ].map(({ value, label }) => (
                <div key={label} className="bg-white/5 border border-white/10 rounded-xl py-5 text-center transition-colors hover:bg-white/[0.07]">
                  <div className="text-2xl font-bold text-white tracking-tight">{value}</div>
                  <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section className="py-24 mt-24">
          <div className="text-center space-y-4">
            <h2 className="text-center text-4xl md:text-5xl font-bold text-white tracking-tight">
              Everything you need for
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-pink-500 to-rose-500"> modern security</span>
            </h2>
            <p className="text-center text-gray-400 mt-4 max-w-2xl mx-auto text-sm leading-relaxed">
              Built for SOC teams who demand real-time intelligence and automated response.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-14">
            {FEATURES.map(({ icon: Icon, title, desc, color }) => (
              <div key={title} className="group relative p-6 rounded-2xl bg-white/5 border border-white/10 h-full flex flex-col justify-between space-y-4 hover:-translate-y-1 hover:border-white/20 transition-all duration-300">
                <div>
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6 transition-transform duration-500 group-hover:rotate-6" style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                    <Icon size={24} style={{ color }} />
                  </div>
                  <h3 className="text-xl font-bold text-white">{title}</h3>
                  <p className="text-sm leading-relaxed text-gray-400">{desc}</p>
                </div>
                <div className="pt-4 flex items-center gap-2 text-xs font-bold transition-all group-hover:gap-3" style={{ color }}>
                  Explore Feature <ArrowRight size={14} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA SECTION */}
        <section className="py-24 mt-28">
          <div className="max-w-4xl mx-auto text-center px-6">
            <div className="mx-auto text-center flex flex-col items-center justify-center rounded-[2.5rem] px-10 py-14 bg-gradient-to-r from-purple-600/20 to-blue-600/20 border border-white/10 backdrop-blur-3xl relative overflow-hidden">
              <div className="absolute inset-0 bg-black/20 -z-10" />
              <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight text-center w-full">Ready to secure your network?</h2>
              <p className="text-center mt-4 text-gray-400 text-lg">Get started in under 2 minutes. No credit card required.</p>
              <div className="flex justify-center mt-6">
                <button onClick={() => navigate('/register')} className="px-10 py-5 rounded-2xl bg-white text-black text-sm font-black hover:bg-slate-200 transition-all hover:scale-[1.05] shadow-2xl shadow-white/10 flex items-center gap-2">
                  Create Free Account <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="py-10 text-center border-t border-white/5 mt-10">
          <p className="text-sm text-gray-500 font-medium">
            © 2026 NexGen SIEM · AI-Powered Threat Detection & Response
          </p>
        </footer>
      </div>
    </div>
  );
}
