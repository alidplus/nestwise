export interface AppEnv {
  databaseUrl: string;
  sessionSecret: string;
  port: number;
}

export function validateEnv(source: Record<string, unknown>): AppEnv {
  const databaseUrl = source.DATABASE_URL;
  const sessionSecret = source.SESSION_SECRET;
  if (typeof databaseUrl !== 'string' || databaseUrl.length === 0) {
    throw new Error('DATABASE_URL is required');
  }
  if (typeof sessionSecret !== 'string' || sessionSecret.length < 16) {
    throw new Error('SESSION_SECRET must be at least 16 characters');
  }
  const rawPort = source.PORT ?? 3000;
  const port = typeof rawPort === 'number' ? rawPort : Number(rawPort);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('PORT is invalid');
  }
  return { databaseUrl, sessionSecret, port };
}
