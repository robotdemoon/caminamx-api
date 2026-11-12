import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

/**
 * Cliente de Stripe. Se activa al definir STRIPE_SECRET_KEY; sin la llave, los
 * endpoints de pago responden 503 (o usan el modo demo si PAYMENTS_DEMO=true, solo fuera de prod).
 */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly stripe: Stripe | null;
  readonly webhookSecret?: string;
  readonly demo: boolean;
  readonly paymentMethods: string[];

  constructor(config: ConfigService) {
    const key = config.get<string>('STRIPE_SECRET_KEY') || undefined;
    this.stripe = key ? new Stripe(key, { maxNetworkRetries: 2 }) : null;
    this.webhookSecret = config.get<string>('STRIPE_WEBHOOK_SECRET') || undefined;
    this.demo = config.get<boolean>('PAYMENTS_DEMO', false) === true;
    this.paymentMethods = (config.get<string>('STRIPE_PAYMENT_METHODS', 'card') ?? 'card').split(',').map((s) => s.trim()).filter(Boolean);
    if (this.demo) this.logger.warn('PAYMENTS_DEMO activo: las reservas se confirman SIN cobrar (solo desarrollo).');
    else if (!this.stripe) this.logger.warn('STRIPE_SECRET_KEY no definido: los pagos están deshabilitados.');
  }

  get configured() {
    return !!this.stripe;
  }

  /** Cliente listo para usar o 503 si no hay llave. */
  get client(): Stripe {
    if (!this.stripe) throw new ServiceUnavailableException('Los pagos no están configurados todavía');
    return this.stripe;
  }
}
