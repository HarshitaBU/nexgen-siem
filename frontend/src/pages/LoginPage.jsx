import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { Shield, Lock, Mail, Eye, EyeOff, AlertCircle, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await login(email, password);

      if (result?.otp_required) {
        // 2FA: store email and redirect to OTP page
        sessionStorage.setItem('otp_email', result.email);
        sessionStorage.setItem('otp_flow', 'login');
        navigate('/verify-otp');
      } else {
        // Demo account: direct login
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Check credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-[var(--bg-primary)] font-['Inter']">
      
      {/* Background grid */}
      <div className="absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage: 'linear-gradient(var(--accent-blue) 1px, transparent 1px), linear-gradient(90deg, var(--accent-blue) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />

      {/* Glow blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-20"
        style={{ background: 'radial-gradient(circle, var(--accent-blue), transparent)', filter: 'blur(80px)' }} />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-20"
        style={{ background: 'radial-gradient(circle, var(--accent-purple), transparent)', filter: 'blur(80px)' }} />

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md p-8"
      >
        {/* Back link */}
        <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-xs font-semibold mb-6 transition-colors hover:text-[var(--accent-blue)] text-[var(--text-muted)]">
          <ArrowLeft size={14} /> Back to Home
        </button>

        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#00d4ff] to-[#7c3aed] shadow-lg shadow-[#00d4ff]/20">
            <Shield size={24} color="white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-['Syne'] gradient-text">AegisCore</h1>
            <p className="text-xs text-[var(--text-secondary)]">AI-Powered Security Platform</p>
          </div>
        </div>

        {/* Card */}
        <div className="glass-bright rounded-2xl p-8 shadow-2xl shadow-black/50">
          <h2 className="text-lg font-bold mb-1 text-[var(--text-primary)] font-['Syne']">Sign In</h2>
          <p className="text-sm mb-6 text-[var(--text-secondary)]">Authenticate to access the security dashboard</p>

          {error && (
            <div className="flex items-center gap-2 mb-4 p-3 rounded-lg"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
              <AlertCircle size={16} />
              <span className="text-sm">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: '#94a3b8' }}>Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#475569' }} />
                <input
                  id="login-email" type="email" value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="siem-input" style={{ paddingLeft: '36px' }}
                  placeholder="you@company.com" required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: '#94a3b8' }}>Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#475569' }} />
                <input
                  id="login-password" type={showPassword ? 'text' : 'password'} value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="siem-input" style={{ paddingLeft: '36px', paddingRight: '40px' }}
                  placeholder="••••••••" required
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: '#475569', background: 'none', border: 'none', cursor: 'pointer' }}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button id="login-submit" type="submit" disabled={loading}
              className="btn-primary w-full justify-center mt-4 py-3 rounded-xl text-sm font-bold transition-all hover:scale-[1.02]"
              style={{ opacity: loading ? 0.7 : 1 }}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Authenticating…
                </span>
              ) : (
                <span className="flex items-center gap-2"><Shield size={16} /> Sign In</span>
              )}
            </button>
          </form>

          <p className="text-sm text-center mt-6 text-[var(--text-muted)]">
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold text-[var(--accent-blue)] hover:underline">Create Account</Link>
          </p>

          {/* Demo hints */}
          <div className="mt-6 p-4 rounded-xl border border-[var(--border-bright)] bg-[var(--bg-secondary)]/50 backdrop-blur-sm">
            <p className="text-xs font-bold mb-2 text-[var(--accent-blue)] font-['JetBrains_Mono']">Demo Credentials</p>
            <div className="text-[11px] space-y-1 text-[var(--text-secondary)] font-['JetBrains_Mono']">
              <div>Admin: <span className="text-[var(--text-primary)]">admin@siem.local / Admin@123</span></div>
              <div>Analyst: <span className="text-[var(--text-primary)]">analyst@siem.local / Analyst@123</span></div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
