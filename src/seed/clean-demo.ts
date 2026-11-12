// Limpia los datos de PRUEBA que dejan las demos y los scripts de humo, antes de abrir al público:
// reservas, cupos, asignaciones de guía, eventos de Stripe, leads y suscriptores.
// NO toca: experiencias, guías, reseñas, artículos del blog ni usuarios.
//
//   npm run clean:demo               → muestra cuántos documentos borraría (no borra nada)
//   npm run clean:demo -- --yes      → los borra
//
// En producción (NODE_ENV=prod) además exige --i-know-this-is-prod.
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { AppModule } from '../app.module.js';

const COLLECTIONS = ['bookings', 'slots', 'assignments', 'stripeevents', 'leads', 'subscribers'];
const yes = process.argv.includes('--yes');
const prod = process.env.NODE_ENV === 'prod';

if (prod && !process.argv.includes('--i-know-this-is-prod')) {
  console.error('NODE_ENV=prod: agrega --i-know-this-is-prod si de verdad quieres limpiar la base de producción.');
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
const db = (app.get(getConnectionToken()) as Connection).db!;
const existing = new Set((await db.listCollections().toArray()).map((c) => c.name));

for (const name of COLLECTIONS) {
  if (!existing.has(name)) { console.log(`${name.padEnd(14)} (no existe)`); continue; }
  const col = db.collection(name);
  const n = await col.countDocuments();
  if (yes) {
    const r = await col.deleteMany({});
    console.log(`${name.padEnd(14)} ${r.deletedCount} borrados`);
  } else {
    console.log(`${name.padEnd(14)} ${n} (simulación; usa --yes para borrar)`);
  }
}
await app.close();
