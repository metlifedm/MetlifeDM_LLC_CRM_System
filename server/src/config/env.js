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

    if (values.NODE_ENV === 'production' && !values.COOKIE_SECURE) {
      context.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`);
  throw new Error(`Invalid environment configuration:\n- ${issues.join('\n- ')}`);
}

const values = parsed.data;

export const env = Object.freeze({
  nodeEnv: values.NODE_ENV,
  isDevelopment: values.NODE_ENV === 'development',
  isProduction: values.NODE_ENV === 'production',
  port: values.PORT,
  apiPrefix: values.API_PREFIX,
  logLevel: values.LOG_LEVEL,
  trustProxy:
    values.TRUST_PROXY === 'true'
      ? true
      : values.TRUST_PROXY === 'false'
        ? false
        : values.TRUST_PROXY,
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
    .filter(Boolean),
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
