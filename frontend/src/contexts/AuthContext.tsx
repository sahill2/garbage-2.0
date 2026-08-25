import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '../types/types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; role?: UserRole; phone?: string; address?: string }) => Promise<any>;
  verifyEmail: (email: string, otp: string) => Promise<any>;
  resendOtp: (email: string) => Promise<any>;
  logout: () => void;
  loginAsDemo: (role: UserRole) => Promise<void>;
  updateProfile: (data: { name?: string; phone?: string; address?: string; profilePhoto?: string; assignedVehicleId?: string }) => Promise<void>;
  refreshUser: () => Promise<void>;
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_CREDENTIALS: Record<UserRole, { email: string; password: string }> = {
  CITIZEN: { email: 'citizen1@gmail.com', password: 'password123' },
  ADMIN: { email: 'admin@ecoroute.gov.in', password: 'password123' },
  DRIVER: { email: 'driver1@ecoroute.gov.in', password: 'password123' }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('ecoroute_user');
    if (saved) {
      try { return JSON.parse(saved); } catch { return null; }
    }
    return null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('ecoroute_token'));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync token and user metadata to localStorage
  useEffect(() => {
    if (token) {
      localStorage.setItem('ecoroute_token', token);
    } else {
      localStorage.removeItem('ecoroute_token');
    }
    if (user) {
      localStorage.setItem('ecoroute_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('ecoroute_user');
    }
  }, [user, token]);

  // Fetch current user details on mount to validate token
  useEffect(() => {
    const validateSession = async () => {
      const storedToken = localStorage.getItem('ecoroute_token');
      if (storedToken) {
        try {
          const res = await api.get('/auth/me');
          if (res.data && res.data.success) {
            setUser(res.data.user);
            setToken(storedToken);
          } else {
            // Token invalid or session expired
            setUser(null);
            setToken(null);
          }
        } catch (e) {
          console.warn('Session validation failed. Clearing session.');
          setUser(null);
          setToken(null);
        }
      }
      setIsLoading(false);
    };

    validateSession();
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const normalizedEmail = email.toLowerCase().trim();
      const res = await api.post('/auth/login', { email: normalizedEmail, password });
      
      if (res.data && res.data.success) {
        setToken(res.data.token);
        setUser(res.data.user);
      } else {
        throw new Error(res.data.message || 'Login failed');
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || 'Authentication failed. Please check credentials.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: { name: string; email: string; password: string; role?: UserRole; phone?: string; address?: string }): Promise<any> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/register', data);
      
      if (res.data && res.data.success) {
        if (res.data.otpRequired) {
          return res.data;
        } else {
          setToken(res.data.token);
          setUser(res.data.user);
          return res.data;
        }
      } else {
        throw new Error(res.data.message || 'Registration failed');
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || 'Registration failed.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const verifyEmail = async (email: string, otp: string): Promise<any> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/verify-email', { email, otp });
      if (res.data && res.data.success) {
        setToken(res.data.token);
        setUser(res.data.user);
        return res.data;
      } else {
        throw new Error(res.data.message || 'Verification failed');
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || 'Verification failed.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const resendOtp = async (email: string): Promise<any> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/resend-otp', { email });
      if (res.data && res.data.success) {
        return res.data;
      } else {
        throw new Error(res.data.message || 'Failed to resend code');
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || 'Failed to resend code.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const loginAsDemo = async (role: UserRole) => {
    const creds = DEMO_CREDENTIALS[role];
    if (!creds) {
      setError('Invalid demo role');
      return;
    }
    await login(creds.email, creds.password);
  };

  const updateProfile = async (data: { name?: string; phone?: string; address?: string; profilePhoto?: string; assignedVehicleId?: string }) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.put('/auth/profile', data);
      if (res.data && res.data.success) {
        setUser(res.data.user);
      } else {
        throw new Error(res.data.message || 'Profile update failed');
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || 'Profile update failed.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data && res.data.success) {
        setUser(res.data.user);
      }
    } catch (e) {
      console.warn('Failed to refresh user profile:', e);
    }
  };

  const logout = async () => {
    setError(null);
    try {
      // Best-effort logout to server, then clear locally
      await api.post('/auth/logout').catch(() => {});
    } finally {
      setUser(null);
      setToken(null);
      localStorage.removeItem('ecoroute_token');
      localStorage.removeItem('ecoroute_user');
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isAuthenticated: !!user && !!token,
      isLoading,
      login,
      register,
      verifyEmail,
      resendOtp,
      logout,
      loginAsDemo,
      updateProfile,
      refreshUser,
      error,
      clearError
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
