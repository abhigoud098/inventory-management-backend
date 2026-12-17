const { existsSync } = require('node:fs');

// Docker containers use service names and internal ports from .env.
if (!existsSync('/.dockerenv')) {
  require('dotenv').config({ quiet: true });
  const env = process.env;
  for (const [key, service, port] of [
    ['DATABASE_URL', 'postgres', env.POSTGRES_PORT],
    ['REDIS_URI', 'redis', env.REDIS_PORT],
    ['MONGO_URI', 'mongo', env.MONGO_PORT],
  ]) {
    if (!env[key]) continue;
    const url = new URL(env[key]);
    if (url.hostname !== service) continue;
    url.hostname = '127.0.0.1';
    if (port) url.port = port;
    env[key] = url.href;
  }

  // Keep the local watcher separate from the Compose app.
  if (env.PORT === '9001') {
    env.PORT = '9002';
    env.SERVER_URL = env.SERVER_URL?.replace('localhost:9001', 'localhost:9002') || 'http://localhost:9002';
  }
  if (env.METRICS_PORT === '8080') env.METRICS_PORT = '8081';
}
