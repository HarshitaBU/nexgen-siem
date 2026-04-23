import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authAPI } from '../lib/api';
import { Shield, Mail, Lock, Eye, EyeOff, AlertCircle, Building2, User, ChevronDown, ArrowLeft } from 'lucide-react';

const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'analyst', label: 'Analyst' },
  { value: 'viewer', label: 'Viewer' },
];

const ALLOWED_GMAILS = [
  'deekshas1206@gmail.com',
  'buharshitha5@gmail.com',
  'dhanyah725@gmail.com',
  'deekshassss66@gmail.com'
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ org_name: '', name: '', email: '', password: '', confirmPassword: '', role: 'analyst' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function validateForm() {
    const errors = {};
    
    // Required fields check
    if (!form.org_name) errors.org_name = 'Organization name is required';
    if (!form.name) errors.name = 'Full name is required';
    if (!form.email) errors.email = 'Email address is required';
    if (!form.password) errors.password = 'Password is required';
    if (!form.confirmPassword) errors.confirmPassword = 'Please confirm your password';

    // Email validation
    const publicDomains = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'aol.com', 'msn.com'];
    const emailDomain = form.email.split('@')[1]?.toLowerCase();
    const isExplicitlyAllowed = ALLOWED_GMAILS.includes(form.email.toLowerCase());

    if (emailDomain && publicDomains.includes(emailDomain) && !isExplicitlyAllowed) {
      errors.email = 'Please use a corporate email address (no Gmail/Yahoo/etc).';
    }

    // Password strength
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (form.password && !passwordRegex.test(form.password)) {
      errors.password = 'Password must be at least 8 chars, with uppercase, lowercase, number, and special character.';
    }

    // Passwords match
    if (form.password !== form.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    
    if (!validateForm()) {
      setError('Please fix the errors below.');
      return;
    }

    setLoading(true);

    try {
      // Remove confirmPassword before sending to API
      const { confirmPassword, ...registerData } = form;
      await authAPI.register(registerData);
      
      sessionStorage.setItem('otp_email', form.email);
      sessionStorage.setItem('otp_flow', 'register');
      navigate('/verify-otp');
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: '#0a0e1a' }}>

      {/* Background */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(rgba(59,130,246,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.5) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-10"
        style={{ background: 'radial-gradient(circle, #3b82f6, transparent)', filter: 'blur(60px)' }} />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-10"
        style={{ background: 'radial-gradient(circle, #8b5cf6, transparent)', filter: 'blur(60px)' }} />

      <div className="relative z-10 w-full max-w-md p-8">
        {/* Back link */}
        <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-xs font-semibold mb-6 transition-colors hover:text-blue-400"
          style={{ color: '#64748b' }}>
          <ArrowLeft size={14} /> Back to Home
        </button>

        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}>
            <Shield size={24} color="white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>NexGen SIEM</h1>
            <p className="text-xs" style={{ color: '#64748b' }}>Create your account</p>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-2xl p-8" style={{ background: 'rgba(15,23,42,0.8)', border: '1px solid rgba(148,163,184,0.1)', backdropFilter: 'blur(12px)' }}>
          <h2 className="text-lg font-semibold mb-1" style={{ color: '#e2e8f0' }}>Get Started</h2>
          <p className="text-sm mb-6" style={{ color: '#64748b' }}>Register to access the security platform</p>

          {error && (
            <div className="flex items-center gap-2 mb-4 p-3 rounded-lg"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
              <AlertCircle size={16} />
              <span className="text-sm">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Organization Name */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#94a3b8' }}>Organization Name</label>
              <div className="relative">
                <Building2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#475569' }} />
                <input name="org_name" type="text" value={form.org_name} onChange={handleChange}
                  className="siem-input" style={{ paddingLeft: '36px', borderColor: fieldErrors.org_name ? 'rgba(239,68,68,0.5)' : '' }}
                  placeholder="Acme Corp" />
              </div>
              {fieldErrors.org_name && <p className="text-[10px] mt-1 text-red-400">{fieldErrors.org_name}</p>}
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#94a3b8' }}>Full Name</label>
              <div className="relative">
                <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#475569' }} />
                <input name="name" type="text" value={form.name} onChange={handleChange}
                  className="siem-input" style={{ paddingLeft: '36px', borderColor: fieldErrors.name ? 'rgba(239,68,68,0.5)' : '' }}
                  placeholder="John Doe" />
              </div>
              {fieldErrors.name && <p className="text-[10px] mt-1 text-red-400">{fieldErrors.name}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#94a3b8' }}>Company Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#475569' }} />
                <input name="email" type="email" value={form.email} onChange={handleChange}
                  className="siem-input" style={{ paddingLeft: '36px', borderColor: fieldErrors.email ? 'rgba(239,68,68,0.5)' : '' }}
                  placeholder="you@company.com" />
              </div>
              {fieldErrors.email && <p className="text-[10px] mt-1 text-red-400">{fieldErrors.email}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Password */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: '#94a3b8' }}>Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#475569' }} />
                  <input name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={handleChange}
                    className="siem-input" style={{ paddingLeft: '36px', paddingRight: '40px', borderColor: fieldErrors.password ? 'rgba(239,68,68,0.5)' : '' }}
                    placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color: '#475569', background: 'none', border: 'none', cursor: 'pointer' }}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {fieldErrors.password && <p className="text-[10px] mt-1 text-red-400 leading-tight">{fieldErrors.password}</p>}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: '#94a3b8' }}>Confirm Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#475569' }} />
                  <input name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={handleChange}
                    className="siem-input" style={{ paddingLeft: '36px', paddingRight: '40px', borderColor: fieldErrors.confirmPassword ? 'rgba(239,68,68,0.5)' : '' }}
                    placeholder="••••••••" />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color: '#475569', background: 'none', border: 'none', cursor: 'pointer' }}>
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && <p className="text-[10px] mt-1 text-red-400">{fieldErrors.confirmPassword}</p>}
              </div>
            </div>

            {/* Role */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: '#94a3b8' }}>Account Role</label>
              <div className="relative">
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: '#475569' }} />
                <select name="role" value={form.role} onChange={handleChange}
                  className="siem-input w-full appearance-none cursor-pointer">
                  {ROLES.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="btn w-full justify-center mt-4 py-3 rounded-xl text-sm font-bold transition-all hover:scale-[1.01] active:scale-[0.99]"
              style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white', opacity: loading ? 0.7 : 1 }}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating Account…
                </span>
              ) : (
                <span className="flex items-center gap-2"><Shield size={16} /> Create Account</span>
              )}
            </button>
          </form>

          <p className="text-sm text-center mt-6" style={{ color: '#64748b' }}>
            Already have an account?{' '}
            <Link to="/login" className="font-semibold hover:underline" style={{ color: '#3b82f6' }}>Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
