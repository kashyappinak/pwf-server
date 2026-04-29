import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { Logger, RequestMethod } from '@nestjs/common';
import 'dotenv/config';
import { DEFAULT_TIMEZONE, API_PREFIX, DEFAULT_PORT } from './constants';

// Set timezone for consistent date handling
process.env.TZ = process.env.TZ || DEFAULT_TIMEZONE;

// Initialize logger for application startup
const logger = new Logger('Bootstrap');

async function bootstrap() {
  // Create NestJS application instance
  const app = await NestFactory.create(AppModule);

  // Get configuration service
  const configService = app.get(ConfigService);

  // Configure CORS for frontend communication
  const frontendUrl = configService.get<string>('app.frontendUrl');
  const extraCorsOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigins = new Set(
    [frontendUrl, ...extraCorsOrigins].filter(Boolean) as string[],
  );

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ): void => {
      // Allow server-to-server requests and local tools that don't send Origin.
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`CORS blocked for origin: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    optionsSuccessStatus: 204,
  });

  // Set global API prefix
  const apiPrefix = configService.get<string>('app.apiPrefix') || API_PREFIX;
  // Keep a simple root health response at `/` (AppController) while prefixing all APIs.
  app.setGlobalPrefix(apiPrefix, {
    exclude: [
      { path: '', method: RequestMethod.GET },
      // allow GET /api to be a simple health response too
      { path: apiPrefix, method: RequestMethod.GET },
    ],
  });

  // Note: Validation is handled by ZodValidationPipe at controller level
  // No need for global ValidationPipe since we're using Zod schemas

  // IMPORTANT (Azure App Service/IIS): honor the port provided by the platform.
  // If we don't, the app may boot on 3000 and IIS will return 403/502 at the site URL.
  const platformPort =
    process.env.PORT && !Number.isNaN(Number(process.env.PORT))
      ? Number(process.env.PORT)
      : undefined;

  // Get port from configuration (fallback to default)
  const port =
    platformPort ?? configService.get<number>('app.port') ?? DEFAULT_PORT;

  try {
    // Start server on specified port
    await app.listen(port);
    logger.log(`🚀 Server running on port ${port}`);
    logger.log(`📡 API available at http://localhost:${port}/${apiPrefix}`);
    logger.log(`🌍 Environment: ${configService.get<string>('app.env')}`);
  } catch (error) {
    // Log error and exit on startup failure
    logger.error('❌ Failed to start server', error);
    process.exit(1);
  }
}

void bootstrap();
