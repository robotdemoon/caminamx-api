import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const APPLICATION_STATUS = ['new', 'contacted', 'hired', 'rejected'] as const;

@Schema({ _id: false })
export class CvFile {
  /** Nombre aleatorio dentro de CV_DIR (nunca el que subió la persona). */
  @Prop({ required: true }) file: string;
  @Prop({ required: true }) originalName: string;
  @Prop({ required: true }) mime: string;
  @Prop({ required: true }) size: number;
}

/** Postulación de «Sé parte del equipo». Contiene datos personales: solo dirección e IT la leen. */
@Schema({ timestamps: true })
export class Application {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ required: true, trim: true }) whatsapp: string;
  @Prop({ required: true, lowercase: true, trim: true }) email: string;
  @Prop({ required: true, trim: true }) message: string;
  @Prop({ type: CvFile, required: true }) cv: CvFile;
  @Prop({ default: 'es' }) locale: string;
  /** Cuándo aceptó el uso de sus datos. */
  @Prop({ type: Date, required: true }) consentAt: Date;
  @Prop({ type: String, enum: APPLICATION_STATUS, default: 'new', index: true }) status: (typeof APPLICATION_STATUS)[number];
}
export type ApplicationDocument = HydratedDocument<Application>;
export const ApplicationSchema = SchemaFactory.createForClass(Application);
