import * as SecureStore from 'expo-secure-store';
import api from './api';

const TOKEN_KEY = 'katbox_admin_token_v1';
const USER_KEY = 'katbox_admin_user_v1';

export type AdminUser = {
  id?: string;
  _id?: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  isChef?: boolean;
  isAdmin: boolean;
  [key: string]: any;
};

/** Save any verified KatBox session; authorization is checked separately. */
export const saveSession = async (token: string, user: AdminUser) => {
  if (!token || !user) {
    throw new Error('A valid KatBox session is required.');
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
};

export const getToken = async (): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    console.warn('[Admin auth] Token read failed:', error);
    return null;
  }
};

export const getUser = async (): Promise<AdminUser | null> => {
  try {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn('[Admin auth] User read failed:', error);
    return null;
  }
};

export const removeToken = async () => {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
};

/** Refresh the user without treating a non-admin role as an invalid session. */
export const refreshUser = async (): Promise<AdminUser | null> => {
  const token = await getToken();
  if (!token) return null;

  try {
    const response = await api.get('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const user = response.data?.user || response.data?.data?.user || null;
    if (!user) return null;

    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
    return user as AdminUser;
  } catch (error: any) {
    const status = error?.response?.status;
    console.warn('[Admin auth] User refresh failed:', error?.message || error);

    // A 401 means the JWT is no longer accepted. Preserve the session on
    // network/server errors so a temporary outage cannot sign the user out.
    if (status === 401) {
      try {
        await removeToken();
      } catch (clearError) {
        console.warn('[Admin auth] Invalid session cleanup failed:', clearError);
      }
    }
    return null;
  }
};
