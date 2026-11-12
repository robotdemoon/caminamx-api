import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { Model } from 'mongoose';
import { CreateGuideDto, UpdateGuideDto } from './dto/guide.dto.js';
import { Assignment, Guide } from './guide.schema.js';

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 6) || 'guia';

@Injectable()
export class GuidesService {
  constructor(
    @InjectModel(Guide.name) private readonly model: Model<Guide>,
    @InjectModel(Assignment.name) private readonly assignments: Model<Assignment>,
  ) {}

  /** `withBank`: solo para roles de finanzas; el resto nunca recibe la CLABE. */
  list(withBank = false) {
    return this.model.find().select(withBank ? '+clabe' : '').sort({ createdAt: 1 }).lean().exec();
  }

  async get(code: string) {
    const g = await this.model.findOne({ code }).lean().exec();
    if (!g) throw new NotFoundException('Guía no encontrado');
    return g;
  }

  async create(dto: CreateGuideDto) {
    const email = dto.email?.toLowerCase();
    if (email && (await this.model.exists({ email }))) throw new ConflictException('Ya existe un guía con ese correo');
    for (let i = 0; i < 6; i++) {
      const code = `${slug(dto.name)}${randomBytes(2).toString('hex')}`.slice(0, 12);
      if (await this.model.exists({ code })) continue;
      const g = await this.model.create({ ...dto, code, email: email ?? '' });
      const { clabe, ...safe } = g.toObject();
      void clabe;
      return safe;
    }
    throw new ConflictException('No se pudo generar el código del guía');
  }

  async update(code: string, dto: UpdateGuideDto) {
    if (dto.email) {
      const dup = await this.model.exists({ email: dto.email.toLowerCase(), code: { $ne: code } });
      if (dup) throw new ConflictException('Ya existe un guía con ese correo');
    }
    for (const u of dto.unavailable ?? []) if (u.to < u.from) throw new BadRequestException('Una indisponibilidad termina antes de empezar');
    const patch = { ...dto, ...(dto.email !== undefined ? { email: dto.email.toLowerCase() } : {}) };
    const g = await this.model.findOneAndUpdate({ code }, patch, { new: true }).lean().exec();
    if (!g) throw new NotFoundException('Guía no encontrado');
    // Al darlo de baja, sus salidas futuras quedan sin guía (hay que reasignarlas).
    if (dto.status === 'inactive') {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
      await this.assignments.deleteMany({ guideCode: code, date: { $gte: today } });
    }
    return g;
  }

  /** Perfil mínimo del guía con sesión (se une por correo): código, nombre y sus días no disponibles. */
  async me(email: string) {
    const g = await this.model.findOne({ email: email.toLowerCase() }).lean().exec();
    return g ? { code: g.code, name: g.name, unavailable: g.unavailable } : null;
  }

  /** El guía reemplaza sus propios días no disponibles (no puede tocar nada más de su perfil). */
  async setMyUnavailable(email: string, ranges: { from: string; to: string; reason?: string }[]) {
    const g = await this.model.findOne({ email: email.toLowerCase() }).lean().exec();
    if (!g) throw new NotFoundException('No hay un guía con tu correo');
    const updated = await this.update(g.code, { unavailable: ranges } as UpdateGuideDto);
    return { unavailable: updated.unavailable };
  }

  /** Elimina un guía solo si no tiene salidas asignadas; si las tiene, conviene marcarlo «inactivo». */
  async remove(code: string) {
    const g = await this.model.findOne({ code }).lean().exec();
    if (!g) throw new NotFoundException('Guía no encontrado');
    const n = await this.assignments.countDocuments({ guideCode: code });
    if (n) throw new ConflictException({ message: `${g.name} tiene ${n} salida(s) asignada(s). Reasígnalas o márcalo como inactivo.`, code: 'GUIDE_HAS_RUNS' });
    await this.model.deleteOne({ code });
    return { deleted: true };
  }
}
