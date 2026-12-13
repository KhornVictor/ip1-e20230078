import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app.module';
import type { DatabaseConfig } from './config/database.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(PinoLogger));
  app.use(cookieParser());

  const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
    : true;

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  const logger = new Logger('Bootstrap');
  const url = await app.getUrl();
  const configService = app.get(ConfigService);
  const db = configService.get<DatabaseConfig>('database');

  logger.log(`Server running at ${url}`);
  logger.log(`API v1 base: ${url}/api/v1/{auth,public,user,member,admin,file}`);
  if (db) {
    logger.log(
      `Database connected: ${db.dialect}://${db.username}@${db.host}:${db.port}/${db.database}`,
    );
  }
}

void bootstrap();
