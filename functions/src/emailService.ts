import nodemailer from 'nodemailer';

export interface ApprovalEmailParams {
  recipientEmail: string;
  displayName: string;
  slotCodes: string[];
  paidTickets: number;
  freeTickets: number;
  totalSlots: number;
  totalAmountSoles: number;
  prizeName?: string;
  drawDateLabel?: string;
  appUrl: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return email.length >= 5 && email.length <= 120 && EMAIL_REGEX.test(email);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatSlotCode(slotNumber: number): string {
  return `#${String(slotNumber).padStart(2, '0')}`;
}

export function buildApprovalEmailText(params: ApprovalEmailParams): string {
  const slotSummary =
    params.slotCodes.length > 0
      ? params.slotCodes.join(', ')
      : `${params.totalSlots} ${params.totalSlots === 1 ? 'espacio' : 'espacios'}`;

  const lines = [
    `Hola ${params.displayName},`,
    '',
    '¡Tu participación en el Gran Sorteo de NIMIA GIFT BOX ha sido confirmada por el administrador!',
    '',
    `Espacios asignados en la barra dorada: ${slotSummary}`,
    `Detalle: ${params.paidTickets} boleto(s) pagado(s)${
      params.freeTickets > 0 ? ` + ${params.freeTickets} gratis` : ''
    } · Total confirmado: S/ ${params.totalAmountSoles}.00`,
  ];

  if (params.prizeName) {
    lines.push(`Premio: ${params.prizeName}`);
  }
  if (params.drawDateLabel) {
    lines.push(`Fecha del sorteo: ${params.drawDateLabel}`);
  }
  if (params.appUrl) {
    lines.push('', `Revisa tu nombre en la barra dorada y la ruleta oficial: ${params.appUrl}`);
  }

  lines.push('', 'Conserva este correo como comprobante oficial de tu participación.', 'NIMIA GIFT BOX');
  return lines.join('\n');
}

export function buildApprovalEmailHtml(params: ApprovalEmailParams): string {
  const safeName = escapeHtml(params.displayName);
  const safeUrl = escapeHtml(params.appUrl);
  const safePrize = params.prizeName ? escapeHtml(params.prizeName) : '';
  const safeDrawDate = params.drawDateLabel ? escapeHtml(params.drawDateLabel) : '';

  const slotsMarkup =
    params.slotCodes.length > 0
      ? params.slotCodes
          .map(
            (code) =>
              `<span style="display:inline-block;margin:4px;padding:8px 14px;border-radius:8px;background:#161214;border:1px solid #C49A3E;color:#E2BE6D;font-family:monospace;font-size:15px;font-weight:700;">${escapeHtml(
                code
              )}</span>`
          )
          .join('')
      : `<span style="color:#741529;font-weight:600;">${params.totalSlots} ${
          params.totalSlots === 1 ? 'espacio confirmado' : 'espacios confirmados'
        }</span>`;

  const promoLine =
    params.freeTickets > 0
      ? `${params.paidTickets} boletos pagados + ${params.freeTickets} gratis`
      : `${params.paidTickets} ${params.paidTickets === 1 ? 'boleto pagado' : 'boletos pagados'}`;

  const extraMetaRows = [
    safePrize
      ? `<p style="margin:8px 0 0;font-size:13px;color:#4F4440;">Premio: <strong>${safePrize}</strong></p>`
      : '',
    safeDrawDate
      ? `<p style="margin:6px 0 0;font-size:13px;color:#4F4440;">Fecha del sorteo: <strong>${safeDrawDate}</strong></p>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Participación confirmada — NIMIA GIFT BOX</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FAF6F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1A1416;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E6DDD1;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:#161214;padding:28px 24px;text-align:center;border-bottom:2px solid #C49A3E;">
                <p style="margin:0;font-family:Georgia,serif;font-size:26px;letter-spacing:4px;color:#E2BE6D;font-weight:600;">NIMIA</p>
                <p style="margin:4px 0 0;font-size:11px;letter-spacing:3px;color:#C8BEB7;">GIFT BOX</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 28px;text-align:center;">
                <p style="margin:0 0 8px;font-size:11px;letter-spacing:2px;color:#967122;font-weight:700;text-transform:uppercase;">Participación confirmada</p>
                <h1 style="margin:0 0 14px;font-family:Georgia,serif;font-size:28px;line-height:1.2;color:#1A1416;">¡Hola, ${safeName}!</h1>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#665B56;">
                  El administrador de <strong>NIMIA GIFT BOX</strong> ha aprobado tu inscripción. Tu nombre ya figura oficialmente en la barra dorada y en la ruleta exclusiva de 15 espacios.
                </p>

                <div style="background-color:#FAF6F0;border:1px solid #E5D9C7;border-radius:12px;padding:20px;margin-bottom:24px;">
                  <p style="margin:0 0 10px;font-size:12px;letter-spacing:1.5px;color:#7A6A5E;text-transform:uppercase;font-weight:600;">Tus espacios asignados</p>
                  <div>${slotsMarkup}</div>
                  <p style="margin:14px 0 0;font-size:13px;color:#665B56;">
                    ${escapeHtml(promoLine)} · Total: <strong>S/ ${params.totalAmountSoles}.00</strong>
                  </p>
                  ${extraMetaRows}
                </div>

                ${
                  safeUrl
                    ? `<a href="${safeUrl}" style="display:inline-block;background-color:#741529;color:#FAF6F0;text-decoration:none;font-size:13px;font-weight:700;letter-spacing:1.2px;padding:14px 28px;border-radius:10px;text-transform:uppercase;">Ver mi nombre en la barra dorada</a>`
                    : ''
                }
              </td>
            </tr>
            <tr>
              <td style="background-color:#F4ECE1;padding:18px 24px;text-align:center;font-size:12px;color:#665B56;">
                NIMIA GIFT BOX · Sorteo exclusivo de 15 espacios. Conserva este correo como comprobante oficial de tu participación.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendApprovalEmail(
  smtp: SmtpConfig,
  params: ApprovalEmailParams
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  const slotSummary =
    params.slotCodes.length > 0
      ? params.slotCodes.join(', ')
      : `${params.totalSlots} ${params.totalSlots === 1 ? 'espacio' : 'espacios'}`;

  await transporter.sendMail({
    from: smtp.from,
    to: params.recipientEmail,
    subject: `¡Participación confirmada! Tus espacios ${slotSummary} — NIMIA GIFT BOX`,
    text: buildApprovalEmailText(params),
    html: buildApprovalEmailHtml(params),
  });
}
