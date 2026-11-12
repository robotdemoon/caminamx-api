import type Stripe from 'stripe';
import type { Quote } from './pricing.js';

export interface SessionInput {
  code: string;
  date: string;
  lang: 'es' | 'en';
  email: string;
  quote: Pick<Quote, 'lines'>;
  siteUrl: string;
  /** Métodos permitidos (filtra los habilitados en el panel de Stripe). */
  paymentMethods: string[];
  nowSec?: number;
}

/**
 * Parámetros de Stripe Checkout Session. Función pura para poder probarla sin llamar a Stripe.
 * La suma de las líneas coincide con el total que calculó el servidor.
 */
export function buildCheckoutSession(i: SessionInput): Stripe.Checkout.SessionCreateParams {
  const base = i.siteUrl.replace(/\/$/, '');
  const now = i.nowSec ?? Math.floor(Date.now() / 1000);
  return {
    mode: 'payment',
    client_reference_id: i.code,
    customer_email: i.email,
    locale: i.lang,
    allowed_payment_method_types: i.paymentMethods as Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType[],
    line_items: i.quote.lines.map((x) => ({
      quantity: x.qty,
      price_data: { currency: 'usd', unit_amount: x.unitCents, product_data: { name: x.name[i.lang], description: `Camina México · ${i.date}` } },
    })),
    metadata: { bookingCode: i.code, date: i.date },
    payment_intent_data: { description: `Camina México ${i.code}`, metadata: { bookingCode: i.code }, receipt_email: i.email },
    // Stripe exige ≥ 30 min; la retención de cupo dura ≥ 31 min, así nunca se paga una sesión cuyo cupo ya se liberó.
    expires_at: now + 30 * 60 + 30,
    // {CHECKOUT_SESSION_ID} lo sustituye Stripe: no debe ir codificado.
    success_url: `${base}/${i.lang}/reserva?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/${i.lang}/tours?cancelled=1`,
  };
}
