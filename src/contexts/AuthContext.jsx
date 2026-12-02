/**
 * AuthContext — provides authentication state to the entire application.
 *
 * Usage:
 *   import { useAuth } from '../contexts/AuthContext';
 *   const { user, token, login, logout, isAuthenticated, loading } = useAuth();
 */

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth as authApi, tokenStorage, userStorage } from '../services/api';

// ─── Context ──────────────────────────────────────────────────────────────────
const AuthContext = createContext(null);

// Role → dashboard path mapping
const ROLE_DASHBOARD = {
  food_provider: '/dashboard/provider',
  ngo: '/dashboard/ngo',
  volunteer: '/dashboard/volunteer',
  admin: '/dashboard/admin',
};

// ─── Provider ─────────────────────────────────────────────────────────────────
export function AuthProvider({ children }) {
  const navigate = useNavigate();

  const [user, setUser] = useState(() => userStorage.get());
  const [token, setToken] = useState(() => tokenStorage.get());
  const [loading, setLoading] = useState(true); // true while verifying token on mount

  // ── Verify stored token on mount ──────────────────────────────────────────
  useEffect(() => {
    const verifyToken = async () => {
      const storedToken = tokenStorage.get();
      if (!storedToken) {
        setLoading(false);
        return;
      }
      try {
        const currentUser = await authApi.me();
        setUser(currentUser);
        userStorage.set(currentUser);
      } catch {
        // Token is invalid or expired — clear it
        tokenStorage.remove();
        userStorage.remove();
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };
    verifyToken();
  }, []);

  // ── Listen for 401 events from api.js ────────────────────────────────────
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setToken(null);
      navigate('/login', { replace: true });
    };
    window.addEventListener('sfms:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('sfms:unauthorized', handleUnauthorized);
  }, [navigate]);

  // ── Login ─────────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const data = await authApi.login(email, password);
    // Backend returns { access_token, token_type, role, user_id, full_name }
    tokenStorage.set(data.access_token);
    setToken(data.access_token);

    let userObj = {
      id: data.user_id,
      role: data.role,
      full_name: data.full_name,
      email,
    };
    try {
      const me = await authApi.me();
      userObj = me;
    } catch {
      // fallback to login response fields
    }

    userStorage.set(userObj);
    setUser(userObj);

    // Redirect to role-specific dashboard
    const dashboard = ROLE_DASHBOARD[userObj.role] || '/dashboards';
    navigate(dashboard, { replace: true });

    return userObj;
  }, [navigate]);

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    tokenStorage.remove();
    userStorage.remove();
    setToken(null);
    setUser(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  // ── Register ──────────────────────────────────────────────────────────────
  // Accepts already-mapped payload: { full_name, email, phone, password, role }
  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    return data;
  }, []);

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!token && !!user,
    login,
    logout,
    register,
    dashboardPath: user ? (ROLE_DASHBOARD[user.role] || '/dashboards') : '/dashboards',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export default AuthContext;
