import { createServer } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closeSocketServer, configureSocketServer } from './services/socket.service.js';

let httpServer;
let shuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown started');

  const forceExitTimer = setTimeout(() => {
    logger.fatal('Graceful shutdown timed out');
    process.exit(1);
  }, env.http.shutdownTimeoutMs);
  forceExitTimer.unref();

  try {
    if (httpServer) {
      await closeSocketServer();
      if (httpServer.listening)
        await new Promise((resolve, reject) => {
          httpServer.close((error) => (error ? reject(error) : resolve()));
        });
    }
    await disconnectDatabase();
    logger.info('Graceful shutdown completed');
    process.exit(exitCode);
  } catch (error) {
    logger.error({ err: error }, 'Graceful shutdown failed');
    process.exit(1);
  }
}

async function startServer() {
  try {
    await connectDatabase();

    const app = createApp();
    httpServer = createServer(app);
    configureSocketServer(httpServer);
    httpServer.requestTimeout = env.http.requestTimeoutMs;
    httpServer.headersTimeout = env.http.headersTimeoutMs;
    httpServer.keepAliveTimeout = env.http.keepAliveTimeoutMs;
    httpServer.maxRequestsPerSocket = env.http.maxRequestsPerSocket;

    httpServer.listen(env.port, env.host, () => {
      logger.info(
        { host: env.host, port: env.port, apiPrefix: env.apiPrefix },
        'API server is listening',
      );
    });
  } catch (error) {
    logger.fatal({ err: error }, 'API server failed to start');
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  shutdown('uncaughtException', 1);
});
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  shutdown('unhandledRejection', 1);
});

startServer();
