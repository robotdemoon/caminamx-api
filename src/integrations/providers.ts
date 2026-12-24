export type ProviderId = 'stripe' | 'sendgrid';
export type FieldId = 'secretKey' | 'webhookSecret' | 'apiKey' | 'from';

export interface FieldSpec {
  /** Variable de entorno que sirve de respaldo cuando no hay valor guardado en el panel. */
  env: string;
  label: string;
  secret: boolean;
  pattern: RegExp;
  hint: string;
}

/** Integraciones que se configuran desde Camina OS y los campos de cada una. */
export const PROVIDERS: Record<ProviderId, { name: string; key: FieldId; fields: Partial<Record<FieldId, FieldSpec>> }> = {
  stripe: {
    name: 'Stripe',
    key: 'secretKey',
    fields: {
      secretKey: { env: 'STRIPE_SECRET_KEY', label: 'Secret key', secret: true, pattern: /^sk_(test|live)_[A-Za-z0-9]+$/, hint: 'empieza con sk_test_ o sk_live_' },
      webhookSecret: { env: 'STRIPE_WEBHOOK_SECRET', label: 'Webhook signing secret', secret: true, pattern: /^whsec_[A-Za-z0-9]+$/, hint: 'empieza con whsec_' },
    },
  },
  sendgrid: {
    name: 'SendGrid',
    key: 'apiKey',
    fields: {
      apiKey: { env: 'SENDGRID_API_KEY', label: 'API key', secret: true, pattern: /^SG\.[A-Za-z0-9._-]+$/, hint: 'empieza con SG.' },
      from: { env: 'EMAIL_FROM', label: 'Remitente', secret: false, pattern: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/, hint: 'un correo, por ejemplo contact@caminamexico.com' },
    },
  },
};

export const isProvider = (id: string): id is ProviderId => Object.hasOwn(PROVIDERS, id);
