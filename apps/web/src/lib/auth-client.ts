import { createAuthClient } from 'better-auth/react';
import { API_BASE_URL } from '../services/api.js';

export const authClient = createAuthClient({
  baseURL:
    API_BASE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'),
  fetchOptions: {
    credentials: 'include',
  },
});

export const { useSession, signIn, signUp, signOut } = authClient;
