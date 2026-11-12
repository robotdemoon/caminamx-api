import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const BOOKING_STATUS = ['pending_payment', 'paid', 'cancelled', 'refunded', 'expired'] as const;
export type BookingStatus = (typeof BOOKING_STATUS)[number];

const L = { type: { es: String, en: String }, _id: false };

@Schema({ _id: false })
export class BookingItem {
  @Prop({ required: true }) tourCode: string;
  @Prop({ required: true }) tourSlug: string;
  @Prop(L) name: { es: string; en: string };
  @Prop({ required: true }) hour: string;
  @Prop({ required: true }) priceUsd: number;
}
const BookingItemSchema = SchemaFactory.createForClass(BookingItem);

@Schema({ _id: false })
export class MerchLine {
  @Prop({ required: true }) id: string;
  @Prop(L) name: { es: string; en: string };
  @Prop({ type: String }) size?: string;
  @Prop({ required: true }) qty: number;
  @Prop({ required: true }) unitUsd: number;
}
const MerchLineSchema = SchemaFactory.createForClass(MerchLine);

@Schema({ timestamps: true })
export class Booking {
  @Prop({ required: true, unique: true, index: true }) code: string;
  @Prop({ type: String, enum: BOOKING_STATUS, default: 'pending_payment', index: true }) status: BookingStatus;
  /** Día del tour, YYYY-MM-DD (hora de Guadalajara). */
  @Prop({ required: true, index: true }) date: string;
  @Prop({ type: String, default: 'es' }) lang: string;
  @Prop({ type: [BookingItemSchema], default: [] }) items: BookingItem[];
  @Prop({ required: true, min: 1 }) adults: number;
  @Prop({ default: 0, min: 0 }) kids: number;
  @Prop({ type: [MerchLineSchema], default: [] }) merch: MerchLine[];
  @Prop({ type: String, enum: ['tour', 'home'], default: 'tour' }) ship: 'tour' | 'home';
  @Prop({ type: { name: String, email: String, phone: String, hotel: String, tourLang: String }, _id: false, required: true })
  customer: { name: string; email: string; phone: string; hotel?: string; tourLang?: string };
  @Prop({ type: { adultsUsd: Number, kidsUsd: Number, merchUsd: Number, shippingUsd: Number, totalUsd: Number }, _id: false, required: true })
  amounts: { adultsUsd: number; kidsUsd: number; merchUsd: number; shippingUsd: number; totalUsd: number };
  @Prop({ type: { provider: String, sessionId: String, paymentIntentId: String, paidAt: Date, refundedUsd: Number }, _id: false, default: {} })
  payment: { provider?: 'stripe' | 'demo'; sessionId?: string; paymentIntentId?: string; paidAt?: Date; refundedUsd?: number };
  /** true mientras la reserva ocupa cupo en los slots (se libera al expirar o reembolsar). */
  @Prop({ default: false }) slotsHeld: boolean;
  /** Fin de la retención de cupo mientras se paga. */
  @Prop({ type: Date, index: true }) holdUntil?: Date;
  /** Marcas de correos ya enviados (evitan duplicados si el webhook se repite). */
  @Prop({ type: { confirmationAt: Date, teamAt: Date }, _id: false, default: {} })
  emails: { confirmationAt?: Date; teamAt?: Date };
  @Prop({ type: String }) note?: string;
}
export type BookingDocument = HydratedDocument<Booking>;
export const BookingSchema = SchemaFactory.createForClass(Booking);
BookingSchema.index({ 'payment.sessionId': 1 }, { sparse: true });

/** Cupo ocupado por tour y día. Se actualiza con $inc atómico para no sobrevender. */
@Schema()
export class Slot {
  @Prop({ required: true }) tourCode: string;
  @Prop({ required: true }) date: string;
  @Prop({ required: true, default: 0 }) reserved: number;
}
export type SlotDocument = HydratedDocument<Slot>;
export const SlotSchema = SchemaFactory.createForClass(Slot);
SlotSchema.index({ tourCode: 1, date: 1 }, { unique: true });

/** Eventos de Stripe ya procesados (los webhooks pueden llegar repetidos). */
@Schema({ timestamps: true })
export class StripeEvent {
  @Prop({ required: true, unique: true }) eventId: string;
  @Prop({ required: true }) type: string;
}
export const StripeEventSchema = SchemaFactory.createForClass(StripeEvent);
