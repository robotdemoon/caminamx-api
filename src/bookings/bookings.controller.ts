import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Role, Roles, RolesGuard } from '../common/roles.js';
import { BookingsService } from './bookings.service.js';
import { CheckoutDto, RefundDto } from './dto/checkout.dto.js';

const STAFF = [Role.Owner, Role.Sales, Role.Accountant, Role.It];

@ApiTags('bookings')
@Controller()
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  // ───── público ─────
  /** Lugares libres por día para los tours elegidos (mes YYYY-MM). */
  @Get('availability')
  availability(@Query('tours') tours = '', @Query('month') month = '') {
    return this.bookings.availability(String(tours).split(',').map((s) => s.trim()).filter(Boolean), String(month));
  }

  /** Crea la reserva (retiene cupo) y devuelve la URL de pago de Stripe. */
  @Post('bookings/checkout') @HttpCode(201) @Throttle({ default: { ttl: 60_000, limit: 10 } })
  checkout(@Body() dto: CheckoutDto) {
    return this.bookings.checkout(dto);
  }

  /** Confirmación al volver de Stripe (?session_id=…). */
  @Get('bookings/confirm') @Throttle({ default: { ttl: 60_000, limit: 30 } })
  confirm(@Query('session_id') sessionId = '') {
    return this.bookings.confirm(String(sessionId));
  }

  // ───── administración ─────
  @Get('bookings') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...STAFF)
  list(@Query('status') status?: string, @Query('from') from?: string, @Query('to') to?: string, @Query('q') q?: string) {
    return this.bookings.list({ status: typeof status === 'string' ? status : undefined, from: typeof from === 'string' ? from : undefined, to: typeof to === 'string' ? to : undefined, q: typeof q === 'string' ? q : undefined });
  }

  @Get('bookings/:code') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...STAFF)
  get(@Param('code') code: string) {
    return this.bookings.get(code);
  }

  @Post('bookings/:code/resend-confirmation') @HttpCode(200) @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(...STAFF)
  resend(@Param('code') code: string) {
    return this.bookings.resendConfirmation(code);
  }

  @Post('bookings/:code/refund') @HttpCode(200) @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.Owner, Role.Accountant, Role.It)
  refund(@Param('code') code: string, @Body() dto: RefundDto) {
    return this.bookings.refund(code, dto);
  }
}
