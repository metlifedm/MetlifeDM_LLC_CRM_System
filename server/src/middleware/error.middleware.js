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
  const duplicate = error?.code === 11000;
  const invalidJson = error instanceof SyntaxError && error.type === 'entity.parse.failed';
  const mongooseValidation = error?.name === 'ValidationError';
  const invalidObjectId = error?.name === 'CastError';
  const suppliedStatus = Number(error.statusCode ?? error.status);
  const statusCode = duplicate
    ? 409
    : invalidJson || invalidObjectId
      ? 400
      : mongooseValidation
        ? 422
        : Number.isInteger(suppliedStatus) && suppliedStatus >= 400 && suppliedStatus <= 599
          ? suppliedStatus
          : 500;
  const isOperational = statusCode < 500;
  const code = duplicate
    ? 'DUPLICATE_RESOURCE'
    : invalidJson
      ? 'INVALID_JSON'
      : invalidObjectId
        ? 'INVALID_RESOURCE_ID'
        : mongooseValidation
          ? 'MODEL_VALIDATION_FAILED'
          : error.code || 'INTERNAL_SERVER_ERROR';
  const log = statusCode >= 500 ? logger.error.bind(logger) : logger.warn.bind(logger);
  const message = duplicate
    ? 'A record with that unique value already exists'
    : invalidJson
      ? 'Request body contains malformed JSON'
      : invalidObjectId
        ? 'A resource identifier is invalid'
        : mongooseValidation
          ? 'Request data failed model validation'
          : isOperational
            ? error.message
            : 'An unexpected error occurred';
  log(
    {
      err: error,
      requestId: request.id,
      method: request.method,
      path: request.originalUrl,
      statusCode,
    },
    'Request failed',
  );

  response.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      requestId: request.id,
      ...(error.details && { details: error.details }),
      ...(env.isDevelopment && { stack: error.stack }),
    },
  });
}
