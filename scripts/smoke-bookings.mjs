// Prueba de humo de reservas (cupo, concurrencia, expiración, pagos tardíos, reembolsos).
// Requiere: `npm run build`, Mongo corriendo y PAYMENTS_DEMO=true.   Uso:
//   SMOKE_MONTH=2027-04 PAYMENTS_DEMO=true node scripts/smoke-bookings.mjs
// Cada corrida debe usar un mes distinto dentro del próximo año (deja reservas de prueba en la base de datos).
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { AppModule } from '../dist/app.module.js';
import { BookingsService } from '../dist/bookings/bookings.service.js';
import { Booking } from '../dist/bookings/booking.schema.js';

const M = process.env.SMOKE_MONTH ?? '2027-04';
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
const svc = app.get(BookingsService);
const model = app.get(getModelToken(Booking.name));
const mk = (tours, date, adults = 1, kids = 0) => ({ tours, date, adults, kids, customer: { name: 'QA', email: 'qa@example.com', phone: '+52 33 0000 0000' }, lang: 'es', acceptedTerms: true });
const ok = (c, m) => console.log((c ? '✓ ' : '✗ FALLA ') + m);
const status = (e) => e?.getStatus?.();

// 1) Concurrencia: 25 reservas de 1 persona al mismo tiempo; "pubs" tiene 20 lugares.
const D = M + '-22';
const res = await Promise.allSettled(Array.from({ length: 25 }, () => svc.checkout(mk(['pubs'], D))));
const good = res.filter((r) => r.status === 'fulfilled');
const bad = res.filter((r) => r.status === 'rejected');
ok(good.length === 20 && bad.length === 5, `concurrencia: ${good.length} aceptadas / ${bad.length} rechazadas (esperado 20/5)`);
ok(bad.every((r) => r.reason?.response?.code === 'SOLD_OUT'), 'las rechazadas dicen SOLD_OUT');
let av = await svc.availability(['pubs'], M);
ok(av[D] === 0, `cupo restante ${av[D]} (esperado 0)`);

// 2) Rollback: tlaq casi lleno; pedir walk+tlaq para 2 → tlaq falla y walk NO debe quedar retenido
const D2 = M + '-23';
await svc.checkout(mk(['tlaq'], D2, 19));
const r2 = await svc.checkout(mk(['walk', 'tlaq'], D2, 2)).catch((e) => e);
ok(status(r2) === 409 && r2?.response?.tour === 'tlaq', 'no cabe en tlaq (19+2 > 20) → 409 indicando el tour');
const walkAv = (await svc.availability(['walk'], M))[D2];
ok(walkAv === 20, `rollback: walk sigue con ${walkAv}/20 (no quedó cupo retenido)`);
const big = await svc.checkout(mk(['teq'], M + '-26', 14)).catch((e) => e);
ok(status(big) === 409, 'un grupo mayor al máximo del tour (teq: 13) → 409');

// 3) Expiración: vence la retención → vuelve el cupo
await model.updateMany({ date: D, status: 'pending_payment' }, { holdUntil: new Date(Date.now() - 1000) });
av = await svc.availability(['pubs'], M);
ok(av[D] === 20, `tras expirar, cupo restante ${av[D]} (esperado 20)`);
const expired = await model.countDocuments({ date: D, status: 'expired' });
ok(expired === 20, `${expired} reservas marcadas como expiradas`);

// 4) Pago tardío (el webhook llega después de expirar) con cupo libre → se recupera la reserva
const RUN = Date.now();
const evt = (id, type, obj) => ({ id: id + '_' + RUN, type, data: { object: obj } });
const late = await model.findOne({ date: D, status: 'expired' });
await svc.handleEvent(evt('evt_late_1', 'checkout.session.completed', { client_reference_id: late.code, payment_status: 'paid', payment_intent: 'pi_late' }));
const lateAfter = await model.findOne({ code: late.code });
ok(lateAfter.status === 'paid' && lateAfter.slotsHeld === true, `pago tardío con cupo → ${lateAfter.status}`);
av = await svc.availability(['pubs'], M);
ok(av[D] === 19, `cupo ocupado de nuevo (${av[D]}/20 libres)`);

// 5) Evento duplicado se ignora
const dup = await svc.handleEvent(evt('evt_late_1', 'checkout.session.completed', { client_reference_id: late.code, payment_status: 'paid', payment_intent: 'pi_late' }));
ok(dup.duplicate === true, 'evento duplicado ignorado');

// 6) Pago tardío SIN cupo → reembolso automático
await Promise.all(Array.from({ length: 19 }, () => svc.checkout(mk(['pubs'], D))));
av = await svc.availability(['pubs'], M);
ok(av[D] === 0, 'el día vuelve a estar lleno');
const late2 = await model.findOne({ date: D, status: 'expired' });
await svc.handleEvent(evt('evt_late_2', 'checkout.session.completed', { client_reference_id: late2.code, payment_status: 'paid', payment_intent: 'pi_late2' }));
const l2 = await model.findOne({ code: late2.code });
ok(l2.status === 'refunded', `pago tardío sin cupo → ${l2.status} (${l2.note})`);

// 7) Reembolso parcial y total desde el panel (en modo demo no llama a Stripe)
const D3 = M + '-24';
const paid = await svc.checkout(mk(['walk'], D3, 2));
await svc.settlePaid(paid.code, 'demo');
let r = await svc.refund(paid.code, { amountUsd: 10 });
ok(r.status === 'paid' && r.payment.refundedUsd === 10, 'reembolso parcial $10: sigue pagada');
r = await svc.refund(paid.code, {});
ok(r.status === 'refunded' && r.payment.refundedUsd === 38, `reembolso del resto: ${r.status}, total $${r.payment.refundedUsd}`);
ok((await svc.availability(['walk'], M))[D3] === 20, 'cupo liberado tras el reembolso total');
const again = await svc.refund(paid.code, {}).catch((e) => e);
ok(status(again) === 400, 'no se puede reembolsar dos veces');

// 8) Validaciones de negocio
ok(status(await svc.checkout(mk(['tlaq', 'arch'], M + '-25')).catch((e) => e)) === 400, 'dos tours del mismo bloque (tlaq+arch) → 400');
ok(status(await svc.checkout(mk(['walk'], '2020-01-01')).catch((e) => e)) === 400, 'fecha pasada → 400');
ok(status(await svc.checkout(mk(['nope'], M + '-25')).catch((e) => e)) === 400, 'tour inexistente → 400');
ok(status(await svc.checkout(mk(['teq', 'walk'], M + '-25')).catch((e) => e)) === 400, 'día completo + otro tour → 400');

await app.close();
