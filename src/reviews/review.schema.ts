import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const REVIEW_SOURCES = ['google', 'tripadvisor', 'viator', 'direct'] as const;

@Schema({ timestamps: true })
export class Review {
  @Prop({ type: { es: { type: String, required: true }, en: { type: String, required: true } }, _id: false, required: true })
  text: { es: string; en: string };
  @Prop({ required: true }) author: string;
  @Prop({ type: String, required: true, enum: REVIEW_SOURCES }) source: (typeof REVIEW_SOURCES)[number];
  @Prop({ min: 1, max: 5, default: 5 }) rating: number;
  /** Tours a los que aplica; vacío = reseña general. */
  @Prop({ type: [String], default: [], index: true }) tourSlugs: string[];
  @Prop({ default: true, index: true }) published: boolean;
}
export type ReviewDocument = HydratedDocument<Review>;
export const ReviewSchema = SchemaFactory.createForClass(Review);
