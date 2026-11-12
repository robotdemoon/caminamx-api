import { blogTemplate } from '../seed/blog.template.js';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreatePostDto, UpdatePostDto } from './dto/post.dto.js';
import { Post } from './post.schema.js';

@Injectable()
export class PostsService {
  constructor(@InjectModel(Post.name) private readonly model: Model<Post>) {}

  listPublic(category?: string) {
    // Solo texto: evita que ?category[$ne]=x llegue como operador a Mongo
    const valid = typeof category === 'string' && category.trim() ? category.trim() : undefined;
    return this.model
      .find({ published: true, ...(valid ? { category: valid } : {}) })
      .select('-body -content -contentEn')
      .sort({ publishedAt: -1 })
      .lean()
      .exec();
  }
  listAll() {
    return this.model.find().select('-body -content -contentEn').sort({ publishedAt: -1 }).lean().exec();
  }
  /** Lectura admin: incluye borradores y cuerpo completo. */
  async getAdmin(slug: string) {
    const p = await this.model.findOne({ slug }).lean().exec();
    if (!p) throw new NotFoundException('Artículo no encontrado');
    return p;
  }
  async getBySlug(slug: string) {
    const p = await this.model.findOne({ slug, published: true }).lean().exec();
    if (!p) throw new NotFoundException('Artículo no encontrado');
    return p;
  }
  async create(dto: CreatePostDto) {
    try {
      // Un artículo nuevo arranca con los textos de ejemplo de su diseño, listos para editar
      const layout = dto.layout ?? 1;
      const content = dto.content && Object.keys(dto.content).length ? dto.content : { txt: blogTemplate.txt[String(layout)] ?? {}, ...blogTemplate.arrays };
      const p = await this.model.create({ ...dto, layout, content });
      if (dto.featured) await this.model.updateMany({ slug: { $ne: p.slug } }, { featured: false });
      return p;
    } catch (e) {
      if ((e as { code?: number }).code === 11000) throw new ConflictException('slug ya existe');
      throw e;
    }
  }
  async update(slug: string, dto: UpdatePostDto) {
    // Cada edición actualiza la fecha de "última edición" mostrada en el sitio.
    const p = await this.model.findOneAndUpdate({ slug }, { ...dto, editedAt: new Date() }, { new: true }).lean().exec();
    if (!p) throw new NotFoundException('Artículo no encontrado');
    // Solo un artículo puede ser el destacado del blog
    if (dto.featured) await this.model.updateMany({ slug: { $ne: slug } }, { featured: false });
    return p;
  }
  async remove(slug: string) {
    const r = await this.model.deleteOne({ slug }).exec();
    if (!r.deletedCount) throw new NotFoundException('Artículo no encontrado');
    return { deleted: true };
  }
}
