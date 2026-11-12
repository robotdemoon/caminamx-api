import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { normalizeFaqs } from './faqs.js';
import { SiteContent } from './site-content.schema.js';

/** Claves editables y su validación. */
const VALIDATORS: Record<string, (raw: unknown) => unknown> = { faqs: normalizeFaqs };

@Injectable()
export class SiteContentService {
  constructor(@InjectModel(SiteContent.name) private readonly model: Model<SiteContent>) {}

  async get(key: string) {
    if (!VALIDATORS[key]) throw new NotFoundException('Contenido no encontrado');
    const row = await this.model.findOne({ key }).lean().exec();
    if (!row) throw new NotFoundException('Aún no hay contenido guardado (el sitio usa el de la plantilla)');
    return row.data;
  }

  async set(key: string, raw: unknown, user?: string) {
    const validate = VALIDATORS[key];
    if (!validate) throw new NotFoundException('Contenido no encontrado');
    const data = validate(raw);
    await this.model.updateOne({ key }, { $set: { data, updatedBy: user } }, { upsert: true });
    return data;
  }

  /** Siembra inicial: no pisa lo que ya se editó. */
  seed(key: string, data: unknown) {
    return this.model.updateOne({ key }, { $setOnInsert: { key, data } }, { upsert: true });
  }
}
