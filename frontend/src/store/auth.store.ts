import { create } from 'zustand';
import { jwtDecode } from 'jwt-decode';

export interface AuthUser {
  id: string;
  email: string;
  role: 'ADMIN' | 'CLEARING_STAFF' | 'TRANSPORT_STAFF' | 'FINANCE_STAFF' | 'CUSTOMER';
  tenantId: string;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  setAuth: (token: string) => void;
  clearAuth: () => void;
  init: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  setAuth: (token: string) => {
    try {
      const decoded: any = jwtDecode(token);
      const user: AuthUser = {
        id: decoded.userId,
        email: decoded.email || '', // Email might be missing from token
        role: decoded.role,
        tenantId: decoded.tenantId,
      };
      localStorage.setItem('erp_token', token);
      set({ token, user });
    } catch (error) {
      console.error('Invalid token', error);
      localStorage.removeItem('erp_token');
      set({ token: null, user: null });
    }
  },
  clearAuth: () => {
    localStorage.removeItem('erp_token');
    set({ token: null, user: null });
  },
  init: () => {
    const token = localStorage.getItem('erp_token');
    if (token) {
      try {
        const decoded: any = jwtDecode(token);
        const user: AuthUser = {
          id: decoded.userId,
          email: decoded.email || '',
          role: decoded.role,
          tenantId: decoded.tenantId,
        };
        set({ token, user });
      } catch (error) {
        localStorage.removeItem('erp_token');
        set({ token: null, user: null }