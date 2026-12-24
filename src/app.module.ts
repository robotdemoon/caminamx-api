import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ApplicationsModule } from './applications/applications.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { envSchema } from './config/env.validation.js';
import { EmailModule } from './email/email.module.js';
import { GuidesModule } from './guides/guides.module.js';
import { SiteContentModule } from './site-content/site-content.module.js';
import { UploadsModule } from './uploads/uploads.module.js';
import { SubscribersModule } from './subscribers/subscribers.module.js';
import { HealthController } from './health/health.controller.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { LeadsModule } from './leads/leads.module.js';
import { PostsModule } from './posts/posts.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { SeedModule } from './seed/seed.module.js';
import { ToursModule } from './tours/tours.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema, envFilePath: [`.env.${process.env.NODE_ENV ?? 'local'}`, '.env'] }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({ uri: c.getOrThrow<string>('MONGODB_URI') }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    IntegrationsModule,
    UsersModule,
    AuthModule,
    ToursModule,
    PostsModule,
    ReviewsModule,
    LeadsModule,
    ApplicationsModule,
    BookingsModule,
    EmailModule,
    GuidesModule,
    SubscribersModule,
    UploadsModule,
    SiteContentModule,
    SeedModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
