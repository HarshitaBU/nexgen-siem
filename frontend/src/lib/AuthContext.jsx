import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const u = localStorage.getItem('nexgen_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Validate token on mount
  useEffect(() => {
    const token = localStorage.getItem('nexgen_token');
    if (token) {
      authAPI.me()
        .then((res) => {
          setUser(res.data);
          localStorage.setItem('nexgen_user', JSON.stringify(res.data));
        })
        .catch(() => {
          localStorage.removeItem('nexgen_token');
          localStorage.removeItem('nexgen_user');
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  // Direct login (demo accounts — returns token immediately)
  const login = useCallback(async (email, password) => {
    const res = await authAPI.login(email, password);
    const data = res.data;

    // If OTP is required, return the flag (don't store token yet)
    if (data.otp_required) {
      return { otp_required: true, email: data.email };
    }

    // Direct login (demo accounts)
    const { access_token, user } = data;
    localStorage.setItem('nexgen_token', access_token);
    localStorage.setItem('nexgen_user', JSON.stringify(user));
    setUser(user);
    return user;
  }, []);

  // Complete login with OTP (2FA step 2)
  const loginWithOTP = useCallback(async (email, code) => {
    const res = await authAPI.loginVerify(email, code);
    const { access_token, user } = res.data;
    localStorage.setItem('nexgen_token', access_token);
    localStorage.setItem('nexgen_user', JSON.stringify(user));
    setUser(user);
    return user;
  }, []);

  // Complete registration with OTP verification
  const verifyAndLogin = useCallback(async (email, code) => {
    const res = await authAPI.verifyOTP(email, code);
    const { access_token, user } = res.data;
    localStorage.setItem('nexgen_token', access_token);
    localStorage.setItem('nexgen_user', JSON.stringify(user));
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('nexgen_token');
    localStorage.removeItem('nexgen_user');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      user, login, loginWithOTP, verifyAndLogin, logout, loading,
      isAdmin: user?.role === 'admin'
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
