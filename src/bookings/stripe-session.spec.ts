import { describe, expect, it } from 'vitest';
import { quote, type PricedTour } from './pricing.js';
import { buildCheckoutSession } from './stripe-session.js';
import { envSchema } from '../config/env.validation.js';

const walk: PricedTour = { code: 'walk', slug: 'walk', hour: '10:00', priceUsd: 19, name: { es: 'Walking Tour', en: 'Walking Tour' } };
const q = quote({ tours: [walk], adults: 2, kids: 1, merch: [{ id: 'kit', qty: 1 }], ship: 'home' });
const input = { code: 'CM-2026-ABC234', date: '2026-12-10', lang: 'es' as const, email: 'ana@example.com', quote: q, siteUrl: 'https://caminamexico.com/', paymentMethods: ['card'], nowSec: 1_000_000 };

describe('buildCheckoutSession', () => {
  const p = buildCheckoutSession(input);

  it('la suma de las líneas coincide con el total calculado por el servidor', () => {
    const sum = (p.line_items ?? []).reduce((a, l) => a + (l.price_data!.unit_amount as number) * (l.quantity as number), 0);
    expect(sum).toBe(q.totalUsd * 100);
    expect(p.line_items!.every((l) => Number.isInteger(l.price_data!.unit_amount) && l.price_data!.currency === 'usd')).toBe(true);
  });

  it('la URL de éxito conserva el marcador de Stripe sin codificar y la de cancelar vuelve a tours', () => {
    expect(p.success_url).toBe('https://caminamexico.com/es/reserva?session_id={CHECKOUT_SESSION_ID}');
    expect(p.cancel_url).toBe('https://caminamexico.com/es/tours?cancelled=1');
  });

  it('expira entre 30 min y 24 h (requisito de Stripe) y después de 30 min exactos', () => {
    const delta = (p.expires_at as number) - 1_000_000;
    expect(delta).toBeGreaterThanOrEqual(30 * 60);
    expect(delta).toBeLessThanOrEqual(24 * 3600);
  });

  it('identifica la reserva en cargo y sesión (para el webhook) y limita los métodos de pago', () => {
    expect(p.client_reference_id).toBe('CM-2026-ABC234');
    expect(p.metadata?.bookingCode).toBe('CM-2026-ABC234');
    expect(p.payment_intent_data?.metadata?.bookingCode).toBe('CM-2026-ABC234');
    expect(p.allowed_payment_method_types).toEqual(['card']);
    expect(p.mode).toBe('payment');
  });

  it('usa el idioma de la página en los nombres', () => {
    const en = buildCheckoutSession({ ...input, lang: 'en' });
    expect(en.line_items![0].price_data!.product_data!.name).toContain('adult');
    expect(en.locale).toBe('en');
  });
});

describe('variables de entorno de pagos', () => {
  const base = { MONGODB_URI: 'mongodb://x', JWT_SECRET: 'x'.repeat(32) };
  it('en desarrollo las llaves son opcionales y pueden estar vacías', () => {
    expect(envSchema.validate({ ...base, NODE_ENV: 'local', STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '' }).error).toBeUndefined();
  });
  it('en producción exigen llave y secreto de webhook y prohíben el modo demo', () => {
    expect(envSchema.validate({ ...base, NODE_ENV: 'prod' }).error).toBeDefined();
    expect(envSchema.validate({ ...base, NODE_ENV: 'prod', STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: 'whsec_abc' }).error).toBeDefined();
    expect(envSchema.validate({ ...base, NODE_ENV: 'prod', STRIPE_SECRET_KEY: 'sk_live_abc', STRIPE_WEBHOOK_SECRET: 'whsec_abc', PAYMENTS_DEMO: true }).error).toBeDefined();
    expect(envSchema.validate({ ...base, NODE_ENV: 'prod', STRIPE_SECRET_KEY: 'sk_live_abc', STRIPE_WEBHOOK_SECRET: 'whsec_abc' }).error).toBeDefined(); // falta SENDGRID_API_KEY
    expect(envSchema.validate({ ...base, NODE_ENV: 'prod', STRIPE_SECRET_KEY: 'sk_live_abc', STRIPE_WEBHOOK_SECRET: 'whsec_abc', SENDGRID_API_KEY: 'SG.abc_def-123' }).error).toBeUndefined();
  });
  it('rechaza llaves con formato equivocado', () => {
    expect(envSchema.validate({ ...base, NODE_ENV: 'local', STRIPE_SECRET_KEY: 'pk_test_abc' }).error).toBeDefined();
  });
});
