import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { CreateApplicationDto, UpdateApplicationStatusDto } from './application.dto.js';
import { ApplicationsService } from './applications.service.js';
import { CV_MAX_BYTES } from './cv.js';

@ApiTags('applications')
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  /** Formulario público «Sé parte del equipo». Rate-limit estricto contra spam. */
  @Post() @HttpCode(201) @ApiConsumes('multipart/form-data') @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @UseInterceptors(FileInterceptor('cv', { limits: { fileSize: CV_MAX_BYTES, files: 1, fields: 10, fieldSize: 16 * 1024 } }))
  create(@Body() dto: CreateApplicationDto, @UploadedFile() cv?: { buffer: Buffer; originalname: string }) {
    return this.applications.create(dto, cv);
  }

  @Get() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.It)
  list(@Query('status') status?: string) { return this.applications.list(status); }

  @Get(':id/cv') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.It)
  async cv(@Param('id') id: string) {
    const f = await this.applications.cv(id);
    const ascii = f.name.replace(/[^\w.\- ]+/g, '_');
    return new StreamableFile(f.stream, { type: f.mime, length: f.size, disposition: `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(f.name)}` });
  }

  @Patch(':id/status') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.It)
  setStatus(@Param('id') id: string, @Body() dto: UpdateApplicationStatusDto) { return this.applications.setStatus(id, dto); }
}
