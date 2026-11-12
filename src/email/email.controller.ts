import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { NotificationsService } from './notifications.service.js';

class TestEmailDto {
  @ApiProperty() @IsEmail() to: string;
}

@ApiTags('email')
@Controller('email')
export class EmailController {
  constructor(private readonly notifications: NotificationsService) {}

  /** Envía un correo de prueba para validar la configuración de SendGrid. */
  @Post('test') @HttpCode(200) @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.It)
  test(@Body() dto: TestEmailDto) {
    return this.notifications.test(dto.to);
  }
}
