import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const EVENT_TYPES = ['incentive', 'congress', 'wedding', 'team_building'] as const;
export const LEAD_STATUS = ['new', 'contacted', 'proposal_sent', 'won', 'lost'] as const;

@Schema({ timestamps: true })
export class Lead {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ trim: true }) company?: string;
  @Prop({ required: true, lowercase: true, trim: true }) email: string;
  @Prop({ trim: true }) phone?: string;
  @Prop({ type: Date }) tentativeDate?: Date;
  @Prop({ min: 1 }) pax?: number;
  @Prop({ type: String, enum: EVENT_TYPES }) eventType?: (typeof EVENT_TYPES)[number];
  @Prop({ trim: true }) notes?: string;
  @Prop({ default: 'es' }) locale: string;
  @Prop({ type: String, enum: LEAD_STATUS, default: 'new', index: true }) status: (typeof LEAD_STATUS)[number];
}
export type LeadDocument = HydratedDocument<Lead>;
export const LeadSchema = SchemaFactory.createForClass(Lead);
