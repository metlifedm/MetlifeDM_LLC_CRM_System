import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import {
  assignRequestId,
  enforceTrustedOrigin,
  preventSensitiveCaching,
  rejectUnsafeInput,
} from './middleware/security.middleware.js';
import { authRouter } from './routes/auth.routes.js';
import { clientRouter } from './routes/client.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { departmentRouter } from './routes/department.routes.js';
import { employeeRouter } from './routes/employee.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { leadRouter } from './routes/lead.routes.js';
import { projectRouter } from './routes/project.routes.js';
import { userRouter } from './routes/user.routes.js';
import { teamRouter } from './routes/team.routes.js';
import { taskRouter } from './routes/task.routes.js';
import { attendanceRouter } from './routes/attendance.routes.js';
import { leaveRouter } from './routes/leave.routes.js';
import { communicationRouter } from './routes/communication.routes.js';
import { notificationRouter } from './routes/notification.routes.js';
import { financeRouter } from './routes/finance.routes.js';
import { documentRouter } from './routes/document.routes.js';
import { reportRouter } from './routes/report.routes.js';

function validateOrigin(origin, callback) {
  if (!origin || env.corsOrigins.includes(origin)) {
    callback(null, true);
    return;
  }

  const error = new Error('Origin is not allowed by CORS');
  error.statusCode = 403;
  error.code = 'CORS_ORIGIN_DENIED';
  callback(error);
}

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy);

  app.use(assignRequestId);
  app.use(pinoHttp({ logger, genReqId: (request) => request.id }));
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          formAction: ["'none'"],
        },
      },
      strictTransportSecurity: env.isProduction
        ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
        : false,
      referrerPolicy: { policy: 'no-referrer' },
      xFrameOptions: { action: 'deny' },
    }),
  );
  app.use(preventSensitiveCaching);
  app.use(enforceTrustedOrigin);
  app.use(
    cors({
      origin: validateOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-File-Name'],
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(rejectUnsafeInput);
  app.use(
    rateLimit({
      windowMs: env.rateLimit.windowMs,
      limit: env.isProduction ? env.rateLimit.max : Math.max(env.rateLimit.max, 1_000),
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
        },
      },
    }),
  );

  app.get('/', (request, response) => {
    response.status(200).json({
      success: true,
      data: {
        service: 'MetlifeDM CRM API',
        version: 'v1',
        health: `${env.apiPrefix}/health`,
      },
    });
  });
  app.use(`${env.apiPrefix}/health`, healthRouter);
  app.use(`${env.apiPrefix}/auth`, authRouter);
  app.use(`${env.apiPrefix}/dashboard`, dashboardRouter);
  app.use(`${env.apiPrefix}/employees`, employeeRouter);
  app.use(`${env.apiPrefix}/departments`, departmentRouter);
  app.use(`${env.apiPrefix}/teams`, teamRouter);
  app.use(`${env.apiPrefix}/leads`, leadRouter);
  app.use(`${env.apiPrefix}/clients`, clientRouter);
  app.use(`${env.apiPrefix}/projects`, projectRouter);
  app.use(`${env.apiPrefix}/tasks`, taskRouter);
  app.use(`${env.apiPrefix}/attendance`, attendanceRouter);
  app.use(`${env.apiPrefix}/leave`, leaveRouter);
  app.use(`${env.apiPrefix}/communication`, communicationRouter);
  app.use(`${env.apiPrefix}/notifications`, notificationRouter);
  app.use(`${env.apiPrefix}/finance`, financeRouter);
  app.use(`${env.apiPrefix}/documents`, documentRouter);
  app.use(`${env.apiPrefix}/reports`, reportRouter);
  app.use(`${env.apiPrefix}/users`, userRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
