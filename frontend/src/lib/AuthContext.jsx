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

  const login = useCallback(async (email, password) => {
    try {
      const res = await authAPI.login(email, password);

      console.log("LOGIN RESPONSE:", res.data); // 🔥 debug

      const { access_token, user } = res.data;

      localStorage.setItem('nexgen_token', access_token);
      localStorage.setItem('nexgen_user', JSON.stringify(user));

      setUser(user);

      return user;

    } catch (err) {
      console.error("LOGIN ERROR:", err.response?.data || err.message);
      throw err; // 🔥 IMPORTANT
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('nexgen_token');
    localStorage.removeItem('nexgen_user');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
