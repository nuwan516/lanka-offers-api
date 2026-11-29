import express, { Express } from 'express';
import cors from 'cors';
import { config } from '../config/env';
import { correlationIdMiddleware } from '../shared/middleware/correlation-id';
import { errorHandler, AppError } from '../shared/middleware/error-handler';
import { registerApiRoutes } from './register-api-routes';

export function createApp(): Express {
  const app = express();

  // 1. Core middleware
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow mobile clients or curl (origin === undefined)
        if (!origin || config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true); // Permissive for public consumer endpoints
        }
      },
      // POST allowed only for device registration + notification read receipts
      methods: ['GET', 'HEAD', 'OPTIONS', 'POST'],
    })
  );
  app.use(express.json({ limit: '64kb' }));
  app.use(correlationIdMiddleware);

  // 2. Public API route modules
  registerApiRoutes(app);

  // 3. Fallback for unhandled routes
  app.use('*', (req, _res, next) => {
    next(new AppError(`Endpoint not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
  });

  // 4. Central error handler
  app.use(errorHandler);

  return app;
}
