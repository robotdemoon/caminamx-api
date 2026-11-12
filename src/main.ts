import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'node:path';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { TransformInterceptor } from './common/transform.interceptor.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true }) // rawBody: la firma del webhook de Stripe se verifica con el cuerpo crudo;
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  app.setGlobalPrefix('api/v1');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // Fotos y videos subidos desde Camina OS (fuera de /api/v1)
  app.useStaticAssets(resolve(config.get<string>('UPLOADS_DIR', './uploads')), { prefix: '/uploads/', maxAge: '30d', immutable: true, index: false, setHeaders: (res) => { res.setHeader('X-Content-Type-Options', 'nosniff'); } });
  const origin = config.get<string>('CORS_ORIGIN', '*');
  app.enableCors({ origin: origin === '*' ? '*' : origin.split(',').map((o) => o.trim()), credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  if (config.get<boolean>('SWAGGER_ENABLED', true)) {
    const doc = new DocumentBuilder().setTitle('Camina México API').setVersion('0.1').addBearerAuth().build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, doc));
  }

  const port = config.get<number>('PORT', 4000);
  await app.listen(port);
  logger.log(`API en http://localhost:${port}/api/v1 (docs en /docs)`);
}
await bootstrap();
