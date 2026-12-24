# Pagos con Stripe — guía de puesta en marcha

Todo el código de reservas y pagos ya está hecho. Para cobrar solo necesitas **2 valores** de tu cuenta
de Stripe y un webhook. Esta guía te lleva de cero a un pago de prueba, y luego a producción.

> **Lo más fácil:** entra a Camina OS como superadmin → **Integraciones** → Pagos (Stripe) → *Configurar* y pega ahí
> los dos valores. Se prueban con Stripe, se guardan cifrados y aplican sin reiniciar. Cada servidor guarda
> las suyas; si cambias `JWT_SECRET`, vuelve a ponerlas. Las variables de abajo quedan como respaldo: si hay llave en el panel, manda esa.

## 1. Qué necesitas de Stripe

| Variable (`camina-api/.env`) | De dónde sale | Para qué |
|---|---|---|
| `STRIPE_SECRET_KEY` | Dashboard → Developers → **API keys** → *Secret key* (`sk_test_…` o `sk_live_…`) | Crear los cobros y reembolsos |
| `STRIPE_WEBHOOK_SECRET` | Dashboard → Developers → **Webhooks** → tu endpoint → *Signing secret* (`whsec_…`) | Verificar que los avisos de pago vienen de Stripe |

No necesitas la *publishable key*: el pago ocurre en la página alojada por Stripe (Stripe Checkout), así que
el sitio nunca toca datos de tarjeta.

Moneda: **USD** (los precios del sitio están en dólares). Tu cuenta de Stripe debe poder cobrar en USD.

## 2. Probar en tu computadora (modo prueba)

1. En Stripe activa el **modo de prueba** (interruptor "Test mode") y copia tu `sk_test_…`.
2. Pégala en `camina-api/.env`:
   ```
   STRIPE_SECRET_KEY=sk_test_xxxxxxxx
   PAYMENTS_DEMO=false
   ```
3. Instala la [Stripe CLI](https://docs.stripe.com/stripe-cli) y reenvía los avisos a tu API local:
   ```bash
   stripe login
   stripe listen --forward-to localhost:4100/api/v1/webhooks/stripe
   ```
   La CLI imprime un `whsec_…`: pégalo en `.env` como `STRIPE_WEBHOOK_SECRET`.
4. Reinicia la API (`npm run start:local`) y levanta la web (`npm run dev` en `camina-web`).
5. En `http://localhost:3000/es/tours` arma un día, pulsa **Pagar** y usa una tarjeta de prueba:

   | Tarjeta | Resultado |
   |---|---|
   | `4242 4242 4242 4242` | Pago correcto |
   | `4000 0025 0000 3155` | Pide autenticación 3D Secure |
   | `4000 0000 0000 9995` | Rechazada por fondos insuficientes |

   Fecha futura cualquiera y CVC de 3 dígitos cualquiera.
6. Al volver al sitio verás la confirmación con tu código `CM-2026-XXXXXX`. En Stripe aparece el pago y en la
   API la reserva queda `paid` (`GET /api/v1/bookings` con tu token de administrador).

> Mientras `STRIPE_SECRET_KEY` esté vacío y `PAYMENTS_DEMO=true`, el flujo funciona **sin cobrar** (solo
> desarrollo). Apenas pones una llave, el modo demo se ignora. En producción el modo demo está prohibido:
> la API no arranca si lo activas.

## 3. Producción

1. Activa tu cuenta de Stripe (datos del negocio y cuenta bancaria) para poder usar el modo *live*.
2. **Webhook en vivo:** Dashboard → Developers → Webhooks → *Add endpoint*
   - URL: `https://TU-API/api/v1/webhooks/stripe`
   - Eventos a escuchar (exactamente estos 5):
     - `checkout.session.completed`
     - `checkout.session.expired`
     - `checkout.session.async_payment_succeeded`
     - `checkout.session.async_payment_failed`
     - `charge.refunded`
   - Copia el *Signing secret* → `STRIPE_WEBHOOK_SECRET`.
3. En el `.env` de producción:
   ```
   NODE_ENV=prod
   STRIPE_SECRET_KEY=sk_live_xxxxxxxx
   STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxx
   SITE_URL=https://caminamexico.com          # a donde Stripe devuelve al cliente
   CORS_ORIGIN=https://caminamexico.com       # el dominio del sitio
   PAYMENTS_DEMO=false
   JWT_SECRET=<un secreto largo y propio>
   ```
   Con `NODE_ENV=prod` la API **no arranca** si sigue activo el modo demo. Sin llave arranca, pero los pagos responden 503.
4. En `camina-web`, `NEXT_PUBLIC_API_URL=https://TU-API/api/v1`.
5. Haz un pago real pequeño con tu propia tarjeta y reembólsalo (ver §5) antes de abrir al público.
6. Cambia la contraseña del usuario *owner* que creó el seed.

## 4. Cómo funciona (para entender qué pasa)

1. El cliente elige tours, fecha, personas y merch en el sitio y pulsa **Pagar**.
2. El sitio envía a la API **solo ids y cantidades** (nunca precios). La API calcula el total con los precios
   reales, valida el cupo y **retiene los lugares** durante 31 minutos.
3. La API crea la *Checkout Session* en Stripe y el cliente paga en la página de Stripe.
4. Stripe avisa por webhook → la reserva pasa a `paid`. Si el cliente vuelve antes que el aviso, el sitio
   verifica el pago con Stripe al momento (por eso la confirmación nunca se queda "pendiente").
5. Si no paga en el tiempo, la reserva pasa a `expired` y los lugares se liberan solos.

Estados de una reserva: `pending_payment` → `paid` → (`refunded`) · o `expired` / `cancelled`.

Garantías ya cubiertas (con pruebas automáticas, `npm test`, y el script `scripts/smoke-bookings.mjs`):
- No se sobrevende un día aunque lleguen muchas reservas al mismo tiempo.
- Los webhooks repetidos se ignoran; los firmados mal se rechazan (400).
- Un pago que llega tarde (reserva ya expirada) recupera el cupo si hay lugar; si no, **se reembolsa solo**.
- Si Stripe rechaza crear el cobro, no queda cupo retenido.

## 5. Reembolsos

Desde la API, con un token de *owner*, *accountant* o *it*:

```bash
# total
curl -X POST https://TU-API/api/v1/bookings/CM-2026-XXXXXX/refund -H "authorization: Bearer $TOKEN"
# parcial (USD)
curl -X POST https://TU-API/api/v1/bookings/CM-2026-XXXXXX/refund -H "authorization: Bearer $TOKEN" \
     -H 'content-type: application/json' -d '{"amountUsd": 20, "reason": "cambio de fecha"}'
```

El reembolso total libera el cupo del día. Reembolsar directamente en el Dashboard de Stripe también se refleja
(por el evento `charge.refunded`). La política de 48 horas es **manual**: decides tú cada reembolso.

## 6. Métodos de pago

Por defecto solo **tarjeta** (incluye Apple Pay y Google Pay si los activas en Stripe). Se controla con
`STRIPE_PAYMENT_METHODS` (`card`, o una lista separada por comas).

OXXO, SPEI y PayPal son pagos *diferidos*: el cliente paga horas o días después y la sesión de Stripe expira a
los 30 minutos, así que **hoy no están soportados**. Activarlos requiere ampliar el tiempo de retención y
revisar el flujo de confirmación. Los botones "Tarjeta / OXXO / SPEI / PayPal" de la pantalla de pago del sitio
(diseño de la plantilla) son decorativos: el método real se elige en la página de Stripe.

## 7. Qué NO está hecho todavía

- *(Los emails de confirmación ya están hechos: ver `docs/EMAIL.md`.)*
- **Camina OS** (`/admin`): sus módulos de reservas, calendario y finanzas siguen siendo datos de ejemplo de la
  plantilla (usa una fecha "hoy" fija). Las reservas reales se consultan por `GET /api/v1/bookings`.
- Cancelación por el propio cliente (hoy la hace el equipo con un reembolso).
- Asignación de guías a las reservas.
