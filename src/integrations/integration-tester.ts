import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';
import type { ProviderId } from './providers.js';

export interface TestResult { ok: boolean; message: string }

/** Prueba una llave contra el proveedor con una consulta de solo lectura (no cobra ni envía correos). */
@Injectable()
export class IntegrationTester {
  test(provider: ProviderId, key: string): Promise<TestResult> {
    return provider === 'stripe' ? this.stripe(key) : this.sendgrid(key);
  }

  private async stripe(key: string): Promise<TestResult> {
    try {
      const b = await new Stripe(key, { maxNetworkRetries: 1, timeout: 10_000 }).balance.retrieve();
      return { ok: true, message: b.livemode ? 'Stripe aceptó la llave · modo real (cobra de verdad)' : 'Stripe aceptó la llave · modo prueba' };
    } catch (e) {
      if (e instanceof Stripe.errors.StripeAuthenticationError) return { ok: false, message: 'Stripe rechazó la llave: no es válida o fue revocada' };
      if (e instanceof Stripe.errors.StripePermissionError) return { ok: false, message: 'Stripe rechazó la llave: no tiene los permisos necesarios' };
      return { ok: false, message: 'No se pudo contactar a Stripe. Inténtalo de nuevo.' };
    }
  }

  private async sendgrid(key: string): Promise<TestResult> {
    try {
      const r = await fetch('https://api.sendgrid.com/v3/scopes', { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000) });
      if (r.status === 401 || r.status === 403) return { ok: false, message: 'SendGrid rechazó la llave: no es válida o fue revocada' };
      if (!r.ok) return { ok: false, message: `SendGrid respondió con un error (${r.status}). Inténtalo de nuevo.` };
      const { scopes = [] } = (await r.json()) as { scopes?: string[] };
      if (!scopes.includes('mail.send')) return { ok: false, message: 'La llave es válida, pero no tiene permiso para enviar correos (Mail Send)' };
      return { ok: true, message: 'SendGrid aceptó la llave y puede enviar correos' };
    } catch {
      return { ok: false, message: 'No se pudo contactar a SendGrid. Inténtalo de nuevo.' };
    }
  }
}
