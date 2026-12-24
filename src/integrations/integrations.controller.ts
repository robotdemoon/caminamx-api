import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { IntegrationsService } from './integrations.service.js';
import { isProvider, type ProviderId } from './providers.js';

export class IntegrationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) secretKey?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) webhookSecret?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) apiKey?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) from?: string;
}

const LIMIT = { default: { ttl: 60_000, limit: 10 } };
type AuthReq = { user: { id: string; name: string } };

/** Llaves de Stripe y SendGrid: solo el superadmin (tecnología, rol `it`). */
@ApiTags('integrations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.It)
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly integrations: IntegrationsService) {}

  private provider(id: string): ProviderId {
    if (!isProvider(id)) throw new NotFoundException('Integración no disponible');
    return id;
  }

  @Get() list() { return this.integrations.list(); }
  @Get('log') history() { return this.integrations.history(); }
  @Get('webhooks') webhooks() { return this.integrations.webhooks(); }

  @Post(':provider/test') @HttpCode(200) @Throttle(LIMIT)
  test(@Param('provider') p: string, @Body() dto: IntegrationDto) { return this.integrations.test(this.provider(p), dto); }

  @Put(':provider') @Throttle(LIMIT)
  save(@Param('provider') p: string, @Body() dto: IntegrationDto, @Req() req: AuthReq) { return this.integrations.save(this.provider(p), dto, req.user); }

  @Delete(':provider')
  remove(@Param('provider') p: string, @Req() req: AuthReq) { return this.integrations.remove(this.provider(p), req.user); }
}
