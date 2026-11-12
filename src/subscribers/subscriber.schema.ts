import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Subscriber {
  @Prop({ required: true, unique: true, lowercase: true, trim: true }) email: string;
  @Prop({ type: String, enum: ['es', 'en'], default: 'es' }) locale: string;
  /** De dónde llegó (blog, home…). */
  @Prop({ type: String, default: 'blog' }) source: string;
  @Prop({ default: true, index: true }) active: boolean;
}
export type SubscriberDocument = HydratedDocument<Subscriber>;
export const SubscriberSchema = SchemaFactory.createForClass(Subscriber);
