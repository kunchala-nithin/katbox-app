import axios, { AxiosHeaders } from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { getToken } from './authStorage';

const LOCAL_IP = '192.168.29.185';
export const getBaseUrl = () => process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'android' ? `http://${LOCAL_IP}:4000` : Constants.executionEnvironment === 'storeClient' ? `http://${LOCAL_IP}:4000` : 'http://localhost:4000');
const api = axios.create({ baseURL: getBaseUrl(), timeout: 25000 });
api.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (!config.headers) config.headers = new AxiosHeaders();
  if (token && !config.headers.get('Authorization')) config.headers.set('Authorization', `Bearer ${token}`);
  if (!(config.data instanceof FormData) && !config.headers.get('Content-Type')) config.headers.set('Content-Type', 'application/json');
  return config;
});
export default api;
