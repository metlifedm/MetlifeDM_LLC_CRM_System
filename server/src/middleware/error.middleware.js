import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export function notFoundHandler(request, response) {
  response.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Route ${request.method} ${request.originalUrl} was not found`,
    },
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, request, response, next) {
  logger.error({ err: error, method: request.method, path: request.originalUrl }, 'Request failed');

  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const isOperational = statusCode < 500;

  response.status(statusCode).json({
    success: false,
    error: {
      code: error.code || 'INTERNAL_SERVER_ERROR',
      message: isOperational ? error.message : 'An unexpected error occurred',
      ...(error.details && { details: error.details }),
      ...(env.isDevelopment && { stack: error.stack }),
    },
  });
}
