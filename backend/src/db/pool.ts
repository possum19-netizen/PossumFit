import { Pool, QueryResult, QueryResultRow } from 'pg';
import { env } from '../config/env';

export interface DbClient {
  query<T extends QueryResultRow = any>(text: string, params?: any[]): Promise<QueryResult<T>>;
}

let activePool: DbClient | null = null;

export function getDb(): DbClient {
  if (!activePool) {
    const needsSsl =
      env.DATABASE_URL.includes('neon.tech') ||
      env.DATABASE_URL.includes('supabase.co') ||
      env.DATABASE_URL.includes('sslmode=require') ||
      (env.NODE_ENV === 'production' && !env.DATABASE_URL.includes('localhost') && !env.DATABASE_URL.includes('postgres:5432'));

    activePool = new Pool({
      connectionString: env.DATABASE_URL,
      ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }
  return activePool;
}

export function setDbClient(client: DbClient): void {
  activePool = client;
}
