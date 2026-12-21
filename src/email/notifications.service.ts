import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Tour } from '../tours/tour.schema.js';
import { EmailService } from './email.service.js';
import { applicationAck, teamNewApplication, type ApplicationMail, bookingConfirmation, guideForCustomer, guideRunAssigned, leadAck, refundNotice, subscriberWelcome, teamNewBooking, teamNewLead, testEmail, type BookingMail, type GuideMail, type LeadMail, type RunTourMail, type TourInfo } from './templates.js';

/** Compone y envía los correos del negocio. Los errores de envío se propagan solo donde importa (ver cada método). */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly email: EmailService, @InjectModel(Tour.name) private readonly tours: Model<Tour>) {}

  private async tourInfo(codes: string[]): Promise<TourInfo[]> {
    const rows = await this.tours.find({ code: { $in: codes } }).select('code duration meetingPoint').lean().exec();
    return rows.map((t) => ({ code: t.code, duration: t.duration, meetingPoint: t.meetingPoint }));
  }

  /** Confirmación al cliente con archivo de calendario. Lanza si el envío falla (para poder reintentar). */
  async customerBookingConfirmation(b: BookingMail, siteUrl: string): Promise<void> {
    const tours = await this.tourInfo(b.items.map((i) => i.tourCode));
    const m = bookingConfirmation(b, tours, { siteUrl });
    await this.email.send({
      to: b.customer.email, subject: m.subject, html: m.html, text: m.text,
      attachments: [{ filename: 'camina-reserva.ics', content: Buffer.from(m.ics).toString('base64'), type: 'text/calendar; method=PUBLISH' }],
    });
  }

  /** Aviso interno de una reserva pagada. */
  async teamBooking(b: BookingMail): Promise<void> {
    if (!this.email.team.length) return;
    const tours = await this.tourInfo(b.items.map((i) => i.tourCode));
    const m = teamNewBooking(b, tours);
    await this.email.send({ to: this.email.team, subject: m.subject, html: m.html, text: m.text, replyTo: b.customer.email });
  }

  /** Aviso de reembolso al cliente. No lanza: un fallo de correo no debe deshacer un reembolso ya hecho. */
  async refund(b: BookingMail, amountUsd: number): Promise<void> {
    try {
      const m = refundNotice(b, amountUsd);
      await this.email.send({ to: b.customer.email, subject: m.subject, html: m.html, text: m.text });
    } catch (e) {
      this.logger.error(`Aviso de reembolso falló (${b.code}): ${(e as Error).message}`);
    }
  }

  /** Acuse al lead + aviso al equipo. No lanza: el lead ya está guardado. */
  async leadReceived(l: LeadMail): Promise<void> {
    const ack = leadAck(l);
    await this.email.send({ to: l.email, subject: ack.subject, html: ack.html, text: ack.text }).catch((e) => this.logger.error(`Acuse a lead falló: ${(e as Error).message}`));
    if (this.email.team.length) {
      const t = teamNewLead(l);
      await this.email.send({ to: this.email.team, subject: t.subject, html: t.html, text: t.text, replyTo: l.email }).catch((e) => this.logger.error(`Aviso de lead falló: ${(e as Error).message}`));
    }
  }

  /** Acuse a quien se postula + aviso al equipo (sin el CV: se descarga desde Camina OS). No lanza. */
  async applicationReceived(a: ApplicationMail): Promise<void> {
    const ack = applicationAck(a);
    await this.email.send({ to: a.email, subject: ack.subject, html: ack.html, text: ack.text }).catch((e) => this.logger.error(`Acuse de postulación falló: ${(e as Error).message}`));
    if (this.email.team.length) {
      const t = teamNewApplication(a);
      await this.email.send({ to: this.email.team, subject: t.subject, html: t.html, text: t.text, replyTo: a.email }).catch((e) => this.logger.error(`Aviso de postulación falló: ${(e as Error).message}`));
    }
  }

  /**
   * Una salida tiene guía nuevo: avisa al guía (si tiene correo) y a cada cliente de la salida.
   * No lanza: la asignación ya está guardada; cada fallo se registra.
   */
  async guideAssigned(a: { guide: GuideMail; tour: RunTourMail; date: string; bookings: BookingMail[]; changedFrom?: string }): Promise<void> {
    if (a.guide.email) {
      const m = guideRunAssigned(a.guide, a.tour, a.date, a.bookings, a.changedFrom);
      await this.email.send({ to: a.guide.email, subject: m.subject, html: m.html, text: m.text }).catch((e) => this.logger.error(`Aviso al guía falló: ${(e as Error).message}`));
    }
    for (const b of a.bookings) {
      const m = guideForCustomer(b, a.guide, a.tour, !!a.changedFrom);
      await this.email.send({ to: b.customer.email, subject: m.subject, html: m.html, text: m.text }).catch((e) => this.logger.error(`Aviso de guía al cliente falló (${b.code}): ${(e as Error).message}`));
    }
  }

  /** Bienvenida al boletín. */
  async subscriberWelcome(to: string, locale: 'es' | 'en'): Promise<void> {
    const m = subscriberWelcome(locale);
    await this.email.send({ to, subject: m.subject, html: m.html, text: m.text });
  }

  async test(to: string): Promise<{ live: boolean }> {
    const m = testEmail();
    await this.email.send({ to, subject: m.subject, html: m.html, text: m.text });
    return { live: this.email.live };
  }
}
