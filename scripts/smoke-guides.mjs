// Prueba de humo de guías y asignaciones por salida.
// Requiere: `npm run build`, Mongo corriendo y PAYMENTS_DEMO=true.   Uso:
//   SMOKE_DAY=2027-05-17 PAYMENTS_DEMO=true node scripts/smoke-guides.mjs
// Cada corrida debe usar un día distinto dentro del próximo año (deja reservas y guías de prueba).
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { AppModule } from '../dist/app.module.js';
import { BookingsService } from '../dist/bookings/bookings.service.js';
import { EmailService } from '../dist/email/email.service.js';
import { AssignmentsService } from '../dist/guides/assignments.service.js';
import { GuidesService } from '../dist/guides/guides.service.js';

const D = process.env.SMOKE_DAY ?? '2027-05-17';
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
const bookings = app.get(BookingsService), guides = app.get(GuidesService), asg = app.get(AssignmentsService), mail = app.get(EmailService);
const ok = (c, m) => console.log((c ? '✓ ' : '✗ FALLA ') + m);
const code = (e) => e?.response?.code;
const st = (e) => e?.getStatus?.();
const mk = (tours, lang, name, email) => ({ tours, date: D, adults: 2, kids: 0, customer: { name, email, phone: '+52 33 1111 2222', hotel: 'Hotel Demetria', tourLang: lang }, lang, acceptedTerms: true });
const pay = async (r) => { await bookings.settlePaid(r.code, 'demo'); return r.code; };

// 1) Lista de guías: sin datos bancarios para roles que no son de finanzas
const list = await guides.list(false);
ok(list.length >= 6 && list.every((g) => g.clabe === undefined), `lista de guías (${list.length}) sin CLABE para roles no financieros`);

// 2) Salidas con reservas pagadas: walk 10:00 (EN), tlaq 16:00 (ES), arch 17:00 (ES)
await pay(await bookings.checkout(mk(['walk'], 'en', 'Emily Test', 'emily@example.com')));
await pay(await bookings.checkout(mk(['tlaq'], 'es', 'Familia Prueba', 'familia@example.com')));
await pay(await bookings.checkout(mk(['arch'], 'es', 'Luis Prueba', 'luis@example.com')));

// 3) Guía de prueba con correo para verificar los avisos
const g = await guides.create({ name: 'Guía QA', email: `qa${Date.now()}@example.com`, languages: ['ES', 'EN'] });
ok(!!g.code && g.email.includes('@'), `guía creado (${g.code})`);
const sent0 = mail.outbox.length;

// 4) Asignación básica + avisos (guía + cliente)
let r = await asg.set({ tourCode: 'walk', date: D, guideCode: g.code });
ok(r.assignment?.guideCode === g.code && r.warnings.length === 0, 'asigna walk 10:00 sin avisos');
await new Promise((res) => setTimeout(res, 300));
const subj = mail.outbox.slice(sent0).map((m) => m.subject);
ok(subj.some((s) => s.startsWith('Nueva salida')), `correo al guía: ${subj.find((s) => s.startsWith('Nueva salida'))}`);
ok(subj.some((s) => s.startsWith('Your guide will be')), 'correo al cliente (en inglés) con quién será su guía');

// 5) Mismo guía otra vez: sin correos nuevos (idempotente)
const sent1 = mail.outbox.length;
await asg.set({ tourCode: 'walk', date: D, guideCode: g.code });
await new Promise((res) => setTimeout(res, 200));
ok(mail.outbox.length === sent1, 'reasignar al mismo guía no reenvía correos');

// 6) Sin choque: tlaq 16:00–18:30 con walk 10:00–12:00
r = await asg.set({ tourCode: 'tlaq', date: D, guideCode: g.code });
ok(!!r.assignment, 'mismo guía en dos salidas que no se traslapan');
// 7) Con choque: arch 17:00 se traslapa con tlaq 16:00–18:30
const clash = await asg.set({ tourCode: 'arch', date: D, guideCode: g.code }).catch((e) => e);
ok(st(clash) === 409 && code(clash) === 'GUIDE_BUSY', `choque de horario → ${code(clash)}: ${clash?.response?.message}`);

// 8) Vacaciones puntuales
await guides.update(g.code, { unavailable: [{ from: D, to: D, reason: 'vacaciones' }] });
const vac = await asg.set({ tourCode: 'arch', date: D, guideCode: g.code }).catch((e) => e);
ok(st(vac) === 409 && code(vac) === 'GUIDE_UNAVAILABLE', `fecha no disponible → ${code(vac)}`);
await guides.update(g.code, { unavailable: [] });

// 9) Guía inactivo
await guides.update(g.code, { status: 'inactive' });
const inact = await asg.set({ tourCode: 'arch', date: D, guideCode: g.code }).catch((e) => e);
ok(st(inact) === 409 && code(inact) === 'GUIDE_INACTIVE', `guía inactivo → ${code(inact)}`);
// Dar de baja libera las salidas futuras del guía (quedan sin guía para reasignar)
ok((await asg.list(D, D)).length === 0, 'dar de baja a un guía libera sus salidas futuras');
await guides.update(g.code, { status: 'active' });

// 10) Avisos que no bloquean: idioma y día habitual
const es = await guides.create({ name: 'Solo Español QA', languages: ['ES'], days: [false, false, false, false, false, false, false] });
r = await asg.set({ tourCode: 'walk', date: D, guideCode: es.code }); // la reserva de walk pidió inglés
ok(r.warnings.some((w) => w.code === 'LANGUAGE') && r.warnings.some((w) => w.code === 'DAY_OFF'), `avisos: ${r.warnings.map((w) => w.code).join(', ')}`);
ok(r.assignment?.guideCode === es.code, 'los avisos no impiden asignar');

// 11) Cambio de guía: avisa que cambió (y el guía anterior queda libre)
const sent2 = mail.outbox.length;
await asg.set({ tourCode: 'walk', date: D, guideCode: g.code });
await new Promise((res) => setTimeout(res, 300));
ok(mail.outbox.slice(sent2).some((m) => m.subject.startsWith('Cambio de guía')), 'cambio de guía → correo "Cambio de guía"');

// 12) Quitar asignación y listar
await asg.set({ tourCode: 'walk', date: D, guideCode: null });
const all = await asg.list(D, D);
ok(all.length === 0, `tras quitar la asignación no queda ninguna (${all.map((a) => a.tourCode)})`);

// 13) Validaciones
ok(st(await asg.set({ tourCode: 'walk', date: '2020-01-01', guideCode: g.code }).catch((e) => e)) === 400, 'fecha pasada → 400');
ok(st(await asg.set({ tourCode: 'nope', date: D, guideCode: g.code }).catch((e) => e)) === 404, 'tour inexistente → 404');
ok(st(await asg.set({ tourCode: 'walk', date: D, guideCode: 'zzz' }).catch((e) => e)) === 404, 'guía inexistente → 404');
ok(st(await asg.set({ tourCode: 'walk', date: '2027-02-30', guideCode: g.code }).catch((e) => e)) === 400, 'fecha imposible → 400');

await app.close();
