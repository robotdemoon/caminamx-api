import type { ConfigService } from '@nestjs/config';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { IntegrationsService } from '../integrations/integrations.service.js';
import { EmailService } from './email.service.js';
import { buildIcs, localToUtc, parseHours } from './ics.js';
import { bookingConfirmation, guideForCustomer, guideRunAssigned, leadAck, refundNotice, teamNewBooking, teamNewLead, type BookingMail, type TourInfo } from './templates.js';

const booking = (over: Partial<BookingMail> = {}): BookingMail => ({
  code: 'CM-2026-ABC234', date: '2026-12-10', lang: 'es', adults: 2, kids: 1, ship: 'home',
  items: [
    { tourCode: 'walk', name: { es: 'Guadalajara Walking Tour', en: 'Guadalajara Walking Tour' }, hour: '10:00' },
    { tourCode: 'tlaq', name: { es: 'Tlaquepaque, Pueblo Mágico', en: 'Tlaquepaque, Magical Town' }, hour: '16:00' },
  ],
  merch: [{ id: 'tee', name: { es: 'Playera Camina GDL', en: 'Camina GDL tee' }, size: 'M', qty: 1, unitUsd: 24 }],
  customer: { name: 'Ana Pérez', email: 'ana@example.com', phone: '+52 33 1111 2222', hotel: 'Hotel Demetria' },
  amounts: { adultsUsd: 126, kidsUsd: 41, merchUsd: 24, shippingUsd: 9, totalUsd: 200 },
  payment: { paymentIntentId: 'pi_123' },
  ...over,
});
const tours: TourInfo[] = [
  { code: 'walk', duration: '2 h', meetingPoint: { es: 'Plaza de Armas', en: 'Plaza de Armas' } },
  { code: 'tlaq', duration: '2.5 h', meetingPoint: { es: 'Jardín Hidalgo', en: 'Jardín Hidalgo' } },
];

describe('confirmación de reserva (cliente)', () => {
  it('en español incluye código, fecha, total, punto de encuentro y la política de 48 h', () => {
    const m = bookingConfirmation(booking(), tours, { siteUrl: 'https://caminamexico.com' });
    expect(m.subject).toContain('CM-2026-ABC234');
    expect(m.subject).toContain('Reserva confirmada');
    for (const s of ['CM-2026-ABC234', 'jueves', '$200 USD', 'Plaza de Armas', 'Jardín Hidalgo', 'paraguas amarillo', '48 horas', 'Playera Camina GDL (M)', 'Envío a domicilio', '2 adultos · 1 niño']) {
      expect(m.html, s).toContain(s);
    }
    expect(m.text).toContain('CM-2026-ABC234');
  });

  it('en inglés traduce asunto y contenido', () => {
    const m = bookingConfirmation(booking({ lang: 'en' }), tours, { siteUrl: 'https://caminamexico.com' });
    expect(m.subject).toContain('Booking confirmed');
    expect(m.html).toContain('Thursday');
    expect(m.html).toContain('yellow umbrella');
    expect(m.html).toContain('2 adults · 1 child');
    expect(m.html).not.toContain('Reserva confirmada');
  });

  it('escapa el HTML de los datos que escribe el cliente', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const m = bookingConfirmation(booking({ customer: { name: evil, email: 'a@b.com', phone: '+52 33 1111 2222' } }), tours, { siteUrl: 'x' });
    expect(m.html).not.toContain(evil);
    expect(m.html).toContain('&lt;img');
    const t = teamNewBooking(booking({ customer: { name: evil, email: 'a@b.com', phone: '+52 33 1111 2222', hotel: evil } }), tours);
    expect(t.html).not.toContain(evil);
  });

  it('sin merch no muestra el bloque de merch', () => {
    const m = bookingConfirmation(booking({ merch: [], ship: 'tour' }), tours, { siteUrl: 'x' });
    expect(m.html).not.toContain('Tu merch');
  });
});

describe('archivo de calendario', () => {
  it('un evento por experiencia, en UTC (Guadalajara = UTC-6) y con la duración del tour', () => {
    const { ics } = bookingConfirmation(booking(), tours, { siteUrl: 'x' });
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261210T160000Z'); // 10:00 locales
    expect(ics).toContain('DTEND:20261210T180000Z'); // 2 h
    expect(ics).toContain('DTSTART:20261210T220000Z'); // 16:00 locales
    expect(ics).toContain('DTEND:20261211T003000Z'); // 2.5 h, cruza la medianoche UTC
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('las líneas largas se pliegan a 75 octetos y las comas/puntos y coma se escapan', () => {
    const ics = buildIcs([{ uid: 'u', startUtc: new Date('2026-12-10T16:00:00Z'), durationHours: 1, summary: 'Tour, con; coma', location: 'x'.repeat(200), description: 'd' }]);
    expect(ics).toContain('Tour\\, con\\; coma');
    for (const line of ics.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });

  it('interpreta horas y duraciones de los tours', () => {
    expect(localToUtc('2026-12-10', '8:00').toISOString()).toBe('2026-12-10T14:00:00.000Z');
    expect(parseHours('2.5 h')).toBe(2.5);
    expect(parseHours('7 h')).toBe(7);
    expect(parseHours(undefined)).toBe(2);
  });
});

describe('otros correos', () => {
  it('reembolso total y parcial', () => {
    expect(refundNotice(booking(), 200).html).toContain('total');
    expect(refundNotice(booking(), 50).html).toContain('parcial');
    expect(refundNotice(booking({ lang: 'en' }), 50).subject).toContain('Refund');
  });

  it('el lead recibe acuse en su idioma y el equipo recibe el detalle, con las notas escapadas', () => {
    const lead = { name: 'Luis', email: 'luis@empresa.com', company: 'ACME', pax: 80, eventType: 'congress', notes: '<script>alert(1)</script>', locale: 'en' };
    expect(leadAck(lead).subject).toContain('We received');
    expect(leadAck(lead).html).toContain('Congress');
    const t = teamNewLead(lead);
    expect(t.subject).toContain('ACME');
    expect(t.html).not.toContain('<script>');
    expect(t.html).toContain('&lt;script&gt;');
  });
});

describe('EmailService en modo vista previa (sin llave de SendGrid)', () => {
  const make = (extra: Record<string, unknown> = {}) =>
    new EmailService({ get: (k: string) => ({ NODE_ENV: 'local', ...extra })[k] } as unknown as ConfigService, { value: () => undefined } as unknown as IntegrationsService);

  it('no envía: guarda el correo en el buzón de pruebas y como archivo HTML', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'camina-mail-'));
    const svc = make({ EMAIL_PREVIEW_DIR: dir, EMAIL_TEAM_TO: 'a@x.com, b@x.com' });
    expect(svc.live).toBe(false);
    expect(svc.team).toEqual(['a@x.com', 'b@x.com']);
    const m = bookingConfirmation(booking(), tours, { siteUrl: 'x' });
    await svc.send({ to: 'ana@example.com', subject: m.subject, html: m.html, text: m.text, attachments: [{ filename: 'camina-reserva.ics', content: Buffer.from(m.ics).toString('base64'), type: 'text/calendar' }] });
    expect(svc.outbox).toHaveLength(1);
    expect(svc.outbox[0].to).toEqual(['ana@example.com']);
    const files = readdirSync(dir);
    expect(files.some((f) => f.endsWith('.html'))).toBe(true);
    expect(files.some((f) => f.endsWith('.ics'))).toBe(true);
    const html = files.find((f) => f.endsWith('.html'))!;
    expect(readFileSync(join(dir, html), 'utf8')).toContain('VISTA PREVIA');
    expect(existsSync(dir)).toBe(true);
  });

  it('no hace nada si no hay destinatarios', async () => {
    const svc = make();
    await svc.send({ to: [], subject: 's', html: 'h', text: 't' });
    expect(svc.outbox).toHaveLength(0);
  });

  it('en producción falla con un aviso claro en vez de dar el correo por enviado', async () => {
    const svc = make({ NODE_ENV: 'prod' });
    await expect(svc.send({ to: 'x@y.com', subject: 's', html: 'h', text: 't' })).rejects.toThrow('falta la llave de SendGrid');
    expect(svc.outbox).toHaveLength(0);
  });
});

describe('correos de asignación de guía', () => {
  const guide = { name: 'Georgia', email: 'g@example.com', languages: ['EN', 'ES'], bio: { es: 'Londinense, tapatía adoptiva.', en: 'Londoner, adopted Tapatía.' } };
  const tour = { code: 'walk', name: { es: 'Guadalajara Walking Tour', en: 'Guadalajara Walking Tour' }, hour: '10:00', duration: '2 h', meetingPoint: { es: 'Plaza de Armas', en: 'Plaza de Armas' } };

  it('al guía: detalle del grupo, punto de encuentro y contacto; escapa datos del cliente', () => {
    const evil = '<b onmouseover=x>';
    const m = guideRunAssigned(guide, tour, '2026-12-10', [booking(), booking({ code: 'CM-2026-ZZZ999', customer: { name: evil, email: 'a@b.com', phone: '+52 33 9999 0000', tourLang: 'en' } })]);
    expect(m.subject).toContain('Nueva salida');
    for (const s of ['Plaza de Armas', '6 personas', 'Español + English', 'Hotel Demetria', 'Playera Camina GDL (M)']) expect(m.html, s).toContain(s);
    expect(m.html).not.toContain(evil);
    expect(guideRunAssigned(guide, tour, '2026-12-10', [booking()], 'Nayeli').subject).toContain('Cambio de guía');
  });

  it('al cliente: quién será su guía, en su idioma, y distingue cambio de guía', () => {
    const es = guideForCustomer(booking(), guide, tour, false);
    expect(es.subject).toContain('Tu guía será Georgia');
    expect(es.html).toContain('Londinense');
    expect(es.html).toContain('paraguas amarillo');
    const en = guideForCustomer(booking({ lang: 'en' }), guide, tour, true);
    expect(en.subject).toContain('Your guide changed');
    expect(en.html).toContain('Londoner');
    expect(en.html).not.toContain('Londinense');
  });
});
