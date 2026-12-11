import { Router } from 'express';
import { getDatabaseStatus } from '../config/database.js';

export const healthRouter = Router();

healthRouter.get('/', (request, response) => {
  const database = getDatabaseStatus();
  const ready = database === 'connected';

  response.status(ready ? 200 : 503).json({
    success: ready,
    data: {
      service: 'metlifedm-crm-api',
      status: ready ? 'ready' : 'not_ready',
      database,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

healthRouter.get('/live', (request, response) => {
  response.status(200).json({
    success: true,
    data: {
      service: 'metlifedm-crm-api',
      status: 'alive',
      timestamp: new Date().toISOString(),
    },
  });
});
