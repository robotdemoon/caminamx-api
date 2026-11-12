import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { NotificationsService } from '../email/notifications.service.js';
import { Subscriber } from './subscriber.schema.js';

@Injectable()
export class SubscribersService {
  private readonly logger = new Logger(SubscribersService.name);
  constructor(@InjectModel(Subscriber.name) private readonly model: Model<Subscriber>, private readonly notify: NotificationsService) {}

  async subscribe(email: string, locale: 'es' | 'en', source: string) {
    const e = email.trim().toLowerCase();
    const res = await this.model.updateOne({ email: e }, { $setOnInsert: { email: e, locale, source }, $set: { active: true } }, { upsert: true });
    // Solo el primer alta recibe el correo de bienvenida
    if (res.upsertedCount) void this.notify.subscriberWelcome(e, locale).catch((err) => this.logger.error(`Bienvenida falló: ${(err as Error).message}`));
    return { subscribed: true };
  }

  list() {
    return this.model.find({ active: true }).sort({ createdAt: -1 }).limit(2000).lean().exec();
  }
}
