import { io } from 'socket.io-client';
import { getBaseUrl } from './api';
import { getToken } from './authStorage';
import { subscribeAuth } from './authEvents';

export const socket = io(getBaseUrl(), { transports: ['websocket'], autoConnect: false });
let connectVersion = 0;
const syncSocket = async () => {
  const version = ++connectVersion;
  const token = await getToken();
  if (version !== connectVersion) return;
  if (!token) { socket.disconnect(); return; }
  socket.auth = { token, appId: 'com.katbox.admin' };
  if (!socket.connected) socket.connect();
};
void syncSocket();
subscribeAuth(() => { void syncSocket(); });
