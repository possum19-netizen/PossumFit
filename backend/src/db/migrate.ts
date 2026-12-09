import fs from 'fs';
import path from 'path';
import { getDb } from './pool';

export async function runMigrations(): Promise<void> {
  const db = getDb();
  const localDir = path.join(__dirname, 'migrations');
  const fallbackDir = path.join(process.cwd(), 'src', 'db', 'migrations');
  const migrationsDir = fs.existsSync(localDir) ? localDir : fallbackDir;
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    await db.query(sql);
    await db.query(
      'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
      [file]
    );
    console.log(`Applied migration: ${file}`);
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Migrations completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
