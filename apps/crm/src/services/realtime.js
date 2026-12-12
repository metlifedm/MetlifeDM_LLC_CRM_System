import { io } from 'socket.io-client';
import { clientEnv } from '../config/env.js';
import { getAccessToken, subscribeAccessToken } from './api-client.js';

let socket;
let unsubscribeToken;

function socketOrigin() {
  return new URL(clientEnv.apiBaseUrl, window.location.origin).origin;
}

export function connectRealtime() {
  if (!socket) {
    socket = io(socketOrigin(), {
      autoConnect: false,
      auth: { token: getAccessToken() },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelayMax: 5_000,
    });
    unsubscribeToken = subscribeAccessToken((token) => {
      socket.auth = { token };
      if (!token) socket.disconnect();
      else {
        socket.disconnect();
        socket.connect();
      }
    });
  }
  const token = getAccessToken();
  if (token && !socket.connected) {
    socket.auth = { token };
    socket.connect();
  }
  return socket;
}

export function disconnectRealtime() {
  socket?.disconnect();
  unsubscribeToken?.();
  unsubscribeToken = undefined;
  socket = undefined;
}

export function getRealtimeSocket() {
  return socket ?? connectRealtime();
}
