import 'dotenv/config';
import { z } from 'zod';

const booleanFromString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().trim().min(1).default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    API_PREFIX: z
      .string()
      .regex(/^\/api\/v\d+$/)
      .default('/api/v1'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TRUST_PROXY: z
      .union([z.literal('true'), z.literal('false'), z.coerce.number().int().min(0)])
      .default('false'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(3).max(100).default(20),
    PASSWORD_RESET_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(20).default(5),
    HTTP_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(5000).default(30000),
    HTTP_HEADERS_TIMEOUT_MS: z.coerce.number().int().min(5000).default(31000),
    HTTP_KEEP_ALIVE_TIMEOUT_MS: z.coerce.number().int().min(1000).default(5000),
    HTTP_MAX_REQUESTS_PER_SOCKET: z.coerce.number().int().min(10).default(1000),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
    MONGODB_MIN_POOL_SIZE: z.coerce.number().int().min(0).max(100).default(0),
    MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().min(1000).default(10000),
    MONGODB_AUTO_INDEX: booleanFromString,
    CLIENT_URL: z.url().default('http://localhost:5173'),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    JWT_ISSUER: z.string().min(1).default('metlifedm-crm-api'),
    JWT_AUDIENCE: z.string().min(1).default('metlifedm-crm'),
    INITIAL_CEO_SETUP_KEY: z.string().min(32),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
    LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
    LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    MAX_ACTIVE_SESSIONS: z.coerce.number().int().min(1).max(100).default(10),
    PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
    PASSWORD_RESET_COOLDOWN_MINUTES: z.coerce.number().int().min(1).max(30).default(2),
    COOKIE_DOMAIN: optionalString,
    COOKIE_SECURE: booleanFromString,
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,
    BREVO_API_KEY: optionalString,
    BREVO_SENDER_EMAIL: optionalString.pipe(z.email().optional()),
    BREVO_SENDER_NAME: z.string().default('MetlifeDM LLC'),
  })
  .superRefine((values, context) => {
    const allowedOrigins = values.CORS_ORIGINS.split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => {
        try {
          return new URL(value).origin;
        } catch {
          context.addIssue({
            code: 'custom',
            path: ['CORS_ORIGINS'],
            message: `Invalid CORS origin: ${value}`,
          });
          return value;
        }
      });
    if (!allowedOrigins.length) {
      context.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'At least one CORS origin is required',
      });
    }
    if (values.MONGODB_MIN_POOL_SIZE > values.MONGODB_MAX_POOL_SIZE) {
      context.addIssue({
        code: 'custom',
        path: ['MONGODB_MIN_POOL_SIZE'],
        message: 'MONGODB_MIN_POOL_SIZE cannot exceed MONGODB_MAX_POOL_SIZE',
      });
    }

    if (values.COOKIE_SAME_SITE === 'none' && !values.COOKIE_SECURE) {
      context.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is none',
      });
    }

    if (values.JWT_ACCESS_SECRET === values.JWT_REFRESH_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT refresh and access secrets must be different',
      });
    }

    if (values.HTTP_HEADERS_TIMEOUT_MS <= values.HTTP_KEEP_ALIVE_TIMEOUT_MS) {
      context.addIssue({
        code: 'custom',
        path: ['HTTP_HEADERS_TIMEOUT_MS'],
        message: 'HTTP_HEADERS_TIMEOUT_MS must exceed HTTP_KEEP_ALIVE_TIMEOUT_MS',
      });
    }

    if (values.NODE_ENV === 'production' && !values.COOKIE_SECURE) {
      context.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production',
      });
    }

    if (values.NODE_ENV === 'production') {
      if (!values.CLIENT_URL.startsWith('https://')) {
        context.addIssue({
          code: 'custom',
          path: ['CLIENT_URL'],
          message: 'CLIENT_URL must use HTTPS in production',
        });
      }
      const insecureSecret = [
        values.JWT_ACCESS_SECRET,
        values.JWT_REFRESH_SECRET,
        values.INITIAL_CEO_SETUP_KEY,
      ].some((value) => /^(<|replace|test|change|example|development)/i.test(value));
      if (insecureSecret) {
        context.addIssue({
          code: 'custom',
          path: ['JWT_ACCESS_SECRET'],
          message: 'Production secrets cannot use example or test values',
        });
      }
      if (values.MONGODB_URI.includes('<')) {
        context.addIssue({
          code: 'custom',
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI still contains deployment placeholders',
        });
      }
      if (values.TRUST_PROXY === 'false' || values.TRUST_PROXY === 'true') {
        context.addIssue({
          code: 'custom',
          path: ['TRUST_PROXY'],
          message: 'TRUST_PROXY must be a numeric production reverse-proxy hop count',
        });
      }
      const clientOrigin = new URL(values.CLIENT_URL).origin;
      if (!allowedOrigins.includes(clientOrigin)) {
        context.addIssue({
          code: 'custom',
          path: ['CORS_ORIGINS'],
          message: 'CORS_ORIGINS must include the production CLIENT_URL origin',
        });
      }
      const missingCloudinary = [
        values.CLOUDINARY_CLOUD_NAME,
        values.CLOUDINARY_API_KEY,
        values.CLOUDINARY_API_SECRET,
      ].some((value) => !value || value.startsWith('<'));
      if (missingCloudinary) {
        context.addIssue({
          code: 'custom',
          path: ['CLOUDINARY_CLOUD_NAME'],
          message: 'Cloudinary credentials are required in production',
        });
      }
      if (
        !values.BREVO_API_KEY ||
        values.BREVO_API_KEY.startsWith('<') ||
        !values.BREVO_SENDER_EMAIL
      ) {
        context.addIssue({
          code: 'custom',
          path: ['BREVO_API_KEY'],
          message: 'Brevo credentials are required for production password recovery',
        });
      }
    }
  });

export function parseEnvironment(environment) {
  const renderRuntime = environment.RENDER === 'true' || Boolean(environment.RENDER_SERVICE_ID);
  const normalizedEnvironment =
    renderRuntime && environment.NODE_ENV !== 'test'
      ? { ...environment, NODE_ENV: 'production' }
      : environment;
  const parsed = envSchema.safeParse(normalizedEnvironment);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`);
    throw new Error(`Invalid environment configuration:\n- ${issues.join('\n- ')}`);
  }
  return parsed.data;
}

const values = parseEnvironment(process.env);

export const env = Object.freeze({
  nodeEnv: values.NODE_ENV,
  isDevelopment: values.NODE_ENV === 'development',
  isProduction: values.NODE_ENV === 'production',
  host: values.HOST,
  port: values.PORT,
  apiPrefix: values.API_PREFIX,
  logLevel: values.LOG_LEVEL,
  trustProxy:
    values.TRUST_PROXY === 'true'
      ? true
      : values.TRUST_PROXY === 'false'
        ? false
        : values.TRUST_PROXY,
  rateLimit: {
    windowMs: values.RATE_LIMIT_WINDOW_MS,
    max: values.RATE_LIMIT_MAX,
    authMax: values.AUTH_RATE_LIMIT_MAX,
    passwordResetMax: values.PASSWORD_RESET_RATE_LIMIT_MAX,
  },
  http: {
    requestTimeoutMs: values.HTTP_REQUEST_TIMEOUT_MS,
    headersTimeoutMs: values.HTTP_HEADERS_TIMEOUT_MS,
    keepAliveTimeoutMs: values.HTTP_KEEP_ALIVE_TIMEOUT_MS,
    maxRequestsPerSocket: values.HTTP_MAX_REQUESTS_PER_SOCKET,
    shutdownTimeoutMs: values.SHUTDOWN_TIMEOUT_MS,
  },
  mongo: {
    uri: values.MONGODB_URI,
    maxPoolSize: values.MONGODB_MAX_POOL_SIZE,
    minPoolSize: values.MONGODB_MIN_POOL_SIZE,
    serverSelectionTimeoutMS: values.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
    autoIndex: values.MONGODB_AUTO_INDEX,
  },
  clientUrl: values.CLIENT_URL,
  corsOrigins: values.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => new URL(origin).origin),
  auth: {
    accessSecret: values.JWT_ACCESS_SECRET,
    refreshSecret: values.JWT_REFRESH_SECRET,
    accessExpiresIn: values.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: values.JWT_REFRESH_EXPIRES_IN,
    issuer: values.JWT_ISSUER,
    audience: values.JWT_AUDIENCE,
    initialCeoSetupKey: values.INITIAL_CEO_SETUP_KEY,
    bcryptRounds: values.BCRYPT_ROUNDS,
    loginMaxAttempts: values.LOGIN_MAX_ATTEMPTS,
    loginLockMinutes: values.LOGIN_LOCK_MINUTES,
    maxActiveSessions: values.MAX_ACTIVE_SESSIONS,
    passwordResetExpiresMinutes: values.PASSWORD_RESET_EXPIRES_MINUTES,
    passwordResetCooldownMinutes: values.PASSWORD_RESET_COOLDOWN_MINUTES,
  },
  cookie: {
    domain: values.COOKIE_DOMAIN,
    secure: values.COOKIE_SECURE,
    sameSite: values.COOKIE_SAME_SITE,
  },
  cloudinary: {
    cloudName: values.CLOUDINARY_CLOUD_NAME,
    apiKey: values.CLOUDINARY_API_KEY,
    apiSecret: values.CLOUDINARY_API_SECRET,
  },
  brevo: {
    apiKey: values.BREVO_API_KEY,
    senderEmail: values.BREVO_SENDER_EMAIL,
    senderName: values.BREVO_SENDER_NAME,
  },
});
