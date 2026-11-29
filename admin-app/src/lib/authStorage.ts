import * as SecureStore from 'expo-secure-store';
import api from './api';

const TOKEN_KEY = 'katbox_admin_token_v1';
const USER_KEY = 'katbox_admin_user_v1';

export type AdminUser = {
  id?: string; _id?: string; name: string; phone?: string; email?: string;
  address?: string; isChef?: boolean; isAdmin: boolean; [key: string]: any;
};

export const saveSession = async (token: string, user: AdminUser) => {
  if (!token || user?.isAdmin !== true) throw new Error('A verified Admin session is required.');
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
};
export const getToken = async (): Promise<string | null> => {
  try { return await SecureStore.getItemAsync(TOKEN_KEY); } catch { return null; }
};
export const getUser = async (): Promise<AdminUser | null> => {
  try { const raw = await SecureStore.getItemAsync(USER_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
};
export const removeToken = async () => {
  await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(USER_KEY)]);
};
export const refreshUser = async (): Promise<AdminUser | null> => {
  const token = await getToken();
  if (!token) return null;
  try {
    const response = await api.get('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    const user = response.data?.user || response.data?.data?.user || null;
    if (!user || user.isAdmin !== true) { await removeToken(); return null; }
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
    return user;
  } catch (error) { console.warn('[Admin auth] User refresh failed:', error); return null; }
};
