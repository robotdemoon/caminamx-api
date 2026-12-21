import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { NotificationsService } from '../email/notifications.service.js';
import { CreateApplicationDto, UpdateApplicationStatusDto } from './application.dto.js';
import { Application, APPLICATION_STATUS } from './application.schema.js';
import { sniffCv } from './cv.js';

@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);
  /** Carpeta privada: a diferencia de UPLOADS_DIR, nunca se sirve como archivo estático. */
  private readonly dir: string;

  constructor(
    @InjectModel(Application.name) private readonly model: Model<Application>,
    private readonly notify: NotificationsService,
    config: ConfigService,
  ) {
    this.dir = resolve(config.get<string>('CV_DIR', './private/cv'));
  }

  async create(dto: CreateApplicationDto, cv?: { buffer: Buffer; originalname: string }) {
    if (!cv) throw new BadRequestException('Falta tu CV (campo "cv")');
    const kind = sniffCv(cv.buffer);
    if (!kind) throw new BadRequestException('El CV debe ser PDF o Word');

    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    const file = `${Date.now().toString(36)}-${randomBytes(8).toString('hex')}.${kind.ext}`;
    await writeFile(join(this.dir, file), cv.buffer, { flag: 'wx', mode: 0o600 });

    // multer entrega el nombre en latin1; se recupera UTF-8 (acentos).
    const originalName = basename(Buffer.from(cv.originalname, 'latin1').toString('utf8')).slice(-120);
    const { consent: _consent, ...data } = dto;
    let id: string;
    try {
      const doc = await this.model.create({ ...data, consentAt: new Date(), cv: { file, originalName, mime: kind.mime, size: cv.buffer.length } });
      id = doc.id as string;
    } catch (e) {
      await unlink(join(this.dir, file)).catch(() => {});
      throw e;
    }
    this.logger.log(`Nueva postulación ${id}`);
    void this.notify.applicationReceived({ ...data });
    return { id, received: true };
  }

  list(status?: string) {
    // Solo valores del enum: evita que ?status[$ne]=x llegue a la consulta.
    const valid = APPLICATION_STATUS.find((s) => s === status);
    const q = valid ? { status: valid } : {};
    return this.model.find(q).select('-cv.file').sort({ createdAt: -1 }).limit(500).lean().exec();
  }

  private async byId(id: string) {
    const doc = isValidObjectId(id) ? await this.model.findById(id) : null;
    if (!doc) throw new NotFoundException('Postulación no encontrada');
    return doc;
  }

  async cv(id: string) {
    const { cv } = await this.byId(id);
    const path = join(this.dir, basename(cv.file));
    await access(path).catch(() => {
      throw new NotFoundException('El archivo del CV ya no está disponible');
    });
    return { stream: createReadStream(path), name: cv.originalName, mime: cv.mime, size: cv.size };
  }

  async setStatus(id: string, dto: UpdateApplicationStatusDto) {
    const doc = await this.byId(id);
    doc.status = dto.status;
    await doc.save();
    return { id, status: doc.status };
  }
}
