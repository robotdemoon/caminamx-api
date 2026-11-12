import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { CreateLeadDto, UpdateLeadStatusDto } from './dto/lead.dto.js';
import { NotificationsService } from '../email/notifications.service.js';
import { Lead, LEAD_STATUS } from './lead.schema.js';

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);
  constructor(@InjectModel(Lead.name) private readonly model: Model<Lead>, private readonly notify: NotificationsService) {}

  async create(dto: CreateLeadDto) {
    const lead = await this.model.create({ ...dto, tentativeDate: dto.tentativeDate ? new Date(dto.tentativeDate) : undefined });
    this.logger.log(`Nuevo lead DMC ${lead.id as string}`);
    void this.notify.leadReceived({ ...dto });
    return { id: lead.id as string, received: true };
  }
  list(status?: string) {
    // Solo valores del enum: evita que ?status[$ne]=x llegue como operador a Mongo.
    const valid = LEAD_STATUS.find((s) => s === status);
    return this.model.find(valid ? { status: valid } : {}).sort({ createdAt: -1 }).lean().exec();
  }
  async setStatus(id: string, dto: UpdateLeadStatusDto) {
    if (!isValidObjectId(id)) throw new NotFoundException('Lead no encontrado');
    const l = await this.model.findByIdAndUpdate(id, { status: dto.status }, { new: true }).lean().exec();
    if (!l) throw new NotFoundException('Lead no encontrado');
    return l;
  }
}
