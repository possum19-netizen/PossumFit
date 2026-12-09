import { createApp } from './app';
import { env } from './config/env';
import { runMigrations } from './db/migrate';
import { runSeeds } from './db/seed';

async function bootstrap() {
  await runMigrations();
  await runSeeds();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`PossumFit Backend running on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
