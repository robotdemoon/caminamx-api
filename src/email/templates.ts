import { buildIcs, localToUtc, parseHours, type IcsEvent } from './ics.js';

export type Lang = 'es' | 'en';
export interface Rendered { subject: string; html: string; text: string }

/** Forma mínima de una reserva (documento lean de Mongo). */
export interface BookingMail {
  code: string; date: string; lang: string; adults: number; kids: number; ship: 'tour' | 'home';
  items: { tourCode: string; name: { es: string; en: string }; hour: string }[];
  merch: { id: string; name: { es: string; en: string }; size?: string; qty: number; unitUsd: number }[];
  customer: { name: string; email: string; phone: string; hotel?: string; tourLang?: string };
  amounts: { adultsUsd: number; kidsUsd: number; merchUsd: number; shippingUsd: number; totalUsd: number };
  payment?: { paymentIntentId?: string; refundedUsd?: number };
}
export interface TourInfo { code: string; duration?: string; meetingPoint: { es: string; en: string } }

export const WHATSAPP = '523315007635';
export const WHATSAPP_LABEL = '+52 33 1500 7635';
export const SUPPORT_EMAIL = 'contact@caminamexico.com';

// ───────────────────────── utilidades ─────────────────────────
export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const usd = (n: number) => `$${n.toLocaleString('en-US')} USD`;
const L = (l: string): Lang => (l === 'en' ? 'en' : 'es');
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function longDate(date: string, lang: Lang) {
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-MX' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}
const shortDate = (date: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

function paxText(b: Pick<BookingMail, 'adults' | 'kids'>, lang: Lang) {
  const a = lang === 'es' ? (b.adults === 1 ? 'adulto' : 'adultos') : b.adults === 1 ? 'adult' : 'adults';
  const k = lang === 'es' ? (b.kids === 1 ? 'niño' : 'niños') : b.kids === 1 ? 'child' : 'children';
  return `${b.adults} ${a}${b.kids ? ` · ${b.kids} ${k}` : ''}`;
}

// ───────────────────────── diseño base ─────────────────────────
const INK = '#141414';
const YELLOW = '#ffe500';
const BG = '#f6f5f1';

function layout(o: { lang: Lang; preheader: string; title: string; body: string; footerNote?: string }): string {
  const es = o.lang === 'es';
  return `<!doctype html>
<html lang="${o.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:${BG};font-family:Archivo,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:${INK}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:${INK};padding:20px 28px"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${YELLOW};margin-right:10px;vertical-align:middle"></span><span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:-.02em;vertical-align:middle">Camina México</span></td></tr>
<tr><td style="padding:32px 28px 8px">${o.body}</td></tr>
<tr><td style="padding:8px 28px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid rgba(20,20,20,.1)"><tr><td style="padding-top:18px;font-size:13px;line-height:1.6;color:#6b6b66">
${o.footerNote ? `<p style="margin:0 0 10px">${o.footerNote}</p>` : ''}
${es ? '¿Dudas? Escríbenos' : 'Questions? Write to us'}: <a href="https://wa.me/${WHATSAPP}" style="color:${INK};font-weight:600">WhatsApp ${WHATSAPP_LABEL}</a> · <a href="mailto:${SUPPORT_EMAIL}" style="color:${INK};font-weight:600">${SUPPORT_EMAIL}</a><br>
Camina GDL · Guadalajara, Jalisco · Women owned ☂
</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
}

const h1 = (t: string) => `<h1 style="margin:0 0 14px;font-size:30px;line-height:1.05;letter-spacing:-.03em;font-weight:700">${t}</h1>`;
const p = (t: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55">${t}</p>`;
const card = (inner: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};border-radius:14px;margin:0 0 20px"><tr><td style="padding:18px 20px">${inner}</td></tr></table>`;
const button = (href: string, label: string) => `<a href="${esc(href)}" style="display:inline-block;background:${INK};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:999px">${esc(label)}</a>`;
const kv = (k: string, v: string) => `<tr><td style="padding:3px 0;font-size:13px;color:#6b6b66;width:130px;vertical-align:top">${k}</td><td style="padding:3px 0;font-size:15px;font-weight:600">${v}</td></tr>`;

function merchRows(b: BookingMail, lang: Lang) {
  return b.merch.map((m) => ({ label: `${m.qty} × ${m.name[lang]}${m.size ? ` (${m.size})` : ''}`, usd: m.unitUsd * m.qty }));
}

// ───────────────────────── reserva confirmada (cliente) ─────────────────────────
export function bookingConfirmation(b: BookingMail, tours: TourInfo[], opts: { siteUrl: string }): Rendered & { ics: string } {
  const lang = L(b.lang);
  const es = lang === 'es';
  const t = (code: string) => tours.find((x) => x.code === code);

  const experiences = b.items
    .map((it) => {
      const info = t(it.tourCode);
      return `<tr><td style="padding:10px 0;border-top:1px solid rgba(20,20,20,.08)">
<span style="display:inline-block;background:${YELLOW};border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700">${esc(it.hour)}</span>
<span style="font-size:17px;font-weight:700;margin-left:6px">${esc(it.name[lang])}</span>
${info ? `<div style="font-size:14px;color:#4a4a46;margin-top:4px">📍 ${esc(info.meetingPoint[lang])}${info.duration ? ` · ${esc(info.duration)}` : ''}</div>` : ''}
</td></tr>`;
    })
    .join('');

  const merch = merchRows(b, lang);
  const merchBlock = merch.length
    ? `<p style="margin:18px 0 6px;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b6b66">${es ? 'Tu merch' : 'Your merch'}</p>
${merch.map((m) => `<div style="font-size:15px;padding:2px 0">${esc(m.label)}</div>`).join('')}
<div style="font-size:13px;color:#6b6b66;margin-top:6px">${b.ship === 'home' ? (es ? 'Envío a domicilio · 3–5 días en México. Te escribiremos para confirmar la dirección.' : 'Home delivery · 3–5 days in Mexico. We will write to confirm your address.') : es ? 'Te lo entrega tu guía en el tour, sin costo de envío.' : 'Your guide hands it to you on the tour, no shipping cost.'}</div>`
    : '';

  const waText = encodeURIComponent(es ? `Hola, tengo una duda sobre mi reserva ${b.code}` : `Hi, I have a question about my booking ${b.code}`);
  const body =
    h1(es ? '¡Reserva confirmada!' : 'Booking confirmed!') +
    p(es ? `Hola ${esc(firstName(b.customer.name))}, ya tienes lugar. Aquí está todo lo que necesitas.` : `Hi ${esc(firstName(b.customer.name))}, your spot is secured. Here is everything you need.`) +
    card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${kv(es ? 'Código' : 'Code', `<span style="font-size:20px;letter-spacing:.04em">${esc(b.code)}</span>`)}${kv(es ? 'Fecha' : 'Date', esc(longDate(b.date, lang)))}${kv(es ? 'Personas' : 'Guests', esc(paxText(b, lang)))}${kv(es ? 'Total pagado' : 'Total paid', esc(usd(b.amounts.totalUsd)))}</table>`) +
    `<p style="margin:0 0 4px;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b6b66">${es ? 'Tu día' : 'Your day'}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px">${experiences}</table>` +
    merchBlock +
    `<p style="margin:26px 0 8px;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b6b66">${es ? 'Qué sigue' : 'What happens next'}</p>
<ul style="margin:0 0 20px;padding-left:20px;font-size:15px;line-height:1.7">
<li>${es ? 'Tu guía te escribe por WhatsApp un día antes con el punto exacto.' : 'Your guide messages you on WhatsApp the day before with the exact spot.'}</li>
<li>${es ? 'Busca el <b>paraguas amarillo</b> ☂ en el punto de encuentro.' : 'Look for the <b>yellow umbrella</b> ☂ at the meeting point.'}</li>
<li>${es ? 'Lleva zapatos cómodos y agua.' : 'Bring comfortable shoes and water.'}</li>
<li>${es ? '<b>Cancelación gratis hasta 48 horas antes</b>: responde este correo o escríbenos por WhatsApp.' : '<b>Free cancellation up to 48 hours before</b>: reply to this email or write us on WhatsApp.'}</li>
</ul>
<p style="margin:0 0 24px">${button(`https://wa.me/${WHATSAPP}?text=${waText}`, es ? 'Escribir por WhatsApp' : 'Message us on WhatsApp')}</p>
<p style="margin:0 0 8px;font-size:13px;color:#6b6b66">${es ? 'Adjuntamos un archivo para agregar el tour a tu calendario.' : 'We attached a file to add the tour to your calendar.'}</p>`;

  const text = [
    es ? '¡Reserva confirmada!' : 'Booking confirmed!',
    '',
    `${es ? 'Código' : 'Code'}: ${b.code}`,
    `${es ? 'Fecha' : 'Date'}: ${longDate(b.date, lang)}`,
    `${es ? 'Personas' : 'Guests'}: ${paxText(b, lang)}`,
    ...b.items.map((it) => `- ${it.hour} ${it.name[lang]}${t(it.tourCode) ? ` — ${t(it.tourCode)!.meetingPoint[lang]}` : ''}`),
    ...merch.map((m) => `- ${m.label}`),
    `${es ? 'Total pagado' : 'Total paid'}: ${usd(b.amounts.totalUsd)}`,
    '',
    es ? 'Tu guía te escribe por WhatsApp un día antes. Busca el paraguas amarillo. Cancelación gratis hasta 48 h antes.' : 'Your guide messages you on WhatsApp the day before. Look for the yellow umbrella. Free cancellation up to 48 h before.',
    `WhatsApp ${WHATSAPP_LABEL} · ${SUPPORT_EMAIL}`,
  ].join('\n');

  const events: IcsEvent[] = b.items.map((it, i) => {
    const info = t(it.tourCode);
    return {
      uid: `${b.code}-${i}@caminamexico.com`,
      startUtc: localToUtc(b.date, it.hour),
      durationHours: parseHours(info?.duration),
      summary: `${it.name[lang]} · Camina México`,
      location: info?.meetingPoint[lang] ?? 'Guadalajara, Jalisco',
      description: `${es ? 'Reserva' : 'Booking'} ${b.code}. ${es ? 'Busca el paraguas amarillo.' : 'Look for the yellow umbrella.'} WhatsApp ${WHATSAPP_LABEL}`,
    };
  });

  return {
    subject: es ? `Reserva confirmada · ${b.code} · ${shortDate(b.date, lang)}` : `Booking confirmed · ${b.code} · ${shortDate(b.date, lang)}`,
    html: layout({ lang, preheader: es ? `Tu tour del ${shortDate(b.date, lang)} está confirmado. Código ${b.code}.` : `Your tour on ${shortDate(b.date, lang)} is confirmed. Code ${b.code}.`, title: es ? 'Reserva confirmada' : 'Booking confirmed', body }),
    text,
    ics: buildIcs(events),
  };
}

// ───────────────────────── aviso al equipo: reserva pagada ─────────────────────────
export function teamNewBooking(b: BookingMail, tours: TourInfo[]): Rendered {
  const merch = merchRows(b, 'es');
  const pi = b.payment?.paymentIntentId;
  const stripeUrl = pi?.startsWith('pi_') ? `https://dashboard.stripe.com/payments/${pi}` : '';
  const body =
    h1('Nueva reserva pagada') +
    card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${kv('Código', esc(b.code))}${kv('Fecha', esc(longDate(b.date, 'es')))}${kv('Personas', esc(paxText(b, 'es')))}${kv('Total', esc(usd(b.amounts.totalUsd)))}
</table>`) +
    `<p style="margin:0 0 6px;font-weight:700">Experiencias</p>
${b.items.map((it) => `<div style="font-size:15px;padding:2px 0">${esc(it.hour)} · ${esc(it.name.es)}${tours.find((x) => x.code === it.tourCode) ? ` <span style="color:#6b6b66">— ${esc(tours.find((x) => x.code === it.tourCode)!.meetingPoint.es)}</span>` : ''}</div>`).join('')}
${merch.length ? `<p style="margin:16px 0 6px;font-weight:700">Merch (${b.ship === 'home' ? 'envío a domicilio' : 'entrega en el tour'})</p>${merch.map((m) => `<div style="font-size:15px">${esc(m.label)}</div>`).join('')}` : ''}
<p style="margin:18px 0 6px;font-weight:700">Cliente</p>
${card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${kv('Nombre', esc(b.customer.name))}${kv('Correo', `<a href="mailto:${esc(b.customer.email)}" style="color:${INK}">${esc(b.customer.email)}</a>`)}${kv('Teléfono', `<a href="https://wa.me/${esc(b.customer.phone.replace(/\D/g, ''))}" style="color:${INK}">${esc(b.customer.phone)}</a>`)}${kv('Hotel / pickup', esc(b.customer.hotel || '—'))}${kv('Idioma del tour', esc(b.customer.tourLang === 'en' ? 'English' : 'Español'))}</table>`)}
${stripeUrl ? p(`<a href="${esc(stripeUrl)}" style="color:${INK};font-weight:700">Ver el pago en Stripe →</a>`) : ''}`;
  return {
    subject: `Nueva reserva pagada · ${b.code} · ${shortDate(b.date, 'es')} · ${usd(b.amounts.totalUsd)}`,
    html: layout({ lang: 'es', preheader: `${b.customer.name} · ${paxText(b, 'es')} · ${shortDate(b.date, 'es')}`, title: 'Nueva reserva pagada', body }),
    text: `Nueva reserva pagada ${b.code}\n${longDate(b.date, 'es')} · ${paxText(b, 'es')} · ${usd(b.amounts.totalUsd)}\n${b.items.map((i) => `${i.hour} ${i.name.es}`).join('\n')}\nCliente: ${b.customer.name} · ${b.customer.email} · ${b.customer.phone}`,
  };
}

// ───────────────────────── reembolso (cliente) ─────────────────────────
export function refundNotice(b: BookingMail, amountUsd: number): Rendered {
  const lang = L(b.lang);
  const es = lang === 'es';
  const full = amountUsd >= b.amounts.totalUsd;
  const body =
    h1(es ? 'Tu reembolso está en camino' : 'Your refund is on its way') +
    p(es ? `Hola ${esc(firstName(b.customer.name))}, procesamos un reembolso ${full ? 'total' : 'parcial'} de tu reserva.` : `Hi ${esc(firstName(b.customer.name))}, we processed a ${full ? 'full' : 'partial'} refund for your booking.`) +
    card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${kv(es ? 'Reserva' : 'Booking', esc(b.code))}${kv(es ? 'Fecha del tour' : 'Tour date', esc(shortDate(b.date, lang)))}${kv(es ? 'Reembolso' : 'Refund', esc(usd(amountUsd)))}</table>`) +
    p(es ? 'El banco suele reflejarlo en <b>5 a 10 días hábiles</b>, según tu tarjeta. Si algo no cuadra, responde este correo.' : 'Your bank usually shows it within <b>5 to 10 business days</b>, depending on your card. If anything looks off, just reply to this email.') +
    p(es ? 'Esperamos verte pronto por Guadalajara ☂' : 'We hope to see you in Guadalajara soon ☂');
  return {
    subject: es ? `Reembolso de tu reserva ${b.code}` : `Refund for your booking ${b.code}`,
    html: layout({ lang, preheader: es ? `Reembolso de ${usd(amountUsd)}` : `Refund of ${usd(amountUsd)}`, title: es ? 'Reembolso' : 'Refund', body }),
    text: es ? `Reembolso ${full ? 'total' : 'parcial'} de ${usd(amountUsd)} para la reserva ${b.code}. El banco lo refleja en 5–10 días hábiles.` : `${full ? 'Full' : 'Partial'} refund of ${usd(amountUsd)} for booking ${b.code}. Your bank shows it in 5–10 business days.`,
  };
}

// ───────────────────────── leads DMC ─────────────────────────
export interface LeadMail { name: string; company?: string; email: string; phone?: string; tentativeDate?: Date | string; pax?: number; eventType?: string; notes?: string; locale?: string }
const EVENT: Record<string, { es: string; en: string }> = {
  incentive: { es: 'Incentivo', en: 'Incentive' }, congress: { es: 'Congreso', en: 'Congress' }, wedding: { es: 'Boda', en: 'Wedding' }, team_building: { es: 'Team building', en: 'Team building' },
};

export function leadAck(l: LeadMail): Rendered {
  const lang = L(l.locale ?? 'es');
  const es = lang === 'es';
  const body =
    h1(es ? 'Recibimos tu solicitud' : 'We received your request') +
    p(es ? `Hola ${esc(firstName(l.name))}, gracias por escribirle a Camina Grupos. Nuestro equipo te responderá con una propuesta preliminar en <b>menos de 24 horas hábiles</b>.` : `Hi ${esc(firstName(l.name))}, thanks for contacting Camina Groups. Our team will reply with a preliminary proposal within <b>24 business hours</b>.`) +
    card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${l.eventType ? kv(es ? 'Evento' : 'Event', esc(EVENT[l.eventType]?.[lang] ?? l.eventType)) : ''}${l.pax ? kv(es ? 'Personas' : 'Guests', esc(l.pax)) : ''}${l.tentativeDate ? kv(es ? 'Fecha tentativa' : 'Tentative date', esc(shortDate(new Date(l.tentativeDate).toISOString().slice(0, 10), lang))) : ''}</table>`) +
    p(es ? 'Mientras tanto puedes escribirnos por WhatsApp si quieres adelantar detalles.' : 'In the meantime you can message us on WhatsApp if you want to share more details.') +
    `<p style="margin:0 0 20px">${button(`https://wa.me/${WHATSAPP}`, es ? 'Escribir por WhatsApp' : 'Message us on WhatsApp')}</p>`;
  return {
    subject: es ? 'Recibimos tu solicitud · Camina Grupos' : 'We received your request · Camina Groups',
    html: layout({ lang, preheader: es ? 'Te respondemos en menos de 24 horas hábiles.' : 'We will reply within 24 business hours.', title: es ? 'Camina Grupos' : 'Camina Groups', body }),
    text: es ? `Recibimos tu solicitud. Te respondemos en menos de 24 h hábiles. WhatsApp ${WHATSAPP_LABEL}` : `We received your request. We reply within 24 business hours. WhatsApp ${WHATSAPP_LABEL}`,
  };
}

export function teamNewLead(l: LeadMail): Rendered {
  const when = l.tentativeDate ? shortDate(new Date(l.tentativeDate).toISOString().slice(0, 10), 'es') : '—';
  const body =
    h1('Nuevo lead de Grupos') +
    card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${kv('Nombre', esc(l.name))}${kv('Empresa', esc(l.company || '—'))}${kv('Correo', `<a href="mailto:${esc(l.email)}" style="color:${INK}">${esc(l.email)}</a>`)}${kv('Teléfono', esc(l.phone || '—'))}
${kv('Evento', esc(l.eventType ? EVENT[l.eventType]?.es ?? l.eventType : '—'))}${kv('Personas', esc(l.pax ?? '—'))}${kv('Fecha tentativa', esc(when))}${kv('Idioma', esc(l.locale === 'en' ? 'English' : 'Español'))}
</table>`) +
    (l.notes ? `<p style="margin:0 0 6px;font-weight:700">Notas</p><p style="margin:0 0 16px;font-size:15px;line-height:1.55;white-space:pre-wrap">${esc(l.notes)}</p>` : '') +
    p('Respuesta prometida al cliente: <b>menos de 24 horas hábiles</b>.');
  return {
    subject: `Nuevo lead de Grupos · ${l.company || l.name}${l.pax ? ` · ${l.pax} pax` : ''}`,
    html: layout({ lang: 'es', preheader: `${l.name} · ${l.eventType ? EVENT[l.eventType]?.es : 'evento'}`, title: 'Nuevo lead de Grupos', body }),
    text: `Nuevo lead de Grupos\n${l.name} · ${l.company ?? ''} · ${l.email} · ${l.phone ?? ''}\n${l.notes ?? ''}`,
  };
}

// ───────────────────────── postulaciones ─────────────────────────
export interface ApplicationMail { name: string; whatsapp: string; email: string; message: string; locale?: string }

export function applicationAck(a: ApplicationMail): Rendered {
  const lang = L(a.locale ?? 'es');
  const es = lang === 'es';
  const body =
    h1(es ? 'Recibimos tu postulación' : 'We received your application') +
    p(es ? `Hola ${esc(firstName(a.name))}, gracias por querer ser parte del equipo Camina. Revisaremos tu CV y te contactaremos por WhatsApp o correo.` : `Hi ${esc(firstName(a.name))}, thanks for wanting to join the Camina team. We will review your CV and contact you on WhatsApp or by email.`);
  return {
    subject: es ? 'Recibimos tu postulación · Camina México' : 'We received your application · Camina México',
    html: layout({ lang, preheader: es ? 'Gracias por querer ser parte del equipo.' : 'Thanks for wanting to join the team.', title: es ? 'Postulación' : 'Application', body }),
    text: es ? 'Recibimos tu postulación. Te contactaremos por WhatsApp o correo.' : 'We received your application. We will contact you on WhatsApp or by email.',
  };
}

export function teamNewApplication(a: ApplicationMail): Rendered {
  const body =
    h1('Nueva postulación') +
    card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${kv('Nombre', esc(a.name))}${kv('Correo', `<a href="mailto:${esc(a.email)}" style="color:${INK}">${esc(a.email)}</a>`)}${kv('WhatsApp', esc(a.whatsapp))}${kv('Idioma', a.locale === 'en' ? 'English' : 'Español')}</table>`) +
    `<p style="margin:0 0 6px;font-weight:700">Por qué quiere ser parte</p><p style="margin:0 0 16px;font-size:15px;line-height:1.55;white-space:pre-wrap">${esc(a.message)}</p>` +
    p('El CV se descarga desde Camina OS → Postulaciones.');
  return {
    subject: `Nueva postulación · ${a.name}`,
    html: layout({ lang: 'es', preheader: `${a.name} quiere ser parte del equipo`, title: 'Nueva postulación', body }),
    text: `Nueva postulación\n${a.name} · ${a.email} · ${a.whatsapp}\n${a.message}\nCV en Camina OS → Postulaciones.`,
  };
}

// ───────────────────────── prueba de configuración ─────────────────────────
export function testEmail(): Rendered {
  const body = h1('Correo de prueba ✓') + p('Si estás leyendo esto, SendGrid está bien configurado y los correos de <b>Camina México</b> llegan correctamente.');
  return { subject: 'Prueba de correo · Camina México', html: layout({ lang: 'es', preheader: 'Configuración de correo correcta', title: 'Prueba', body }), text: 'Correo de prueba: SendGrid está bien configurado.' };
}

// ───────────────────────── asignación de guía ─────────────────────────
export interface GuideMail { name: string; email?: string; phone?: string; languages: string[]; bio?: { es: string; en: string } }
export interface RunTourMail { code: string; name: { es: string; en: string }; hour: string; duration?: string; meetingPoint: { es: string; en: string } }

/** Aviso al guía: qué salida lleva y a quién (nombres, pax, idioma, hotel, teléfono). */
export function guideRunAssigned(guide: GuideMail, tour: RunTourMail, date: string, bookings: BookingMail[], changedFrom?: string): Rendered {
  const pax = bookings.reduce((a, b) => a + b.adults + b.kids, 0);
  const rows = bookings
    .map(
      (b) => `<tr><td style="padding:10px 0;border-top:1px solid rgba(20,20,20,.08)">
<div style="font-size:16px;font-weight:700">${esc(b.customer.name)} <span style="font-weight:600;color:#6b6b66">· ${esc(paxText(b, 'es'))} · ${esc(b.customer.tourLang === 'en' ? 'English' : 'Español')}</span></div>
<div style="font-size:14px;color:#4a4a46;margin-top:3px">📍 ${esc(b.customer.hotel || 'Punto de encuentro del tour')} · <a href="https://wa.me/${esc(b.customer.phone.replace(/\D/g, ''))}" style="color:${INK}">${esc(b.customer.phone)}</a></div>
${b.merch.length ? `<div style="font-size:13px;color:#6b6b66;margin-top:3px">Merch para entregar: ${esc(b.merch.map((m) => `${m.qty} × ${m.name.es}${m.size ? ` (${m.size})` : ''}`).join(', '))}${b.ship === 'home' ? ' (se envía a domicilio)' : ''}</div>` : ''}
</td></tr>`,
    )
    .join('');
  const langs = [...new Set(bookings.map((b) => (b.customer.tourLang === 'en' ? 'English' : 'Español')))].join(' + ');
  const body =
    h1(changedFrom ? 'Te asignaron una salida (cambio de guía)' : 'Tienes una nueva salida') +
    p(`Hola ${esc(firstName(guide.name))}, ${changedFrom ? `esta salida pasó a ti (antes la llevaba ${esc(changedFrom)})` : 'se te asignó esta salida'}. Aquí está todo lo que necesitas.`) +
    card(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${kv('Experiencia', esc(tour.name.es))}${kv('Fecha', esc(longDate(date, 'es')))}${kv('Hora', esc(tour.hour + (tour.duration ? ` · ${tour.duration}` : '')))}${kv('Punto de encuentro', esc(tour.meetingPoint.es))}${kv('Grupo', esc(`${pax} personas · ${bookings.length} ${bookings.length === 1 ? 'reserva' : 'reservas'}`))}${kv('Idioma', esc(langs || '—'))}</table>`) +
    `<p style="margin:0 0 4px;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b6b66">Tu grupo</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px">${rows}</table>` +
    p('Los clientes recibieron un correo avisándoles que serás su guía; escríbeles por WhatsApp un día antes con el punto exacto. Lleva el paraguas amarillo ☂');
  return {
    subject: `${changedFrom ? 'Cambio de guía' : 'Nueva salida'}: ${tour.name.es} · ${shortDate(date, 'es')} ${tour.hour}`,
    html: layout({ lang: 'es', preheader: `${tour.name.es} · ${shortDate(date, 'es')} ${tour.hour} · ${pax} personas`, title: 'Nueva salida', body }),
    text: `${changedFrom ? 'Cambio de guía' : 'Nueva salida'}: ${tour.name.es}\n${longDate(date, 'es')} ${tour.hour}\n${tour.meetingPoint.es}\n${pax} personas\n${bookings.map((b) => `- ${b.customer.name} (${paxText(b, 'es')}) ${b.customer.phone} ${b.customer.hotel ?? ''}`).join('\n')}`,
  };
}

/** Aviso al cliente: quién será su guía. */
export function guideForCustomer(b: BookingMail, guide: GuideMail, tour: RunTourMail, changed: boolean): Rendered {
  const lang = L(b.lang);
  const es = lang === 'es';
  const it = b.items.find((i) => i.tourCode === tour.code);
  const bio = guide.bio?.[lang]?.trim();
  const body =
    h1(es ? (changed ? 'Cambió tu guía' : 'Ya tienes guía') : changed ? 'Your guide has changed' : 'Your guide is set') +
    p(es ? `Hola ${esc(firstName(b.customer.name))}, tu guía para <b>${esc(it?.name.es ?? tour.name.es)}</b> el ${esc(shortDate(b.date, lang))} será:` : `Hi ${esc(firstName(b.customer.name))}, your guide for <b>${esc(it?.name.en ?? tour.name.en)}</b> on ${esc(shortDate(b.date, lang))} will be:`) +
    card(`<div style="font-size:24px;font-weight:700;letter-spacing:-.02em">${esc(guide.name)}</div><div style="font-size:14px;color:#6b6b66;margin-top:2px">${esc(guide.languages.join(' · '))}</div>${bio ? `<p style="margin:12px 0 0;font-size:15px;line-height:1.55">${esc(bio)}</p>` : ''}`) +
    p(es ? `${esc(firstName(guide.name))} te escribirá por WhatsApp un día antes con el punto exacto. Nos vemos en <b>${esc(tour.meetingPoint.es)}</b> a las <b>${esc(it?.hour ?? tour.hour)}</b>: busca el <b>paraguas amarillo</b> ☂` : `${esc(firstName(guide.name))} will message you on WhatsApp the day before with the exact spot. See you at <b>${esc(tour.meetingPoint.en)}</b> at <b>${esc(it?.hour ?? tour.hour)}</b>: look for the <b>yellow umbrella</b> ☂`) +
    `<p style="margin:0 0 8px;font-size:13px;color:#6b6b66">${es ? 'Reserva' : 'Booking'} ${esc(b.code)}</p>`;
  return {
    subject: es ? `${changed ? 'Cambió tu guía' : 'Tu guía será'} ${guide.name} · ${shortDate(b.date, lang)}` : `${changed ? 'Your guide changed' : 'Your guide will be'} ${guide.name} · ${shortDate(b.date, lang)}`,
    html: layout({ lang, preheader: es ? `${guide.name} será tu guía el ${shortDate(b.date, lang)}` : `${guide.name} will be your guide on ${shortDate(b.date, lang)}`, title: es ? 'Tu guía' : 'Your guide', body }),
    text: es ? `Tu guía para ${tour.name.es} el ${shortDate(b.date, lang)} será ${guide.name}. Te escribirá por WhatsApp un día antes.` : `Your guide for ${tour.name.en} on ${shortDate(b.date, lang)} will be ${guide.name}. They will message you on WhatsApp the day before.`,
  };
}

// ───────────────────────── boletín ─────────────────────────
export function subscriberWelcome(lang: Lang): Rendered {
  const es = lang === 'es';
  const body =
    h1(es ? '¡Bienvenid@ a Camina!' : 'Welcome to Camina!') +
    p(es ? 'Gracias por suscribirte. Cada 15 días te contamos una historia de Guadalajara: comida, cultura, itinerarios y lo que no cuentan las placas.' : 'Thanks for subscribing. Every two weeks we share a story from Guadalajara: food, culture, itineraries and what the plaques leave out.') +
    p(es ? 'Mientras llega la primera, puedes leer el blog o armar tu día en la ciudad.' : 'While you wait for the first one, you can read the blog or build your day in the city.') +
    `<p style="margin:0 0 20px">${button('https://caminamexico.com/' + lang + '/blog', es ? 'Leer el blog' : 'Read the blog')}</p>`;
  return {
    subject: es ? 'Gracias por suscribirte · Camina México' : 'Thanks for subscribing · Camina México',
    html: layout({ lang, preheader: es ? 'Una historia de Guadalajara, cada 15 días.' : 'A story from Guadalajara, every two weeks.', title: es ? 'Bienvenid@' : 'Welcome', body }),
    text: es ? 'Gracias por suscribirte al blog de Camina México. Una historia de Guadalajara, cada 15 días.' : 'Thanks for subscribing to the Camina México blog. A story from Guadalajara, every two weeks.',
  };
}
