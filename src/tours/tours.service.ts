import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateTourDto, UpdateTourDto } from './dto/tour.dto.js';
import { Tour } from './tour.schema.js';

@Injectable()
export class ToursService {
  constructor(@InjectModel(Tour.name) private readonly model: Model<Tour>) {}

  listPublic() {
    return this.model.find({ published: true }).sort({ order: 1, slot: 1 }).lean().exec();
  }
  listAll() {
    return this.model.find().sort({ order: 1, slot: 1 }).lean().exec();
  }
  async getBySlug(slug: string, includeDrafts = false) {
    const t = await this.model.findOne({ slug, ...(includeDrafts ? {} : { published: true }) }).lean().exec();
    if (!t) throw new NotFoundException('Tour no encontrado');
    return t;
  }
  async create(dto: CreateTourDto) {
    try {
      return await this.model.create(dto);
    } catch (e) {
      if ((e as { code?: number }).code === 11000) throw new ConflictException('slug o code ya existe');
      throw e;
    }
  }
  async update(slug: string, dto: UpdateTourDto) {
    const t = await this.model.findOneAndUpdate({ slug }, dto, { new: true }).lean().exec();
    if (!t) throw new NotFoundException('Tour no encontrado');
    return t;
  }
  async remove(slug: string) {
    const r = await this.model.deleteOne({ slug }).exec();
    if (!r.deletedCount) throw new NotFoundException('Tour no encontrado');
    return { deleted: true };
  }
}
