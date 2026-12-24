import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StripeEvent, StripeEventSchema } from '../bookings/booking.schema.js';
import { Integration, IntegrationLog, IntegrationLogSchema, IntegrationSchema } from './integration.schema.js';
import { IntegrationTester } from './integration-tester.js';
import { IntegrationsController } from './integrations.controller.js';
import { IntegrationsService } from './integrations.service.js';

/** Global: pagos y correos leen de aquí sus llaves. */
@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Integration.name, schema: IntegrationSchema },
      { name: IntegrationLog.name, schema: IntegrationLogSchema },
      { name: StripeEvent.name, schema: StripeEventSchema },
    ]),
  ],
  controllers: [IntegrationsController],
  providers: [IntegrationsService, IntegrationTester],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
