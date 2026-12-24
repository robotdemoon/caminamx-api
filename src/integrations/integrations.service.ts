import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { StripeEvent } from '../bookings/booking.schema.js';
import { Integration, IntegrationLog, type StoredField } from './integration.schema.js';
import { IntegrationTester, type TestResult } from './integration-tester.js';
import { PROVIDERS, type FieldId, type ProviderId } from './providers.js';
import { SecretBox } from './secret-box.js';

type Values = Partial<Record<FieldId, string>>;
type Source = 'panel' | 'server' | null;
interface Loaded { value?: string; last4?: string; broken?: boolean }

/** Cada cuánto se releen las llaves, por si se cambiaron desde otra instancia de la API. */
const REFRESH_MS = 30_000;

/**
 * Llaves de Stripe y SendGrid. Las guardadas en Camina OS (cifradas en Mongo) mandan sobre las variables de entorno,
 * que quedan de respaldo. Se mantienen en memoria para que pagos y correos las lean sin ir a la base en cada uso.
 */
@Injectable()
export class IntegrationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IntegrationsService.name);
  private readonly box: SecretBox | null;
  private loaded = new Map<string, Loaded>();
  private meta = new Map<string, { updatedAt?: Date; updatedBy?: string }>();
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly config: ConfigService,
    @InjectModel(Integration.name) private readonly model: Model<Integration>,
    @InjectModel(IntegrationLog.name) private readonly logs: Model<IntegrationLog>,
    @InjectModel(StripeEvent.name) private readonly events: Model<StripeEvent>,
    private readonly tester: IntegrationTester,
  ) {
    const key = config.get<string>('INTEGRATIONS_KEY');
    this.box = key ? new SecretBox(key) : null;
    if (!this.box) this.logger.warn('INTEGRATIONS_KEY no definida: no se podrán guardar llaves desde Camina OS (se usan las del servidor).');
  }

  async onModuleInit() {
    await this.refresh();
    this.timer = setInterval(() => {
      this.refresh().catch((e) => this.logger.error(`No se pudieron releer las integraciones: ${(e as Error).message}`));
    }, REFRESH_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async refresh() {
    const docs = await this.model.find().lean().exec();
    const loaded = new Map<string, Loaded>();
    const meta = new Map<string, { updatedAt?: Date; updatedBy?: string }>();
    for (const doc of docs) {
      const spec = PROVIDERS[doc.provider as ProviderId];
      if (!spec) continue;
      meta.set(doc.provider, { updatedAt: doc.updatedAt, updatedBy: doc.updatedBy });
      for (const [f, s] of Object.entries(spec.fields)) {
        const id = `${doc.provider}.${f}`;
        const stored = doc.fields?.[f];
        if (!stored) continue;
        if (!s.secret) { loaded.set(id, { value: stored.value }); continue; }
        try {
          if (!this.box) throw new Error('falta INTEGRATIONS_KEY');
          loaded.set(id, { value: this.box.open(stored.value, id), last4: stored.last4 });
        } catch {
          // No se recurre a la variable de entorno: podría ser de otra cuenta y cobrar donde no toca.
          if (!this.loaded.get(id)?.broken) this.logger.error(`No se pudo descifrar ${id}: INTEGRATIONS_KEY no es la misma con la que se guardó.`);
          loaded.set(id, { last4: stored.last4, broken: true });
        }
      }
    }
    this.loaded = loaded;
    this.meta = meta;
  }

  /** Valor vigente: el del panel o, si no hay, el del servidor. */
  value(provider: ProviderId, field: FieldId): string | undefined {
    const l = this.loaded.get(`${provider}.${field}`);
    if (l) return l.broken ? undefined : l.value;
    return this.config.get<string>(PROVIDERS[provider].fields[field]!.env) || undefined;
  }

  private describe(provider: ProviderId) {
    const spec = PROVIDERS[provider];
    const fields = Object.entries(spec.fields).map(([id, s]) => {
      const l = this.loaded.get(`${provider}.${id}`);
      const v = this.value(provider, id as FieldId);
      const source: Source = l ? 'panel' : v ? 'server' : null;
      return { id, label: s.label, secret: s.secret, source, broken: !!l?.broken, ...(s.secret ? { last4: l?.last4 ?? v?.slice(-4) ?? null } : { value: v ?? '' }) };
    });
    const secrets = fields.filter((f) => f.secret);
    const set = secrets.filter((f) => f.source).length;
    const status = secrets.some((f) => f.broken) ? 'error'
      : !set ? 'off'
      : set < secrets.length ? 'partial'
      // Las del panel se probaron con el proveedor antes de guardarse; las del servidor no.
      : fields.find((f) => f.id === spec.key)?.source === 'panel' ? 'connected' : 'configured';
    const key = this.value(provider, spec.key);
    const m = this.meta.get(provider);
    return {
      provider, status, fields,
      mode: provider === 'stripe' && key ? (key.startsWith('sk_live_') ? 'live' : 'test') : null,
      updatedAt: m?.updatedAt ?? null, updatedBy: m?.updatedBy ?? null,
    };
  }

  /** Estado de las integraciones. Nunca incluye los secretos, solo sus últimos 4 caracteres. */
  async list() {
    await this.refresh();
    return { canSave: !!this.box, items: (Object.keys(PROVIDERS) as ProviderId[]).map((p) => this.describe(p)) };
  }

  private clean(provider: ProviderId, input: Values): Values {
    const spec = PROVIDERS[provider];
    const out: Values = {};
    for (const [f, raw] of Object.entries(input) as [FieldId, string | undefined][]) {
      if (raw === undefined) continue;
      const s = spec.fields[f];
      if (!s) throw new BadRequestException(`${spec.name} no usa ese campo`);
      const v = raw.trim();
      if (!v) continue; // vacío = sin cambios
      if (!s.pattern.test(v)) throw new BadRequestException(`${s.label}: formato incorrecto (${s.hint})`);
      out[f] = v;
    }
    return out;
  }

  /** Prueba la llave escrita o, si no se escribió ninguna, la vigente. No guarda nada. */
  async test(provider: ProviderId, input: Values): Promise<TestResult> {
    const v = this.clean(provider, input);
    const spec = PROVIDERS[provider];
    const key = v[spec.key] ?? this.value(provider, spec.key);
    if (!key) return { ok: false, message: `Falta ${spec.fields[spec.key]!.label}` };
    return this.tester.test(provider, key);
  }

  async save(provider: ProviderId, input: Values, user: { id: string; name: string }) {
    if (!this.box) throw new ServiceUnavailableException('Falta INTEGRATIONS_KEY en el servidor: sin ella no se pueden guardar llaves');
    const v = this.clean(provider, input);
    const spec = PROVIDERS[provider];
    const names = Object.keys(v) as FieldId[];
    if (!names.length) throw new BadRequestException('No hay cambios que guardar');

    // Una llave que el proveedor no acepta no se activa.
    if (v[spec.key]) {
      const r = await this.tester.test(provider, v[spec.key]!);
      if (!r.ok) throw new BadRequestException(`${r.message}. No se guardó.`);
    }
    const set: Record<string, StoredField | string> = { updatedBy: user.name };
    for (const f of names) {
      const s = spec.fields[f]!;
      set[`fields.${f}`] = s.secret ? { value: this.box.seal(v[f]!, `${provider}.${f}`), last4: v[f]!.slice(-4) } : { value: v[f]! };
    }
    await this.model.updateOne({ provider }, { $set: set, $setOnInsert: { provider } }, { upsert: true });
    await this.log(provider, user, `cambió ${names.map((f) => spec.fields[f]!.label).join(' y ')} de ${spec.name}`);
    await this.refresh();
    return this.describe(provider);
  }

  /** Borra lo guardado en el panel; vuelven a regir las variables del servidor, si existen. */
  async remove(provider: ProviderId, user: { id: string; name: string }) {
    const r = await this.model.deleteOne({ provider });
    if (r.deletedCount) await this.log(provider, user, `quitó las llaves de ${PROVIDERS[provider].name}`);
    await this.refresh();
    return this.describe(provider);
  }

  private async log(provider: ProviderId, user: { id: string; name: string }, action: string) {
    await this.logs.create({ provider, userId: user.id, userName: user.name, action });
    this.logger.log(`${user.name} ${action}`);
  }

  history() {
    return this.logs.find().sort({ createdAt: -1 }).limit(50).select('userName action createdAt').lean().exec();
  }

  /** Avisos de Stripe procesados en las últimas 24 h (los que fallan no se registran: Stripe los reintenta). */
  webhooks() {
    return this.events.find({ createdAt: { $gte: new Date(Date.now() - 86_400_000) } }).sort({ createdAt: -1 }).limit(50).select('type createdAt').lean().exec();
  }
}
