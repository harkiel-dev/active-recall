import { createContext, useContext, useState } from 'react';
import { apiRequest, setStoredToken } from '../services/api';

const AuthContext = createContext(null);
const USER_KEY = 'ar_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem(USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  async function login(credentials) {
    const data = await apiRequest('/auth/login', { method: 'POST', body: credentials });
    setStoredToken(data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  async function signup(details) {
    const data = await apiRequest('/auth/signup', { method: 'POST', body: details });
    setStoredToken(data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  function logout() {
    setStoredToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }

  const value = { user, isAuthenticated: Boolean(user), login, signup, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}