import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto.js';
import { Review } from './review.schema.js';

@Injectable()
export class ReviewsService {
  constructor(@InjectModel(Review.name) private readonly model: Model<Review>) {}

  /** Con ?tour=slug devuelve las del tour más las generales. */
  listPublic(tour?: string) {
    tour = typeof tour === 'string' ? tour : undefined; // ignora ?tour[$ne]=x
    const filter = tour ? { published: true, $or: [{ tourSlugs: tour }, { tourSlugs: { $size: 0 } }] } : { published: true };
    return this.model.find(filter).sort({ createdAt: -1 }).lean().exec();
  }
  listAll() {
    return this.model.find().sort({ createdAt: -1 }).lean().exec();
  }
  create(dto: CreateReviewDto) {
    return this.model.create(dto);
  }
  async update(id: string, dto: UpdateReviewDto) {
    if (!isValidObjectId(id)) throw new NotFoundException('Reseña no encontrada');
    const r = await this.model.findByIdAndUpdate(id, dto, { new: true }).lean().exec();
    if (!r) throw new NotFoundException('Reseña no encontrada');
    return r;
  }
  async remove(id: string) {
    if (!isValidObjectId(id)) throw new NotFoundException('Reseña no encontrada');
    const r = await this.model.findByIdAndDelete(id).exec();
    if (!r) throw new NotFoundException('Reseña no encontrada');
    return { deleted: true };
  }
}
