import { AppError } from '../utils/app-error.js';

export function validate(schema) {
  return function validationMiddleware(request, response, next) {
    const result = schema.safeParse({
      body: request.body,
      params: request.params,
      query: request.query,
    });

    if (!result.success) {
      const details = result.error.issues.map(({ path, message }) => ({
        field: path.slice(1).join('.'),
        message,
      }));
      return next(
        new AppError('Request validation failed', {
          statusCode: 422,
          code: 'VALIDATION_ERROR',
          details,
        }),
      );
    }

    if (result.data.body) request.body = result.data.body;
    if (result.data.params) request.params = result.data.params;
    if (result.data.query) request.validatedQuery = result.data.query;
    return next();
  };
}
