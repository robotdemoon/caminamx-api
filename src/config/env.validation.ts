import Joi from 'joi';
import { INTEGRATIONS_KEY_RE } from '../integrations/secret-box.js';

export const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('local', 'dev', 'prod', 'test').default('local'),
  PORT: Joi.number().default(4000),
  MONGODB_URI: Joi.string().required(),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('8h'),
  CORS_ORIGIN: Joi.string().default('*'),
  SWAGGER_ENABLED: Joi.boolean().default(true),
  UPLOADS_DIR: Joi.string().default('./uploads'),
  // CV de postulaciones (datos personales): carpeta privada, fuera de UPLOADS_DIR.
  CV_DIR: Joi.string().default('./private/cv'),
  // Cifra las llaves guardadas desde Camina OS (`openssl rand -hex 32`). Sin ella no se pueden guardar.
  INTEGRATIONS_KEY: Joi.string().pattern(INTEGRATIONS_KEY_RE).allow(''),
  // ── Pagos (Stripe) ──
  // Las llaves de Stripe y SendGrid son opcionales aquí: también se guardan (cifradas) desde Camina OS → Integraciones.
  // Sin ellas la API arranca con pagos y correos apagados, para poder entrar a ponerlas.
  STRIPE_SECRET_KEY: Joi.string().pattern(/^sk_(test|live)_[A-Za-z0-9]+$/).allow(''),
  STRIPE_WEBHOOK_SECRET: Joi.string().pattern(/^whsec_[A-Za-z0-9]+$/).allow(''),
  STRIPE_PAYMENT_METHODS: Joi.string().default('card'),
  SITE_URL: Joi.string().uri().default('http://localhost:3000'),
  BOOKING_HOLD_MINUTES: Joi.number().min(31).max(1440).default(31),
  // Solo desarrollo: confirma reservas sin cobrar. Prohibido en producción.
  PAYMENTS_DEMO: Joi.boolean().default(false).when('NODE_ENV', { is: 'prod', then: Joi.valid(false) }),
  // ── Correo (SendGrid) ──
  SENDGRID_API_KEY: Joi.string().pattern(/^SG\.[A-Za-z0-9._-]+$/).allow(''),
  EMAIL_FROM: Joi.string().email().allow(''),
  EMAIL_FROM_NAME: Joi.string().allow(''),
  EMAIL_REPLY_TO: Joi.string().email().allow(''),
  // Una o varias direcciones separadas por coma que reciben avisos de reservas y leads.
  EMAIL_TEAM_TO: Joi.string().allow(''),
  EMAIL_PREVIEW_DIR: Joi.string().allow(''),
  SEED_ADMIN_EMAIL: Joi.string().email().optional(),
  SEED_ADMIN_PASSWORD: Joi.string().min(8).optional(),
  SEED_SUPERADMIN_EMAIL: Joi.string().email().allow('').optional(),
  SEED_SUPERADMIN_PASSWORD: Joi.string().min(10).allow('').optional(),
});
