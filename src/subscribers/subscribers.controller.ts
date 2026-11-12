import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { SubscribersService } from './subscribers.service.js';

class SubscribeDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiPropertyOptional({ enum: ['es', 'en'] }) @IsOptional() @IsIn(['es', 'en']) locale?: 'es' | 'en';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) source?: string;
}

@ApiTags('subscribers')
@Controller('subscribers')
export class SubscribersController {
  constructor(private readonly subscribers: SubscribersService) {}

  /** Suscripción al boletín del blog. Responde igual si el correo ya existía (no revela quién está suscrito). */
  @Post() @HttpCode(200) @Throttle({ default: { ttl: 60_000, limit: 5 } })
  subscribe(@Body() dto: SubscribeDto) {
    return this.subscribers.subscribe(dto.email, dto.locale ?? 'es', dto.source ?? 'blog');
  }

  @Get() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.Sales, Role.It)
  list() {
    return this.subscribers.list();
  }
}
