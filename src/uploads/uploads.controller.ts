import { BadRequestException, Controller, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { sniffMedia } from './media.js';

const MAX_BYTES = 60 * 1024 * 1024;

@ApiTags('uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly config: ConfigService) {}

  /** Sube una foto o video del equipo (blog, tours, guías). Devuelve la ruta pública `/uploads/<archivo>`. */
  @Post() @ApiBearerAuth() @ApiConsumes('multipart/form-data')
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.Sales, Role.It, Role.Guide)
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  async upload(@UploadedFile() file?: { buffer: Buffer; originalname: string }) {
    if (!file) throw new BadRequestException('Falta el archivo (campo "file")');
    const kind = sniffMedia(file.buffer);
    if (!kind) throw new BadRequestException('Solo se aceptan imágenes (JPG, PNG, WebP, GIF) o video (MP4, WebM)');
    if (kind.kind === 'image' && file.buffer.length > 12 * 1024 * 1024) throw new BadRequestException('La imagen pesa más de 12 MB');
    const dir = resolve(this.config.get<string>('UPLOADS_DIR', './uploads'));
    await mkdir(dir, { recursive: true });
    const name = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${kind.ext}`;
    await writeFile(join(dir, name), file.buffer, { flag: 'wx' });
    return { url: `/uploads/${name}`, type: kind.kind === 'video' ? 'video' : 'img', mime: kind.mime, size: file.buffer.length };
  }
}
