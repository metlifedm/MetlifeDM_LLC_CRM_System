import { Server } from 'socket.io';
import { USER_STATUSES } from '../constants/auth.constants.js';
import { env } from '../config/env.js';
import { Conversation } from '../models/conversation.model.js';
import { User } from '../models/user.model.js';
import { verifyAccessToken } from './token.service.js';

let io;
const onlineSockets = new Map();

function isRealtimeOriginAllowed(origin) {
  return !origin || env.corsOrigins.includes(origin);
}

export function configureSocketServer(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
    maxHttpBufferSize: 100_000,
    allowRequest: (request, callback) =>
      callback(null, isRealtimeOriginAllowed(request.headers.origin)),
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = verifyAccessToken(token);
      const user = await User.findOne({
        _id: payload.sub,
        status: USER_STATUSES.ACTIVE,
        archivedAt: null,
      }).select('+authVersion');
      if (!user || user.authVersion !== payload.av) return next(new Error('SESSION_REVOKED'));
      socket.data.user = user;
      socket.data.tokenExpiresAt = payload.exp * 1000;
      return next();
    } catch {
      return next(new Error('AUTHENTICATION_REQUIRED'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.data.user._id.toString();
    socket.join(`user:${userId}`);
    let conversationIds;
    try {
      conversationIds = await Conversation.find({
        'participants.user': socket.data.user._id,
        archivedAt: null,
      }).distinct('_id');
    } catch {
      socket.disconnect(true);
      return;
    }
    conversationIds.forEach((id) => socket.join(`conversation:${id}`));

    const count = (onlineSockets.get(userId) ?? 0) + 1;
    onlineSockets.set(userId, count);
    if (count === 1) io.emit('presence:update', { userId, online: true });
    socket.emit('presence:snapshot', { userIds: [...onlineSockets.keys()] });
    socket.on('presence:get', (acknowledge = () => undefined) => {
      acknowledge({ userIds: [...onlineSockets.keys()] });
    });

    const expiryTimer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, socket.data.tokenExpiresAt - Date.now()),
    );

    socket.on('conversation:join', async (conversationId, acknowledge = () => undefined) => {
      try {
        const allowed = await Conversation.exists({
          _id: conversationId,
          'participants.user': socket.data.user._id,
          archivedAt: null,
        });
        if (!allowed) return acknowledge({ success: false, code: 'RESOURCE_ACCESS_DENIED' });
        socket.join(`conversation:${conversationId}`);
        return acknowledge({ success: true });
      } catch {
        return acknowledge({ success: false, code: 'REALTIME_UNAVAILABLE' });
      }
    });

    socket.on('disconnect', () => {
      clearTimeout(expiryTimer);
      const remaining = Math.max(0, (onlineSockets.get(userId) ?? 1) - 1);
      if (remaining) onlineSockets.set(userId, remaining);
      else {
        onlineSockets.delete(userId);
        io?.emit('presence:update', { userId, online: false });
      }
    });
  });

  return io;
}

export function emitToUser(userId, event, payload) {
  io?.to(`user:${userId}`).emit(event, payload);
}

export function emitToConversation(conversationId, event, payload) {
  io?.to(`conversation:${conversationId}`).emit(event, payload);
}

export function joinUserToConversation(userId, conversationId) {
  io?.in(`user:${userId}`).socketsJoin(`conversation:${conversationId}`);
}

export async function closeSocketServer() {
  if (!io) return;
  await new Promise((resolve) => io.close(resolve));
  io = undefined;
  onlineSockets.clear();
}

export const socketInternals = { isRealtimeOriginAllowed };
