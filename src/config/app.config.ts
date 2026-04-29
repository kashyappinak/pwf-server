import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  name: process.env.APP_NAME || 'Pinak Work Force',
  version: process.env.APP_VERSION || '1.0.0',
  port: parseInt(process.env.PORT || '5000', 10),
  env: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  timezone: process.env.TZ || 'UTC',
  apiPrefix: process.env.API_PREFIX || 'api',
}));
