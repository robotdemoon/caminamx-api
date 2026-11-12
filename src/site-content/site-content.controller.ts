import { Body, Controller, Get, HttpCode, Param, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CONTENT_EDITORS, Roles, RolesGuard } from '../common/roles.js';
import { SiteContentService } from './site-content.service.js';

@ApiTags('site-content')
@Controller('site-content')
export class SiteContentController {
  constructor(private readonly content: SiteContentService) {}

  /** Público: el sitio lee de aquí (p. ej. `faqs`). 404 = aún no hay edición y se usa la plantilla. */
  @Get(':key') get(@Param('key') key: string) { return this.content.get(key); }

  @Put(':key') @HttpCode(200) @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...CONTENT_EDITORS)
  set(@Param('key') key: string, @Body() body: { data: unknown }, @Req() req: { user: { email: string } }) {
    return this.content.set(key, body?.data, req.user.email);
  }
}
