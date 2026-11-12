import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

const L = { type: { es: { type: String, required: true }, en: { type: String, required: true } }, _id: false, required: true };
const LOpt = { type: { es: { type: String, default: '' }, en: { type: String, default: '' } }, _id: false, default: { es: '', en: '' } };


@Schema({ timestamps: true })
export class Post {
  @Prop({ required: true, unique: true, index: true }) slug: string;
  /** Etiqueta libre que se muestra en el sitio y filtra el listado (Columna, Comida, Mundial 2026…). */
  @Prop({ type: String, required: true, trim: true, index: true }) category: string;
  /** Diseño del artículo en la plantilla del blog: 1 Opinión · 2 Historia + Lista · 3 Itinerario · 4 Guía práctica · 5 Fotoensayo. */
  @Prop({ type: Number, min: 1, max: 5, default: 1 }) layout: number;
  /** Contenido estructurado del diseño: { txt: { <slot>: texto }, top?, itin?, faqs?, … } (ES). */
  @Prop({ type: Object, default: {} }) content: Record<string, unknown>;
  /** Versión en inglés (mismo formato); si está vacía el sitio en EN muestra el ES. */
  @Prop({ type: Object, default: {} }) contentEn: Record<string, unknown>;
  @Prop({ type: Date, default: () => new Date(), index: true }) publishedAt: Date;
  @Prop(L) title: { es: string; en: string };
  @Prop(L) excerpt: { es: string; en: string };
  /** Markdown por idioma. */
  @Prop(LOpt) body: { es: string; en: string };
  @Prop({ required: true }) author: string;
  @Prop({ required: true }) image: string;
  @Prop({ default: 5 }) readMinutes: number;
  /** Slug del tour relacionado (enlace interno). */
  @Prop({ type: String }) tourSlug?: string;
  @Prop({ default: false }) featured: boolean;
  @Prop({ default: true, index: true }) published: boolean;
  /** Fecha de "última edición" que muestra el sitio; se actualiza al editar. */
  @Prop({ default: () => new Date() }) editedAt: Date;
}
export type PostDocument = HydratedDocument<Post>;
export const PostSchema = SchemaFactory.createForClass(Post);
