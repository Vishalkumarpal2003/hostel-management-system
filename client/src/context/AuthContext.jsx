import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(() => {
    try {
      const saved = localStorage.getItem('hms_admin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('hms_token') || null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('hms_token')));

  const clearAuth = useCallback(() => {
    localStorage.removeItem('hms_token');
    localStorage.removeItem('hms_admin');
    setToken(null);
    setAdmin(null);
  }, []);

  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me');
        if (active && res.data?.success) {
          setAdmin(res.data.data);
          localStorage.setItem('hms_admin', JSON.stringify(res.data.data));
        }
      } catch {
        if (active) clearAuth();
      } finally {
        if (active) setLoading(false);
      }
    };
    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearAuth]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, admin: adminData } = res.data.data;
    localStorage.setItem('hms_token', newToken);
    localStorage.setItem('hms_admin', JSON.stringify(adminData));
    setToken(newToken);
    setAdmin(adminData);
    return adminData;
  };

  const logout = async () => {
    try {
      if (token) {
        await api.post('/auth/logout');
      }
    } catch {
      // Ignore network errors on logout and clear local session cleanly
    } finally {
      clearAuth();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        token,
        isAuthenticated: Boolean(token && admin),
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
