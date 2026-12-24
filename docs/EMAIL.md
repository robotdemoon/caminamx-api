# Correos con SendGrid — guía de puesta en marcha

El código ya envía todos los correos. Para que salgan de verdad solo necesitas **una llave de SendGrid** y
un **remitente verificado**. Mientras no la pongas, nada se envía: cada correo se guarda como archivo HTML en
`camina-api/.email-preview/` para que lo revises en el navegador.

> **Lo más fácil:** Camina OS (superadmin) → **Integraciones** → SendGrid → *Configurar*: pega la llave y el remitente.
> Se prueba con SendGrid, se guarda cifrada y aplica sin reiniciar. Requiere `INTEGRATIONS_KEY` en el servidor.

## Qué correos se envían

| Evento | Quién lo recibe | Contenido |
|---|---|---|
| Reserva pagada | **Cliente** (en su idioma ES/EN) | Código, fecha, experiencias con hora y punto de encuentro, merch, total, qué sigue, política de 48 h, botón de WhatsApp y archivo `.ics` para su calendario |
| Reserva pagada | **Equipo** (`EMAIL_TEAM_TO`) | Detalle completo: contacto del cliente, hotel, idioma del tour, merch y envío, enlace al pago en Stripe |
| Lead DMC | **Lead** (en su idioma) | Acuse de recibo: "te respondemos en menos de 24 h hábiles" |
| Lead DMC | **Equipo** | Datos del evento y notas. Al responder el correo, la respuesta va directo al lead (*reply-to*) |
| Reembolso desde el panel/API | **Cliente** | Monto, si es total o parcial, y plazo de 5–10 días hábiles |

Cada correo de reserva se envía **una sola vez** aunque el webhook de Stripe llegue repetido. Si SendGrid falla
en ese momento, el pago no se ve afectado y puedes reenviarlo (ver más abajo).

## 1. Qué necesitas de SendGrid

1. **API key**: SendGrid → Settings → API Keys → *Create API Key* → permisos **Restricted Access → Mail Send**.
   Empieza con `SG.`
2. **Remitente verificado** (obligatorio; si no, SendGrid rechaza los envíos). Dos opciones:
   - **Recomendada — autenticar el dominio** `caminamexico.com`: Settings → Sender Authentication → *Authenticate
     Your Domain*. Añade los registros DNS (DKIM/SPF) que te indica. Mejora mucho que los correos no caigan en spam.
   - **Rápida — Single Sender**: verifica una dirección (por ejemplo `contact@caminamexico.com`) desde el correo
     de confirmación que te manda SendGrid.

## 2. Configurar (`camina-api/.env`)

```
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxx
EMAIL_FROM=contact@caminamexico.com        # el remitente verificado
EMAIL_FROM_NAME=Camina México
EMAIL_REPLY_TO=                            # opcional; por defecto las respuestas van a EMAIL_FROM
EMAIL_TEAM_TO=contact@caminamexico.com     # una o varias, separadas por coma
```

En producción (`NODE_ENV=prod`) sin llave la API arranca, pero cada envío falla con un aviso en el log (nada se da por enviado).

## 3. Probar que funciona

Con la API corriendo y un token de administrador (*owner* o *it*):

```bash
curl -X POST http://localhost:4100/api/v1/email/test \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"to": "tu-correo@ejemplo.com"}'
```

Responde `{"live": true}` y te llega "Correo de prueba ✓". Si `live` es `false`, falta la llave. Si SendGrid
rechaza el envío, la respuesta trae el motivo (remitente no verificado, llave sin permiso, etc.).

Después haz una reserva de prueba (ver `docs/STRIPE.md`): deberías recibir la confirmación y el equipo el aviso.

## 4. Reenviar una confirmación

```bash
curl -X POST http://localhost:4100/api/v1/bookings/CM-2026-XXXXXX/resend-confirmation \
  -H "authorization: Bearer $TOKEN"
```

Útil si el cliente no recibió el correo o escribió mal su dirección y luego la corriges. Solo para reservas pagadas.

## 5. Revisar los correos sin enviar nada (desarrollo)

Sin `SENDGRID_API_KEY`, cada correo queda en `.email-preview/` (HTML y el `.ics`). Para verlos:

```bash
cd camina-api/.email-preview && python3 -m http.server 8801   # abre http://localhost:8801
```

En producción esta carpeta nunca se usa.

## 6. Cambiar los textos o el diseño

Todo está en `src/email/templates.ts` (español e inglés en el mismo archivo, con funciones puras y pruebas en
`src/email/email.spec.ts`). El archivo de calendario se genera en `src/email/ics.ts`. Los datos que escribe el
cliente (nombre, hotel, notas) siempre se escapan para que no puedan inyectar HTML.

## 7. Notas

- Las imágenes no se incrustan (el correo usa texto y colores de la marca) para evitar problemas de bloqueo de
  imágenes en los clientes de correo.
- El correo al cliente sale con el idioma elegido en el sitio al reservar (`lang`).
- Si Stripe también tiene activados los recibos por correo, el cliente recibirá además el recibo de Stripe
  (Dashboard → Settings → Customer emails).
