import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { IntegrationsService } from '../integrations/integrations.service.js';
import type { BookingsService } from './bookings.service.js';
import { StripeWebhookController } from './stripe-webhook.controller.js';
import { StripeService } from './stripe.service.js';

const SECRET = 'whsec_testsecret123';
const config = { get: (_: string, d?: unknown) => d } as unknown as ConfigService;
const integrations = { value: (_: string, f: string) => (({ secretKey: 'sk_test_abc123', webhookSecret: SECRET }) as Record<string, string>)[f] } as unknown as IntegrationsService;

function setup() {
  const bookings = { handleEvent: vi.fn().mockResolvedValue({ handled: true }) };
  const stripe = new StripeService(config, integrations);
  return { stripe, bookings, ctrl: new StripeWebhookController(stripe, bookings as unknown as BookingsService) };
}
const payload = JSON.stringify({ id: 'evt_1', object: 'event', type: 'checkout.session.completed', data: { object: { id: 'cs_test_1', client_reference_id: 'CM-2026-ABC234', payment_status: 'paid' } } });

describe('webhook de Stripe', () => {
  it('acepta un evento con firma válida y lo procesa', async () => {
    const { ctrl, stripe, bookings } = setup();
    const header = stripe.client.webhooks.generateTestHeaderString({ payload, secret: SECRET });
    await ctrl.handle({ rawBody: Buffer.from(payload) } as never, header);
    expect(bookings.handleEvent).toHaveBeenCalledOnce();
    expect(bookings.handleEvent.mock.calls[0][0].id).toBe('evt_1');
  });

  it('rechaza una firma falsa o un cuerpo alterado', async () => {
    const { ctrl, stripe, bookings } = setup();
    const header = stripe.client.webhooks.generateTestHeaderString({ payload, secret: 'whsec_otrosecreto' });
    await expect(ctrl.handle({ rawBody: Buffer.from(payload) } as never, header)).rejects.toBeInstanceOf(BadRequestException);
    const ok = stripe.client.webhooks.generateTestHeaderString({ payload, secret: SECRET });
    await expect(ctrl.handle({ rawBody: Buffer.from(payload + ' ') } as never, ok)).rejects.toBeInstanceOf(BadRequestException);
    expect(bookings.handleEvent).not.toHaveBeenCalled();
  });

  it('rechaza sin firma', async () => {
    const { ctrl } = setup();
    await expect(ctrl.handle({ rawBody: Buffer.from(payload) } as never, undefined)).rejects.toBeInstanceOf(BadRequestException);
  });
});
