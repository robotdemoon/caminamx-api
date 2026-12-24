# Camina México API

NestJS 12 (ESM) + MongoDB (Mongoose). Prefijo `/api/v1`; toda respuesta va como `{ success, data }`.

## Arranque

```bash
cp .env.example .env     # ajusta MONGODB_URI y JWT_SECRET
npm install
npm run seed             # tours, posts, reseñas y usuario owner (idempotente)
npm run start:local      # http://localhost:4100/api/v1  ·  docs en /docs
```

> El puerto por defecto es **4100** porque a2g-api usa el 4000.

## Módulos (fase 1: contenido del sitio)

| Ruta | Acceso | Qué hace |
|---|---|---|
| `GET /tours`, `/tours/:slug` | público | Tours publicados (ES/EN, itinerario, incluido/no incluido) |
| `POST/PATCH/DELETE /tours…`, `GET /tours/admin/all` | owner, sales, it | CRUD de tours |
| `GET /posts?category=`, `/posts/:slug` | público | Blog; `editedAt` = "última edición" |
| `POST/PATCH/DELETE /posts…` | owner, sales, it | CRUD de blog (cada edición actualiza `editedAt`) |
| `GET /reviews?tour=slug` | público | Reseñas del tour + generales |
| `POST/PATCH/DELETE /reviews…` | owner, sales, it | CRUD de reseñas |
| `POST /leads` | público (5/min) | Formulario DMC |
| `GET /leads`, `PATCH /leads/:id/status` | owner, sales, it | Gestión de leads |
| `POST /auth/login`, `GET /auth/me` | — / JWT | Cuentas del equipo; roles: owner, sales, guide, accountant, dmc_partner, it |

## Reservas y pagos (Stripe)

| Ruta | Acceso | Qué hace |
|---|---|---|
| `GET /availability?tours=walk,tlaq&month=2026-12` | público | Lugares libres por día (mínimo entre los tours elegidos) |
| `POST /bookings/checkout` | público (10/min) | Valida, calcula el total **en el servidor**, retiene cupo y devuelve la URL de pago de Stripe |
| `GET /bookings/confirm?session_id=` | público | Confirmación al volver de Stripe (verifica el pago aunque el webhook tarde) |
| `POST /webhooks/stripe` | Stripe (firma) | `checkout.session.*` y `charge.refunded`; idempotente |
| `GET /bookings`, `GET /bookings/:code` | owner, sales, accountant, it | Reservas (filtros `status`, `from`, `to`, `q`) |
| `POST /bookings/:code/refund` | owner, accountant, it | Reembolso total o parcial |

**Para empezar a cobrar:** sigue [`docs/STRIPE.md`](docs/STRIPE.md) (pegar `STRIPE_SECRET_KEY` y
`STRIPE_WEBHOOK_SECRET`). Sin llave, `PAYMENTS_DEMO=true` permite probar el flujo completo sin cobrar (solo desarrollo).

**Integraciones** (`/integrations`, solo `it`): guarda, prueba y quita las llaves de Stripe y SendGrid desde Camina OS. Van cifradas
(AES-256-GCM) con una clave derivada de `JWT_SECRET`, mandan sobre las variables de entorno y cada cambio queda en la bitácora.

Pruebas: `npm test` (precios, firma del webhook, parámetros de Stripe, variables de entorno) y
`node scripts/smoke-bookings.mjs` (cupo bajo concurrencia, expiración, pagos tardíos, reembolsos; requiere Mongo).

## Guías y asignación por salida

Un guía lleva a **todo el grupo de una salida** (tour + fecha), así que la asignación es por salida, no por reserva.

| Ruta | Acceso | Qué hace |
|---|---|---|
| `GET /guides` | owner, sales, accountant, it | Guías (la CLABE solo la ven owner, accountant e it) |
| `POST /guides`, `PATCH /guides/:code`, `DELETE /guides/:code` | owner, it | Alta, edición y baja. `status: inactive` libera sus salidas futuras; borrar exige que no tenga salidas |
| `GET /assignments?from=&to=` | owner, sales, accountant, it | Guía de cada salida |
| `PUT /assignments` `{tourCode, date, guideCode\|null}` | owner, sales, it | Asigna o quita. **Bloquea** choques de horario, fechas no disponibles y guías inactivos (409); **avisa** (sin bloquear) si no es su día habitual o no habla el idioma de algún cliente |

Al asignar o cambiar de guía se envía un correo al guía (si tiene correo) con su grupo y a cada cliente con quién será su guía.
La asignación automática de Camina OS usa el algoritmo de la plantilla (idioma, especialidad, carga) y la API valida cada salida.
Pruebas: `node scripts/smoke-guides.mjs`.

## Correos (SendGrid)

Reserva pagada (cliente ES/EN con `.ics` + aviso al equipo), lead DMC (acuse + aviso al equipo) y reembolso.
Sin `SENDGRID_API_KEY` no se envía nada: los correos se guardan en `.email-preview/` para revisarlos.
`POST /email/test` (owner/it) valida tu configuración y `POST /bookings/:code/resend-confirmation` reenvía una confirmación.
Guía: [`docs/EMAIL.md`](docs/EMAIL.md).

## Pendiente (siguientes fases)

Reservas visibles en Camina OS, asignación de guías,
métodos de pago diferidos (OXXO/SPEI), subida de imágenes (S3/GCS), redirects 301, integración con Rezdy.

## Notas

- El seed carga los mismos datos que usa `camina-web`; la web debe pasar a consumir esta API.
- Nest 12 es ESM: imports relativos terminan en `.js`; los tests usan Vitest.

## Blog, fotos y suscriptores

- **Blog**: `GET /posts` (listado público), `GET /posts/:slug`; edición con `POST/PATCH/DELETE /posts` (owner, sales, it) o desde Camina OS → Sitio web → Blog. Cada artículo usa uno de los 5 diseños (`layout` 1–5) y guarda sus textos y listas en `content` (ES) / `contentEn` (EN).
- **Suscriptores** (`POST /subscribers`, público con límite de peticiones; `GET /subscribers` para el equipo): guarda el correo y manda la bienvenida.
- **Fotos y video**: `POST /uploads` (multipart, campo `file`; JPG/PNG/WebP/GIF ≤ 12 MB, MP4/WebM ≤ 60 MB, validados por sus bytes). Se guardan en `UPLOADS_DIR` (por defecto `./uploads`; en cPanel usa una ruta persistente) y se sirven en `/uploads/<archivo>`. El sitio los expone bajo su mismo dominio con un rewrite.
- **App del guía**: `GET /guides/me/runs` devuelve las próximas salidas del guía con sesión (se une por correo con el perfil del guía).
