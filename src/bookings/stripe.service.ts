import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { IntegrationsService } from '../integrations/integrations.service.js';

/**
 * Cliente de Stripe. La llave sale de Camina OS → Integraciones o, si no hay, de STRIPE_SECRET_KEY; un cambio aplica
 * sin reiniciar. Sin llave, los endpoints de pago responden 503 (o usan el modo demo si PAYMENTS_DEMO=true, solo fuera de prod).
 */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private cached?: { key: string; client: Stripe };
  readonly demo: boolean;
  readonly paymentMethods: string[];

  constructor(config: ConfigService, private readonly integrations: IntegrationsService) {
    this.demo = config.get<boolean>('PAYMENTS_DEMO', false) === true;
    this.paymentMethods = (config.get<string>('STRIPE_PAYMENT_METHODS', 'card') ?? 'card').split(',').map((s) => s.trim()).filter(Boolean);
    if (this.demo) this.logger.warn('PAYMENTS_DEMO activo: sin llave de Stripe las reservas se confirman SIN cobrar (solo desarrollo).');
  }

  get webhookSecret() {
    return this.integrations.value('stripe', 'webhookSecret');
  }

  get configured() {
    return !!this.integrations.value('stripe', 'secretKey');
  }

  /** Cliente listo para usar o 503 si no hay llave. */
  get client(): Stripe {
    const key = this.integrations.value('stripe', 'secretKey');
    if (!key) throw new ServiceUnavailableException('Los pagos no están configurados todavía');
    if (this.cached?.key !== key) this.cached = { key, client: new Stripe(key, { maxNetworkRetries: 2 }) };
    return this.cached.client;
  }
}
