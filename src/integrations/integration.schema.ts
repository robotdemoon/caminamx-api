import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

/** Un valor guardado desde el panel. Los secretos van cifrados; `last4` es lo único legible. */
export interface StoredField { value: string; last4?: string }

/** Llaves de una integración guardadas desde Camina OS (un documento por servidor y proveedor). */
@Schema({ timestamps: true, collection: 'integration_keys' })
export class Integration {
  /** Servidor que la guardó (ver SecretBox.server): el local y QA pueden compartir base sin pisarse. */
  @Prop({ required: true }) server: string;
  @Prop({ required: true }) provider: string;
  @Prop({ type: Object, default: {} }) fields: Record<string, StoredField>;
  @Prop() updatedBy?: string;
  updatedAt?: Date;
}
export const IntegrationSchema = SchemaFactory.createForClass(Integration);
IntegrationSchema.index({ server: 1, provider: 1 }, { unique: true });

/** Bitácora: quién cambió qué llave y cuándo. Nunca guarda valores. */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class IntegrationLog {
  @Prop({ required: true }) provider: string;
  @Prop({ required: true }) userId: string;
  @Prop({ required: true }) userName: string;
  @Prop({ required: true }) action: string;
  createdAt?: Date;
}
export const IntegrationLogSchema = SchemaFactory.createForClass(IntegrationLog);
IntegrationLogSchema.index({ createdAt: -1 });
