import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { authAPI } from '../lib/api';
import { Shield, ArrowLeft, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';

export default function OTPVerificationPage() {
  const navigate = useNavigate();
  const { loginWithOTP, verifyAndLogin } = useAuth();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [countdown, setCountdown] = useState(60);
  const inputRefs = useRef([]);

  const email = sessionStorage.getItem('otp_email') || '';
  const flow = sessionStorage.getItem('otp_flow') || 'login'; // 'login' or 'register'

  // Redirect if no email stored
  useEffect(() => {
    if (!email) navigate('/login');
  }, [email, navigate]);

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  // Auto-focus first input
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  function handleChange(index, value) {
    if (value.length > 1) value = value.slice(-1);
    if (value && !/^\d$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    setError('');

    // Auto-focus next
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all 6 filled
    if (value && index === 5 && newOtp.every(d => d !== '')) {
      handleVerify(newOtp.join(''));
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e) {
    e.preventDefault();
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length === 6) {
      const newOtp = text.split('');
      setOtp(newOtp);
      inputRefs.current[5]?.focus();
      handleVerify(text);
    }
  }

  async function handleVerify(code) {
    const otpCode = code || otp.join('');
    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit code');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (flow === 'register') {
        await verifyAndLogin(email, otpCode);
      } else {
        await loginWithOTP(email, otpCode);
      }
      setSuccess('Verified successfully!');
      sessionStorage.removeItem('otp_email');
      sessionStorage.removeItem('otp_flow');
      setTimeout(() => navigate('/dashboard'), 600);
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid or expired OTP. Please try again.');
      setOtp(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (countdown > 0 || resending) return;
    setResending(true);
    setError('');

    try {
      await authAPI.sendOTP(email);
      setCountdown(60);
      setSuccess('New OTP sent to your email!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to resend OTP');
    } finally {
      setResending(false);
    }
  }

  const maskedEmail = email ? email.replace(/(.{2})(.*)(@.*)/, '$1***$3') : '';

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: '#0a0e1a' }}>

      {/* Background */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(rgba(59,130,246,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.5) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />
      <div className="absolute top-1/3 left-1/3 w-80 h-80 rounded-full opacity-10"
        style={{ background: 'radial-gradient(circle, #3b82f6, transparent)', filter: 'blur(60px)' }} />

      <div className="relative z-10 w-full max-w-md p-8">
        {/* Back */}
        <button onClick={() => navigate('/login')}
          className="flex items-center gap-1.5 text-xs font-semibold mb-6 transition-colors hover:text-blue-400"
          style={{ color: '#64748b' }}>
          <ArrowLeft size={14} /> Back to Login
        </button>

        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}>
            <Shield size={24} color="white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Verify Identity
            </h1>
            <p className="text-xs" style={{ color: '#64748b' }}>Two-Factor Authentication</p>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-2xl p-8 text-center" style={{ background: 'rgba(15,23,42,0.8)', border: '1px solid rgba(148,163,184,0.1)', backdropFilter: 'blur(12px)' }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)' }}>
            <Shield size={28} style={{ color: '#3b82f6' }} />
          </div>

          <h2 className="text-lg font-semibold mb-1" style={{ color: '#e2e8f0' }}>Enter Verification Code</h2>
          <p className="text-sm mb-8" style={{ color: '#64748b' }}>
            We sent a 6-digit code to <span className="font-semibold" style={{ color: '#94a3b8' }}>{maskedEmail}</span>
          </p>

          {error && (
            <div className="flex items-center justify-center gap-2 mb-5 p-3 rounded-lg"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
              <AlertCircle size={14} />
              <span className="text-sm">{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center justify-center gap-2 mb-5 p-3 rounded-lg"
              style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399' }}>
              <CheckCircle size={14} />
              <span className="text-sm">{success}</span>
            </div>
          )}

          {/* OTP Inputs */}
          <div className="flex justify-center gap-3 mb-8" onPaste={handlePaste}>
            {otp.map((digit, i) => (
              <input key={i}
                ref={el => inputRefs.current[i] = el}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={e => handleChange(i, e.target.value)}
                onKeyDown={e => handleKeyDown(i, e)}
                className="w-12 h-14 text-center text-xl font-bold rounded-xl outline-none transition-all focus:ring-2 focus:ring-blue-500/50"
                style={{
                  background: digit ? 'rgba(59,130,246,0.1)' : 'rgba(15,23,42,0.8)',
                  border: digit ? '2px solid rgba(59,130,246,0.5)' : '1px solid rgba(148,163,184,0.15)',
                  color: '#e2e8f0',
                  caretColor: '#3b82f6',
                }}
              />
            ))}
          </div>

          <button onClick={() => handleVerify()} disabled={loading || otp.some(d => !d)}
            className="btn w-full justify-center py-3 rounded-xl text-sm font-bold transition-all hover:scale-[1.02] mb-4"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white', opacity: loading ? 0.7 : 1 }}>
            {loading ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Verifying…
              </span>
            ) : (
              <span className="flex items-center gap-2"><CheckCircle size={16} /> Verify & Continue</span>
            )}
          </button>

          {/* Resend */}
          <div className="mt-4">
            {countdown > 0 ? (
              <p className="text-sm" style={{ color: '#64748b' }}>
                Resend code in <span className="font-bold" style={{ color: '#f59e0b' }}>{countdown}s</span>
              </p>
            ) : (
              <button onClick={handleResend} disabled={resending}
                className="text-sm font-semibold transition-colors hover:text-blue-300 flex items-center gap-1.5 mx-auto"
                style={{ color: '#3b82f6' }}>
                <RefreshCw size={14} className={resending ? 'animate-spin' : ''} />
                {resending ? 'Sending...' : 'Resend Code'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
