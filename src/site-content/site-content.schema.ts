import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/** Contenido editable del sitio que no tiene su propia colección (FAQ, etc.), una fila por clave. */
@Schema({ timestamps: true })
export class SiteContent {
  @Prop({ required: true, unique: true, index: true }) key: string;
  @Prop({ type: Object, default: [] }) data: unknown;
  @Prop() updatedBy?: string;
}
export type SiteContentDocument = HydratedDocument<SiteContent>;
export const SiteContentSchema = SchemaFactory.createForClass(SiteContent);
