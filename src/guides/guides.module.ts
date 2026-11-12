import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Booking, BookingSchema } from '../bookings/booking.schema.js';
import { EmailModule } from '../email/email.module.js';
import { ToursModule } from '../tours/tours.module.js';
import { AssignmentsService } from './assignments.service.js';
import { Assignment, AssignmentSchema, Guide, GuideSchema } from './guide.schema.js';
import { GuidesController } from './guides.controller.js';
import { GuidesService } from './guides.service.js';

@Module({
  imports: [
    ToursModule,
    EmailModule,
    MongooseModule.forFeature([
      { name: Guide.name, schema: GuideSchema },
      { name: Assignment.name, schema: AssignmentSchema },
      { name: Booking.name, schema: BookingSchema },
    ]),
  ],
  controllers: [GuidesController],
  providers: [GuidesService, AssignmentsService],
  exports: [GuidesService, AssignmentsService, MongooseModule],
})
export class GuidesModule {}
