import { Module } from '@nestjs/common';
import { ToursModule } from '../tours/tours.module.js';
import { EmailController } from './email.controller.js';
import { EmailService } from './email.service.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [ToursModule],
  controllers: [EmailController],
  providers: [EmailService, NotificationsService],
  exports: [EmailService, NotificationsService],
})
export class EmailModule {}
