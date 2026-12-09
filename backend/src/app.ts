import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'fs';
import path from 'path';
import { env } from './config/env';
import { generalApiLimiter } from './middleware/rateLimit';
import authRoutes from './routes/auth.routes';
import profileRoutes from './routes/profile.routes';
import foodsRoutes from './routes/foods.routes';
import diaryRoutes from './routes/diary.routes';
import weightRoutes from './routes/weight.routes';
import reportsRoutes from './routes/reports.routes';
import settingsRoutes from './routes/settings.routes';
import aiRoutes from './routes/ai.routes';

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', generalApiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'possumfit-backend' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/foods', foodsRoutes);
  app.use('/api/diary', diaryRoutes);
  app.use('/api/weight', weightRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/ai', aiRoutes);

  // Serve built React frontend in single-service production deployment
  const frontendDist = [
    path.resolve(process.cwd(), '../frontend/dist'),
    path.resolve(__dirname, '../../frontend/dist'),
  ].find((p) => fs.existsSync(path.join(p, 'index.html')));

  if (frontendDist) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('Unhandled error:', err.message);
      res.status(400).json({ error: err.message || 'เกิดข้อผิดพลาดภายในระบบ' });
    }
  );

  return app;
}
