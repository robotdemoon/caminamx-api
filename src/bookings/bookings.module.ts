import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EmailModule } from '../email/email.module.js';
import { ToursModule } from '../tours/tours.module.js';
import { Booking, BookingSchema, Slot, SlotSchema, StripeEvent, StripeEventSchema } from './booking.schema.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { StripeWebhookController } from './stripe-webhook.controller.js';
import { StripeService } from './stripe.service.js';

@Module({
  imports: [
    ToursModule,
    EmailModule,
    MongooseModule.forFeature([
      { name: Booking.name, schema: BookingSchema },
      { name: Slot.name, schema: SlotSchema },
      { name: StripeEvent.name, schema: StripeEventSchema },
    ]),
  ],
  controllers: [BookingsController, StripeWebhookController],
  providers: [BookingsService, StripeService],
  exports: [BookingsService],
})
export class BookingsModule {}
