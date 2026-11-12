import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const GUIDE_STATUS = ['active', 'vacation', 'inactive', 'owner'] as const;
export type GuideStatus = (typeof GUIDE_STATUS)[number];
export const LANGUAGES = ['ES', 'EN', 'FR'] as const;

@Schema({ _id: false })
export class Unavailability {
  /** YYYY-MM-DD, inclusive */
  @Prop({ required: true }) from: string;
  @Prop({ required: true }) to: string;
  @Prop({ type: String }) reason?: string;
}
const UnavailabilitySchema = SchemaFactory.createForClass(Unavailability);

@Schema({ timestamps: true })
export class Guide {
  /** Código corto estable (val, nay…); lo usa Camina OS como id. */
  @Prop({ required: true, unique: true, index: true }) code: string;
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ type: String, default: '', trim: true }) last: string;
  @Prop({ type: String, default: '', trim: true }) phone: string;
  @Prop({ type: String, default: '', lowercase: true, trim: true }) email: string;
  @Prop({ type: Number, default: () => new Date().getFullYear() }) sinceYear: number;
  @Prop({ type: String, enum: GUIDE_STATUS, default: 'active', index: true }) status: GuideStatus;
  @Prop({ type: [String], default: ['ES'] }) languages: string[];
  @Prop({ type: [String], default: [] }) skills: string[];
  /** Disponibilidad semanal habitual (lun…dom). */
  @Prop({ type: [Boolean], default: [true, true, true, true, true, true, false] }) days: boolean[];
  /** Pago por tour (USD). */
  @Prop({ type: Number, default: 35, min: 0 }) ratePerTour: number;
  @Prop({ type: String, default: 'Transferencia SPEI' }) payMethod: string;
  /** Dato bancario sensible: solo se devuelve a owner/accountant/it. */
  @Prop({ type: String, default: '', select: false }) clabe: string;
  @Prop({ type: { es: { type: String, default: '' }, en: { type: String, default: '' } }, _id: false, default: { es: '', en: '' } }) bio: { es: string; en: string };
  @Prop({ default: true }) showOnWeb: boolean;
  @Prop({ default: true }) appAccess: boolean;
  /** ¿Entra en la asignación automática? */
  @Prop({ default: true }) autoAssign: boolean;
  @Prop({ type: String, default: '' }) photo: string;
  @Prop({ type: [UnavailabilitySchema], default: [] }) unavailable: Unavailability[];
}
export type GuideDocument = HydratedDocument<Guide>;
export const GuideSchema = SchemaFactory.createForClass(Guide);

/** Guía asignado a una salida (tour + día). Un guía lleva a todo el grupo de esa salida. */
@Schema({ timestamps: true })
export class Assignment {
  @Prop({ required: true }) tourCode: string;
  @Prop({ required: true }) date: string;
  @Prop({ required: true, index: true }) guideCode: string;
  @Prop({ type: String }) assignedBy?: string;
}
export type AssignmentDocument = HydratedDocument<Assignment>;
export const AssignmentSchema = SchemaFactory.createForClass(Assignment);
AssignmentSchema.index({ tourCode: 1, date: 1 }, { unique: true });
AssignmentSchema.index({ guideCode: 1, date: 1 });
