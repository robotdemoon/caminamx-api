import { BadRequestException, Controller, Headers, HttpCode, Post, Req } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { BookingsService } from './bookings.service.js';
import { StripeService } from './stripe.service.js';

/** Webhook de Stripe: la firma se verifica con el cuerpo crudo y el secreto del webhook. */
@ApiExcludeController()
@Controller('webhooks')
export class StripeWebhookController {
  constructor(private readonly stripe: StripeService, private readonly bookings: BookingsService) {}

  @Post('stripe')
  @HttpCode(200)
  @SkipThrottle()
  async handle(@Req() req: Request & { rawBody?: Buffer }, @Headers('stripe-signature') signature?: string) {
    if (!this.stripe.webhookSecret) throw new BadRequestException('El secreto del webhook de Stripe no está configurado');
    if (!signature || !req.rawBody) throw new BadRequestException('Firma ausente');
    let event;
    try {
      event = this.stripe.client.webhooks.constructEvent(req.rawBody, signature, this.stripe.webhookSecret);
    } catch {
      throw new BadRequestException('Firma de Stripe inválida');
    }
    return this.bookings.handleEvent(event);
  }
}
