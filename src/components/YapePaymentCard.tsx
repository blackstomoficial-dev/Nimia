import { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { resolveWhatsAppPhone, resolveYapePhone } from '../types';

interface YapePaymentCardProps {
  totalAmountSoles: number;
  totalSlots: number;
  displayName?: string;
  email?: string;
  phoneOrRef?: string;
  giftMessage?: string;
  yapeNumber?: string;
  whatsappNumber?: string;
  extraInstructions?: string;
}

export function YapePaymentCard({
  totalAmountSoles,
  totalSlots,
  displayName = '',
  email = '',
  phoneOrRef = '',
  giftMessage = '',
  yapeNumber,
  whatsappNumber,
  extraInstructions = '',
}: YapePaymentCardProps) {
  const [copied, setCopied] = useState<boolean>(false);

  const yape = resolveYapePhone(yapeNumber);
  const whatsapp = resolveWhatsAppPhone(whatsappNumber);

  async function handleCopyNumber() {
    try {
      await navigator.clipboard.writeText(yape.copyValue);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = yape.copyValue;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    }
  }

  const cleanName = displayName.trim();
  const cleanEmail = email.trim();
  const cleanRef = phoneOrRef.trim();
  const cleanGift = giftMessage.trim();

  const whatsappMessage = encodeURIComponent(
    `Hola NIMIA GIFT BOX, acabo de yapear S/ ${totalAmountSoles}.00 por ${totalSlots} ${
      totalSlots === 1 ? 'ticket' : 'tickets'
    } para el sorteo.${cleanName ? `\nNombre: ${cleanName}` : ''}${
      cleanEmail ? `\nCorreo: ${cleanEmail}` : ''
    }${cleanRef ? `\nCódigo de operación: ${cleanRef}` : ''}${
      cleanGift ? `\nDedicatoria para tarjetita: "${cleanGift}"` : ''
    }\nAdjunto mi comprobante de Yape para activar mis espacios.`
  );
  const whatsappVoucherHref = `https://wa.me/${whatsapp.e164}?text=${whatsappMessage}`;

  return (
    <div
      aria-label="Pago con Yape"
      className="yape-payment-card rounded-2xl p-4 sm:p-5 text-white space-y-4"
    >
      {/* Official Yape Visual Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Official-style Yape Emblem Mark (Purple + Turquoise) */}
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-xl bg-[#00D1B2] flex items-center justify-center shrink-0 shadow-[0_6px_14px_-4px_rgba(0,209,178,0.55)]"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M5.5 6.5L11.2 13.8V18.5H13.8V13.8L19.5 6.5H16.4L12.5 11.7L8.6 6.5H5.5Z"
                fill="#5A1768"
              />
              <circle cx="18.2" cy="17.2" r="2.2" fill="#5A1768" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-white leading-tight">
              Pago con <span className="text-[#00D1B2]">Yape</span>
            </p>
            <p className="text-[11px] text-white/80 truncate">
              Transferencia inmediata · Sin comisiones
            </p>
          </div>
        </div>

        <div className="text-right font-mono tabular-nums shrink-0">
          <p className="text-[10px] tracking-[0.14em] text-white/70 font-semibold">
            MONTO EXACTO
          </p>
          <p className="text-base sm:text-lg font-extrabold text-[#00D1B2]">
            S/ {totalAmountSoles}.00
          </p>
        </div>
      </div>

      {/* Copyable Yape Phone Number Box */}
      <div className="bg-black/25 border border-white/15 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] tracking-[0.16em] text-white/75 font-semibold">
            NÚMERO YAPE OFICIAL · PERÚ
          </p>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-extrabold tracking-wider text-white mt-0.5">
            {yape.display}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyNumber()}
          aria-live="polite"
          className="yape-copy-btn min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 shrink-0" strokeWidth={2.5} />
              <span>¡Número copiado!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 shrink-0" strokeWidth={2.2} />
              <span>Copiar número</span>
            </>
          )}
        </button>
      </div>

      {/* Clear 3-Step Guide to Upload/Send Receipt via WhatsApp */}
      <div className="space-y-2.5 pt-0.5">
        <p className="text-[11px] font-bold tracking-[0.12em] text-[#00D1B2] uppercase">
          ¿Cómo enviar tu comprobante por WhatsApp?
        </p>
        <ol className="space-y-1.5 text-xs text-white/90 leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="font-mono font-bold text-[#00D1B2] shrink-0">1.</span>
            <span>
              Toca <strong>Copiar número</strong>, abre tu app Yape y realiza el pago exacto de{' '}
              <strong className="font-mono tabular-nums">S/ {totalAmountSoles}.00</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-mono font-bold text-[#00D1B2] shrink-0">2.</span>
            <span>
              Toma una captura de pantalla al comprobante de Yape donde se vea el monto y la hora.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-mono font-bold text-[#00D1B2] shrink-0">3.</span>
            <span>
              Pulsa el botón de abajo para abrir WhatsApp con tus datos listos, adjunta tu captura y
              confirma tu registro para aprobar tus espacios al instante.
            </span>
          </li>
        </ol>

        <a
          href={whatsappVoucherHref}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D1B2]"
        >
          <MessageCircle className="w-4 h-4 text-[#00D1B2] shrink-0" />
          <span>Enviar comprobante por WhatsApp ({whatsapp.display})</span>
        </a>
      </div>

      {extraInstructions.trim() && (
        <p className="text-[11px] text-white/75 pt-2.5 border-t border-white/15 leading-relaxed">
          {extraInstructions}
        </p>
      )}
    </div>
  );
}
