# NIMIA GIFT BOX — Cloud Function de Notificaciones por Correo

Esta Cloud Function (`onTicketApprovedSendEmail` en `functions/src/index.ts`) escucha automáticamente los cambios en Firestore (`raffles/{raffleId}/registrations/{registrationId}` en la base `ai-studio-2d7fa97f-e181-4540-b83a-8542edab069f`).

Cada vez que una inscripción pasa a estado `approved` (tanto al aprobar una solicitud pendiente como al registrar una venta directa), la función:
1. Obtiene los espacios dorados asignados (`#01`–`#15`) y los detalles vigentes del sorteo.
2. Envía automáticamente un correo HTML y de texto plano de confirmación al correo registrado del participante.
3. Actualiza el campo `emailStatus` a `"sent"` (o `"failed"` si ocurrió un error) para reflejarlo en tiempo real en el Panel de Administrador.

## Requisitos previos
1. Tu proyecto de Firebase (`gen-lang-client-0948564912`) debe estar en el plan **Blaze** (pago por uso, con capa gratuita mensual incluida) para desplegar Cloud Functions v2.
2. Tener instalado Firebase CLI (`npm install -g firebase-tools`) e iniciado sesión (`firebase login`).
3. Contar con una cuenta SMTP (por ejemplo, una **Contraseña de aplicación** de Gmail de 16 caracteres, Resend SMTP, Brevo o SendGrid).

## Pasos de despliegue
```bash
# 1. Instalar dependencias y compilar TypeScript
npm --prefix functions install
npm --prefix functions run build

# 2. Seleccionar el proyecto Firebase
firebase use gen-lang-client-0948564912

# 3. Guardar las credenciales SMTP en Firebase Secret Manager (sin guardar claves en el código)
firebase functions:secrets:set SMTP_USER
firebase functions:secrets:set SMTP_PASS

# (Opcional) Si usas otro servidor SMTP distinto a smtp.gmail.com:465,
# copia functions/.env.example a functions/.env y ajusta SMTP_HOST, SMTP_PORT o MAIL_FROM.

# 4. Desplegar la Cloud Function
firebase deploy --only functions
```
