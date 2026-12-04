import { loadEnv, defineConfig } from '@medusajs/framework/utils';

loadEnv(process.env.NODE_ENV || 'development', process.cwd());

const isProduction = process.env.NODE_ENV === 'production';
const localSecret = 'ascent-local-development-secret-change-before-deploy';

function requiredSecret(name: 'JWT_SECRET' | 'COOKIE_SECRET') {
  const value = process.env[name];
  if (value) return value;
  if (isProduction) {
    throw new Error(`${name} must be configured in production.`);
  }
  return localSecret;
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS ?? 'http://localhost:3001',
      adminCors: process.env.ADMIN_CORS ?? 'http://localhost:9000',
      authCors: process.env.AUTH_CORS ?? 'http://localhost:3001,http://localhost:9000',
      jwtSecret: requiredSecret('JWT_SECRET'),
      cookieSecret: requiredSecret('COOKIE_SECRET'),
    },
  },
});
