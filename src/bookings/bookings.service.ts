import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { randomInt } from 'node:crypto';
import { Model } from 'mongoose';
import type Stripe from 'stripe';
import { Tour } from '../tours/tour.schema.js';
import { Booking, BookingDocument, Slot, StripeEvent } from './booking.schema.js';
import { CheckoutDto, RefundDto } from './dto/checkout.dto.js';
import { PricedTour, quote } from './pricing.js';
import { NotificationsService } from '../email/notifications.service.js';
import { buildCheckoutSession } from './stripe-session.js';
import { StripeService } from './stripe.service.js';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O/1/I/L
const TZ = 'America/Mexico_City';

type TourLean = Tour & { _id: unknown };

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);
  private readonly holdMinutes: number;
  private readonly siteUrl: string;

  constructor(
    @InjectModel(Booking.name) private readonly bookings: Model<Booking>,
    @InjectModel(Slot.name) private readonly slots: Model<Slot>,
    @InjectModel(StripeEvent.name) private readonly events: Model<StripeEvent>,
    @InjectModel(Tour.name) private readonly tours: Model<Tour>,
    private readonly stripe: StripeService,
    private readonly notify: NotificationsService,
    config: ConfigService,
  ) {
    this.holdMinutes = config.get<number>('BOOKING_HOLD_MINUTES', 31);
    this.siteUrl = config.get<string>('SITE_URL', 'http://localhost:3000').replace(/\/$/, '');
  }

  // ───────────────────────── utilidades ─────────────────────────
  private today(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); // YYYY-MM-DD
  }

  private assertDate(date: string) {
    const d = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) throw new BadRequestException('Fecha inválida');
    if (date < this.today()) throw new BadRequestException('La fecha ya pasó');
    const max = new Date(Date.now() + 366 * 86_400_000).toISOString().slice(0, 10);
    if (date > max) throw new BadRequestException('Fecha demasiado lejana');
  }

  private async newCode(): Promise<string> {
    const year = this.today().slice(0, 4);
    for (let i = 0; i < 8; i++) {
      const suffix = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
      const code = `CM-${year}-${suffix}`;
      if (!(await this.bookings.exists({ code }))) return code;
    }
    throw new ConflictException('No se pudo generar el código de reserva');
  }

  // ───────────────────────── cupo (slots) ─────────────────────────
  /** Reserva `pax` lugares en cada tour/día de forma atómica; si alguno falla, revierte los anteriores. */
  private async reserve(tours: { code: string; maxGroup: number }[], date: string, pax: number) {
    const done: string[] = [];
    for (const t of tours) {
      if (pax > t.maxGroup) throw new ConflictException(`El grupo máximo de ${t.code} es ${t.maxGroup}`);
      try {
        // Solo coincide si queda cupo; si no coincide, el upsert choca con el índice único → sin cupo.
        const r = await this.slots.updateOne(
          { tourCode: t.code, date, reserved: { $lte: t.maxGroup - pax } },
          { $inc: { reserved: pax } },
          { upsert: true },
        );
        if (!r.matchedCount && !r.upsertedCount) throw Object.assign(new Error('full'), { code: 11000 });
        done.push(t.code);
      } catch (e) {
        for (const code of done) await this.slots.updateOne({ tourCode: code, date }, { $inc: { reserved: -pax } });
        if ((e as { code?: number }).code === 11000) throw new ConflictException({ message: 'Ya no hay lugares para esa fecha', code: 'SOLD_OUT', tour: t.code });
        throw e;
      }
    }
  }

  /** Libera el cupo de una reserva (una sola vez, aunque se llame repetido). */
  private async release(b: BookingDocument | (Booking & { _id: unknown })) {
    const r = await this.bookings.findOneAndUpdate({ _id: b._id, slotsHeld: true }, { slotsHeld: false });
    if (!r) return;
    const pax = b.adults + b.kids;
    for (const it of b.items) await this.slots.updateOne({ tourCode: it.tourCode, date: b.date }, { $inc: { reserved: -pax } });
  }

  /** Marca como expiradas las reservas sin pagar cuya retención venció y devuelve su cupo. */
  async expireStale() {
    const stale = await this.bookings.find({ status: 'pending_payment', holdUntil: { $lt: new Date() } }).select('_id').lean().exec();
    for (const s of stale) {
      const b = await this.bookings.findOneAndUpdate({ _id: s._id, status: 'pending_payment' }, { status: 'expired' }, { new: true });
      if (b) await this.release(b);
    }
  }

  /** Lugares libres por día (mínimo entre los tours elegidos) para un mes YYYY-MM. */
  async availability(codes: string[], month: string) {
    if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequestException('month debe ser YYYY-MM');
    if (!codes.length || codes.length > 6) throw new BadRequestException('tours requerido');
    await this.expireStale();
    const tours = await this.tours.find({ code: { $in: codes }, published: true }).select('code maxGroup').lean().exec();
    if (!tours.length) throw new NotFoundException('Tour no encontrado');
    const taken = await this.slots.find({ tourCode: { $in: tours.map((t) => t.code) }, date: { $regex: `^${month}-` } }).lean().exec();
    const [y, m] = month.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    const out: Record<string, number> = {};
    for (let d = 1; d <= days; d++) {
      const date = `${month}-${String(d).padStart(2, '0')}`;
      out[date] = Math.min(...tours.map((t) => t.maxGroup - (taken.find((s) => s.tourCode === t.code && s.date === date)?.reserved ?? 0)));
    }
    return out;
  }

  // ───────────────────────── checkout ─────────────────────────
  async checkout(dto: CheckoutDto) {
    if (!this.stripe.demo && !this.stripe.configured) this.stripe.client; // lanza 503
    await this.expireStale();
    this.assertDate(dto.date);

    const found = (await this.tours.find({ code: { $in: dto.tours }, published: true }).lean().exec()) as TourLean[];
    if (found.length !== dto.tours.length) throw new BadRequestException('Alguno de los tours no está disponible');
    const picked = [...found].sort((a, b) => a.slot - b.slot);
    // Un tour por bloque horario; el día completo (4) no se combina con otros.
    const slotsUsed = picked.map((t) => t.slot);
    if (new Set(slotsUsed).size !== slotsUsed.length || (slotsUsed.includes(4) && picked.length > 1)) {
      throw new BadRequestException('Elige un solo tour por bloque horario');
    }

    const pax = dto.adults + dto.kids;
    const priced: PricedTour[] = picked.map((t) => ({ code: t.code, slug: t.slug, hour: t.hour, priceUsd: t.priceUsd, name: t.name }));
    const q = quote({ tours: priced, adults: dto.adults, kids: dto.kids, merch: dto.merch ?? [], ship: dto.ship ?? 'tour' });

    const code = await this.newCode();
    await this.reserve(picked, dto.date, pax);

    const booking = await this.bookings.create({
      code,
      status: 'pending_payment',
      date: dto.date,
      lang: dto.lang,
      items: priced.map((t) => ({ tourCode: t.code, tourSlug: t.slug, name: t.name, hour: t.hour, priceUsd: t.priceUsd })),
      adults: dto.adults,
      kids: dto.kids,
      merch: q.merchLines,
      ship: dto.ship ?? 'tour',
      customer: { ...dto.customer, email: dto.customer.email.toLowerCase() },
      amounts: { adultsUsd: q.adultsUsd, kidsUsd: q.kidsUsd, merchUsd: q.merchUsd, shippingUsd: q.shippingUsd, totalUsd: q.totalUsd },
      payment: { provider: this.stripe.demo && !this.stripe.configured ? 'demo' : 'stripe' },
      slotsHeld: true,
      holdUntil: new Date(Date.now() + this.holdMinutes * 60_000),
    });

    // Modo demo (solo desarrollo, sin llave de Stripe): no hay cobro; la confirmación se resuelve en /bookings/confirm.
    if (this.stripe.demo && !this.stripe.configured) {
      const sessionId = `demo_${code}`;
      await this.bookings.updateOne({ _id: booking._id }, { 'payment.sessionId': sessionId });
      return { code, demo: true, url: this.successUrl(dto.lang, sessionId) };
    }

    try {
      const session = await this.stripe.client.checkout.sessions.create(
        buildCheckoutSession({ code, date: dto.date, lang: dto.lang, email: dto.customer.email, quote: q, siteUrl: this.siteUrl, paymentMethods: this.stripe.paymentMethods }),
        { idempotencyKey: `checkout-${code}` },
      );
      await this.bookings.updateOne({ _id: booking._id }, { 'payment.sessionId': session.id });
      return { code, demo: false, url: session.url };
    } catch (e) {
      // Si Stripe falla, no dejamos cupo retenido.
      await this.bookings.updateOne({ _id: booking._id }, { status: 'cancelled', note: 'Error al crear la sesión de pago' });
      await this.release(booking);
      this.logger.error(`Stripe checkout falló para ${code}: ${(e as Error).message}`);
      throw new ConflictException('No se pudo iniciar el pago. Inténtalo de nuevo.');
    }
  }

  private successUrl(lang: string, sessionId: string) {
    return `${this.siteUrl}/${lang}/reserva?session_id=${encodeURIComponent(sessionId)}`;
  }

  // ───────────────────────── confirmación pública ─────────────────────────
  /** Datos mínimos para la pantalla de confirmación (no incluye contacto del cliente). */
  private toPublic(b: Booking) {
    return {
      code: b.code, status: b.status, date: b.date, lang: b.lang, adults: b.adults, kids: b.kids,
      items: b.items.map((i) => ({ tourCode: i.tourCode, name: i.name, hour: i.hour })),
      ship: b.ship,
      merch: b.merch.map((m) => ({ id: m.id, name: m.name, size: m.size, qty: m.qty })),
      totalUsd: b.amounts.totalUsd,
    };
  }

  /** El navegador vuelve de Stripe con ?session_id; si el webhook aún no llegó, se verifica el pago directamente. */
  async confirm(sessionId: string) {
    if (!/^(cs_(test|live)_[A-Za-z0-9]+|demo_CM-\d{4}-[A-Z0-9]{6})$/.test(sessionId)) throw new BadRequestException('session_id inválido');
    let b = await this.bookings.findOne({ 'payment.sessionId': sessionId }).lean().exec();
    if (!b) throw new NotFoundException('Reserva no encontrada');

    if (b.status === 'pending_payment') {
      if (sessionId.startsWith('demo_')) {
        if (this.stripe.demo && b.payment?.provider === 'demo') await this.settlePaid(b.code, 'demo');
      } else if (this.stripe.configured) {
        const s = await this.stripe.client.checkout.sessions.retrieve(sessionId);
        if (s.payment_status === 'paid') await this.settlePaid(b.code, typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id);
      }
      b = await this.bookings.findOne({ code: b.code }).lean().exec();
    }
    return this.toPublic(b as Booking);
  }

  // ───────────────────────── pagos / webhook ─────────────────────────
  /** Pasa la reserva a «pagada». Idempotente; si el pago llegó tarde (reserva ya expirada) intenta recuperar el cupo o reembolsa. */
  async settlePaid(code: string, paymentIntentId?: string) {
    const set = { status: 'paid' as const, 'payment.paidAt': new Date(), ...(paymentIntentId ? { 'payment.paymentIntentId': paymentIntentId } : {}) };
    const fresh = await this.bookings.findOneAndUpdate({ code, status: 'pending_payment' }, { $set: set }, { new: true });
    if (fresh) {
      this.logger.log(`Reserva ${code} pagada`);
      void this.sendPaidEmails(code);
      return fresh;
    }
    const b = await this.bookings.findOne({ code });
    if (!b || b.status === 'paid' || b.status === 'refunded') return b;

    // Pago tardío de una reserva expirada/cancelada.
    const tours = await this.tours.find({ code: { $in: b.items.map((i) => i.tourCode) } }).select('code maxGroup').lean().exec();
    try {
      await this.reserve(tours, b.date, b.adults + b.kids);
      await this.bookings.updateOne({ _id: b._id }, { $set: { ...set, slotsHeld: true }, $unset: { holdUntil: 1 } });
      this.logger.warn(`Reserva ${code}: pago tardío, cupo recuperado`);
      void this.sendPaidEmails(code);
    } catch {
      this.logger.warn(`Reserva ${code}: pago tardío sin cupo; reembolso automático`);
      await this.bookings.updateOne({ _id: b._id }, { $set: { ...set, note: 'Pago tardío sin cupo; reembolsado automáticamente' } });
      await this.doRefund(b.code, undefined, 'pago tardío sin cupo').catch((e) => this.logger.error(`Reembolso automático falló (${code}): ${(e as Error).message}`));
    }
    return this.bookings.findOne({ code });
  }

  /**
   * Correos de una reserva pagada: confirmación al cliente (con .ics) y aviso al equipo.
   * Cada uno se «reclama» de forma atómica para no duplicarse si el webhook llega repetido; si el envío falla,
   * la marca se quita y se puede reintentar con `resendConfirmation`. Nunca bloquea ni revierte el pago.
   */
  async sendPaidEmails(code: string, force = false) {
    const run = async (flag: 'confirmationAt' | 'teamAt', send: (b: Booking) => Promise<void>) => {
      const key = `emails.${flag}`;
      const b = force
        ? await this.bookings.findOne({ code, status: 'paid' }).lean().exec()
        : await this.bookings.findOneAndUpdate({ code, status: 'paid', [key]: { $exists: false } }, { $set: { [key]: new Date() } }, { new: true }).lean().exec();
      if (!b) return;
      try {
        await send(b as Booking);
        if (force) await this.bookings.updateOne({ code }, { $set: { [key]: new Date() } });
      } catch (e) {
        await this.bookings.updateOne({ code }, { $unset: { [key]: 1 } });
        this.logger.error(`Correo ${flag} de ${code} falló: ${(e as Error).message}`);
      }
    };
    await run('confirmationAt', (b) => this.notify.customerBookingConfirmation(b, this.siteUrl));
    await run('teamAt', (b) => this.notify.teamBooking(b));
  }

  /** Reenvío manual de la confirmación al cliente (panel). */
  async resendConfirmation(code: string) {
    const b = await this.bookings.findOne({ code }).lean().exec();
    if (!b) throw new NotFoundException('Reserva no encontrada');
    if (b.status !== 'paid') throw new BadRequestException('Solo se confirman reservas pagadas');
    await this.notify.customerBookingConfirmation(b as Booking, this.siteUrl);
    await this.bookings.updateOne({ code }, { $set: { 'emails.confirmationAt': new Date() } });
    return { sent: true, to: b.customer.email };
  }

  private async expireBooking(code: string) {
    const b = await this.bookings.findOneAndUpdate({ code, status: 'pending_payment' }, { status: 'expired' }, { new: true });
    if (b) await this.release(b);
  }

  /** Procesa un evento de Stripe ya verificado. Los duplicados se ignoran. */
  async handleEvent(event: Stripe.Event): Promise<{ duplicate?: boolean; handled: boolean }> {
    try {
      await this.events.create({ eventId: event.id, type: event.type });
    } catch (e) {
      if ((e as { code?: number }).code === 11000) return { duplicate: true, handled: false };
      throw e;
    }
    try {
      switch (event.type) {
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded': {
          const s = event.data.object as Stripe.Checkout.Session;
          const code = s.client_reference_id ?? s.metadata?.bookingCode;
          if (code && s.payment_status === 'paid') await this.settlePaid(code, typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id);
          return { handled: true };
        }
        case 'checkout.session.expired':
        case 'checkout.session.async_payment_failed': {
          const s = event.data.object as Stripe.Checkout.Session;
          const code = s.client_reference_id ?? s.metadata?.bookingCode;
          if (code) await this.expireBooking(code);
          return { handled: true };
        }
        case 'charge.refunded': {
          const c = event.data.object as Stripe.Charge;
          const pi = typeof c.payment_intent === 'string' ? c.payment_intent : c.payment_intent?.id;
          if (!pi) return { handled: false };
          const b = await this.bookings.findOne({ 'payment.paymentIntentId': pi });
          if (!b) return { handled: false };
          const refundedUsd = c.amount_refunded / 100;
          const full = c.refunded || refundedUsd >= b.amounts.totalUsd;
          await this.bookings.updateOne({ _id: b._id }, { 'payment.refundedUsd': refundedUsd, ...(full ? { status: 'refunded' } : {}) });
          if (full) await this.release(b);
          return { handled: true };
        }
        default:
          return { handled: false };
      }
    } catch (e) {
      // Permite que Stripe reintente el evento.
      await this.events.deleteOne({ eventId: event.id });
      throw e;
    }
  }

  // ───────────────────────── administración ─────────────────────────
  async list(f: { status?: string; from?: string; to?: string; q?: string }) {
    const filter: Record<string, unknown> = {};
    if (f.status && ['pending_payment', 'paid', 'cancelled', 'refunded', 'expired'].includes(f.status)) filter.status = f.status;
    if (f.from || f.to) filter.date = { ...(f.from ? { $gte: String(f.from) } : {}), ...(f.to ? { $lte: String(f.to) } : {}) };
    if (typeof f.q === 'string' && f.q.trim()) {
      const rx = new RegExp(f.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ code: rx }, { 'customer.name': rx }, { 'customer.email': rx }];
    }
    return this.bookings.find(filter).sort({ createdAt: -1 }).limit(300).lean().exec();
  }

  async get(code: string) {
    const b = await this.bookings.findOne({ code }).lean().exec();
    if (!b) throw new NotFoundException('Reserva no encontrada');
    return b;
  }

  /** Reembolso total o parcial desde el panel. */
  async refund(code: string, dto: RefundDto) {
    const b = await this.doRefund(code, dto.amountUsd, dto.reason);
    return b;
  }

  private async doRefund(code: string, amountUsd?: number, reason?: string) {
    const b = await this.bookings.findOne({ code });
    if (!b) throw new NotFoundException('Reserva no encontrada');
    if (b.status !== 'paid') throw new BadRequestException('Solo se reembolsan reservas pagadas');
    const already = b.payment?.refundedUsd ?? 0;
    const remaining = b.amounts.totalUsd - already;
    const amount = amountUsd ?? remaining;
    if (amount <= 0 || amount > remaining) throw new BadRequestException(`El monto debe estar entre 1 y ${remaining} USD`);

    if (b.payment?.provider === 'stripe') {
      if (!b.payment.paymentIntentId) throw new BadRequestException('La reserva no tiene un pago de Stripe asociado');
      await this.stripe.client.refunds.create(
        { payment_intent: b.payment.paymentIntentId, amount: Math.round(amount * 100), reason: 'requested_by_customer', metadata: { bookingCode: code, note: reason ?? '' } },
        { idempotencyKey: `refund-${code}-${already}-${amount}` },
      );
    }
    const total = already + amount;
    const full = total >= b.amounts.totalUsd;
    const updated = await this.bookings.findOneAndUpdate(
      { _id: b._id },
      { 'payment.refundedUsd': total, ...(full ? { status: 'refunded' } : {}), ...(reason ? { note: reason } : {}) },
      { new: true },
    );
    if (full) await this.release(b);
    if (updated) void this.notify.refund(updated as unknown as Booking, amount);
    return updated;
  }
}
