import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { SeedService } from './seed.service.js';

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'error', 'warn'] });
await app.get(SeedService).run();
await app.close();
