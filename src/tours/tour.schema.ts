import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

const L = { type: { es: { type: String, required: true }, en: { type: String, required: true } }, _id: false, required: true };
const LL = { type: { es: { type: [String], default: [] }, en: { type: [String], default: [] } }, _id: false, default: { es: [], en: [] } };

@Schema({ _id: false })
export class ItineraryStep {
  @Prop({ required: true }) time: string;
  @Prop(L) text: { es: string; en: string };
}
const ItineraryStepSchema = SchemaFactory.createForClass(ItineraryStep);

@Schema({ timestamps: true })
export class Tour {
  @Prop({ required: true, unique: true, index: true }) slug: string;
  /** Código corto estable (walk, tlaq…) usado por rutas, merch y el front. */
  @Prop({ required: true, unique: true }) code: string;
  /** 1 mañana, 2 tarde, 3 noche, 4 día completo */
  @Prop({ required: true, min: 1, max: 4 }) slot: number;
  @Prop({ required: true }) hour: string;
  @Prop({ required: true }) duration: string;
  @Prop({ required: true, min: 1 }) maxGroup: number;
  @Prop({ required: true, min: 0 }) priceUsd: number;
  @Prop({ required: true }) image: string;
  @Prop(L) name: { es: string; en: string };
  @Prop(L) place: { es: string; en: string };
  @Prop(L) description: { es: string; en: string };
  @Prop(L) meetingPoint: { es: string; en: string };
  @Prop(LL) includes: { es: string[]; en: string[] };
  @Prop(LL) excludes: { es: string[]; en: string[] };
  @Prop({ type: [ItineraryStepSchema], default: [] }) itinerary: ItineraryStep[];
  @Prop({ type: [String], default: [] }) relatedSlugs: string[];
  @Prop({ default: true, index: true }) published: boolean;
  @Prop({ default: 0 }) order: number;
}
export type TourDocument = HydratedDocument<Tour>;
export const TourSchema = SchemaFactory.createForClass(Tour);
