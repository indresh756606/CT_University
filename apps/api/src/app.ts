import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import { requestContextMiddleware } from './middleware/auth.middleware.js';
import { authRouter } from './routes/auth.routes.js';
import { academicRouter } from './routes/admin-academic.routes.js';
import { importsRouter } from './routes/imports.routes.js';
import { studentsPhotosRouter } from './routes/students-photos.routes.js';
import { governanceRouter } from './routes/governance.routes.js';
import { publicRouter } from './routes/public.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.appOrigin,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(requestContextMiddleware);

  app.get('/api/v1/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: 'ok',
        service: 'ctu-admit-card-api',
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({ status: 'degraded' });
    }
  });

  app.use('/api/v1/public', publicRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', academicRouter);
  app.use('/api/v1/imports', importsRouter);
  app.use('/api/v1', studentsPhotosRouter);
  app.use('/api/v1', governanceRouter);

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    console.error('[API_ERROR]', {
      requestId: req.requestId,
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred.',
        requestId: req.requestId,
      },
    });
  });

  return app;
}
