import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Gift,
  Heart,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  calculateTicketPack,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  EMAIL_MAX,
  EMAIL_REGEX,
  formatSlotCode,
  getMaxPaidTicketsForRemaining,
  GIFT_MESSAGE_MAX,
  MAX_SLOTS,
  PHONE_REF_MAX,
  RAFFLE_ID,
  resolveWhatsAppPhone,
  type DedicationOption,
  type GoldenSlot,
  type RaffleDoc,
  type RaffleRegistration,
} from '../types';
import { YapePaymentCard } from './YapePaymentCard';

interface TicketModalProps {
  isOpen: boolean;
  initialPaidTickets: number;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  raffle: RaffleDoc | null;
  raffleExists: boolean;
  slots: GoldenSlot[];
  myRegistrations: RaffleRegistration[];
  dedication: DedicationOption;
  giftMessage: string;
  onDedicationChange: (value: DedicationOption) => void;
  onGiftMessageChange: (value: string) => void;
  onSignIn: () => Promise<void>;
  signingIn: boolean;
}

const QUICK_QUANTITIES = [1, 2, 3, 4, 5];

export function TicketModal({
  isOpen,
  initialPaidTickets,
  onClose,
  user,
  authReady,
  raffle,
  raffleExists,
  slots,
  myRegistrations,
  dedication,
  giftMessage,
  onDedicationChange,
  onGiftMessageChange,
  onSignIn,
  signingIn,
}: TicketModalProps) {
  const remainingSlots = Math.max(0, MAX_SLOTS - slots.length);
  const maxAllowed = getMaxPaidTicketsForRemaining(remainingSlots);

  const [ticketCount, setTicketCount] = useState<number>(initialPaidTickets);
  const [displayName, setDisplayName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phoneOrRef, setPhoneOrRef] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const effectiveMax = maxAllowed > 0 ? maxAllowed : MAX_SLOTS;

  useEffect(() => {
    if (isOpen) {
      const clamped = Math.max(1, Math.min(initialPaidTickets, effectiveMax));
      setTicketCount(clamped);
      setFeedback(null);
    }
  }, [isOpen, initialPaidTickets, effectiveMax]);

  useEffect(() => {
    if (user) {
      setEmail((prev) => prev || user.email || '');
      setDisplayName((prev) => prev || user.displayName || '');
    }
  }, [user]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const safeCount = Math.max(1, Math.min(ticketCount, effectiveMax));
  const pack = calculateTicketPack(safeCount);
  const isRaffleOpen = raffleExists && raffle?.status === 'open' && remainingSlots > 0;

  const activeGiftMessage =
    dedication === 'Para alguien especial' ? giftMessage.trim().slice(0, GIFT_MESSAGE_MAX) : '';

  const whatsappMessage = encodeURIComponent(
    `Hola NIMIA GIFT BOX, acabo de yapear S/ ${pack.totalAmountSoles}.00 por ${pack.totalSlots} ${
      pack.totalSlots === 1 ? 'ticket' : 'tickets'
    } para el sorteo.${displayName.trim() ? `\nNombre: ${displayName.trim()}` : ''}${
      email.trim() ? `\nCorreo: ${email.trim()}` : ''
    }${phoneOrRef.trim() ? `\nCódigo de operación: ${phoneOrRef.trim()}` : ''}${
      activeGiftMessage ? `\nDedicatoria para regalo: "${activeGiftMessage}"` : ''
    }\nAdjunto mi comprobante de Yape para activar mis espacios.`
  );
  const activeWhatsApp = resolveWhatsAppPhone(raffle?.whatsappNumber);
  const whatsappVoucherHref = `https://wa.me/${activeWhatsApp.e164}?text=${whatsappMessage}`;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    if (!user) {
      setFeedback({
        type: 'error',
        text: 'Primero inicia sesión con tu correo para validar tu participación.',
      });
      return;
    }

    if (!isRaffleOpen) {
      setFeedback({
        type: 'error',
        text: 'En este momento no hay espacios abiertos para nuevas reservas.',
      });
      return;
    }

    const cleanName = displayName.trim().slice(0, DISPLAY_NAME_MAX);
    const cleanEmail = email.trim().toLowerCase().slice(0, EMAIL_MAX);
    const cleanRef = phoneOrRef.trim().slice(0, PHONE_REF_MAX);
    const cleanGiftMessage =
      dedication === 'Para alguien especial'
        ? giftMessage.trim().slice(0, GIFT_MESSAGE_MAX)
        : '';

    if (cleanName.length < DISPLAY_NAME_MIN) {
      setFeedback({
        type: 'error',
        text: 'Escribe tu nombre (mínimo 2 caracteres) para mostrarlo en la barra dorada.',
      });
      return;
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFeedback({
        type: 'error',
        text: 'Ingresa un correo electrónico válido.',
      });
      return;
    }

    if (pack.totalSlots > remainingSlots) {
      setFeedback({
        type: 'error',
        text: `Solo quedan ${remainingSlots} espacios disponibles. Ajusta la cantidad de boletos.`,
      });
      return;
    }

    setSubmitting(true);
    const collectionPath = `raffles/${RAFFLE_ID}/registrations`;
    try {
      await addDoc(collection(db, collectionPath), {
        userId: user.uid,
        displayName: cleanName,
        email: cleanEmail,
        phoneOrRef: cleanRef,
        dedication,
        giftMessage: cleanGiftMessage,
        paidTickets: pack.paidTickets,
        freeTickets: pack.freeTickets,
        totalSlots: pack.totalSlots,
        totalAmountSoles: pack.totalAmountSoles,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setPhoneOrRef('');
      onGiftMessageChange('');
      setFeedback({
        type: 'success',
        text: `¡Listo! Solicitaste ${pack.totalSlots} ${
          pack.totalSlots === 1 ? 'espacio' : 'espacios'
        } (S/ ${pack.totalAmountSoles}). Apenas el administrador presione Aceptar, tu nombre aparecerá en los 15 espacios y en la ruleta.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: 'No pudimos registrar tu solicitud. Inténtalo nuevamente.',
      });
      handleFirestoreError(error, OperationType.CREATE, collectionPath);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#161214]/75 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-[#FAF6F0] text-[#1A1416] border border-[#DFD2C0] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-[#161214] text-[#FAF6F0] px-6 py-5 flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] tracking-[0.18em] text-[#F4DE9E] font-bold">
              NIMIA GIFT BOX · SOLO {MAX_SLOTS} ESPACIOS
            </p>
            <h2
              id="ticket-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold type-3d-light mt-0.5"
            >
              ¿Cuántos boletos quieres?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#FAF6F0] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Quick Quantity Selector Starting from 1 Ticket with Explicit Savings */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {QUICK_QUANTITIES.map((qty) => {
                const c = calculateTicketPack(qty);
                const disabled = remainingSlots > 0 && c.totalSlots > remainingSlots;
                const active = safeCount === qty && !disabled;

                return (
                  <button
                    key={qty}
                    type="button"
                    disabled={disabled}
                    onClick={() => setTicketCount(qty)}
                    className={`rounded-xl px-2.5 py-3 text-center border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex flex-col justify-between gap-1 ${
                      active
                        ? 'bg-[#161214] text-[#FAF6F0] border-[#C49A3E] shadow-md'
                        : 'bg-white text-[#1A1416] border-[#E2D6C5] hover:border-[#741529]/55'
                    }`}
                  >
                    <p className="font-display text-base sm:text-lg font-bold leading-tight">
                      {qty} {qty === 1 ? 'ticket' : 'tickets'}
                    </p>

                    <div className="font-mono tabular-nums space-y-0.5">
                      {c.savingsSoles > 0 ? (
                        <p
                          className={`text-[10px] line-through ${
                            active ? 'text-[#B8ACA5]' : 'text-[#8A7D74]'
                          }`}
                        >
                          S/ {c.regularAmountSoles}
                        </p>
                      ) : (
                        <p className="text-[10px] opacity-0 select-none" aria-hidden="true">
                          S/ 00
                        </p>
                      )}
                      <p
                        className={`text-sm font-bold ${
                          active ? 'text-[#FAF6F0]' : 'text-[#1A1416]'
                        }`}
                      >
                        S/ {c.totalAmountSoles}
                      </p>
                    </div>

                    <p
                      className={`text-[10px] font-bold leading-tight pt-1 border-t ${
                        c.savingsSoles > 0
                          ? active
                            ? 'border-white/15 text-[#F4DE9E]'
                            : 'border-[#EFE7DC] text-[#741529]'
                          : active
                            ? 'border-white/15 text-[#C8BEB7]'
                            : 'border-[#EFE7DC] text-[#6E625B]'
                      }`}
                    >
                      {c.savingsSoles > 0 ? `Ahorras S/ ${c.savingsSoles}` : 'Precio regular'}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Smart Upsell Nudge when user selects 2 tickets */}
            {safeCount === 2 && remainingSlots >= 3 && (
              <div className="bg-[#FDF8EE] border border-[#C49A3E]/65 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
                <p className="text-xs text-[#3D2E10] font-medium">
                  Por solo <strong className="text-[#741529]">S/ 5 más</strong> llévate{' '}
                  <strong>3 tickets por S/ 25</strong> (ahorras S/ 5).
                </p>
                <button
                  type="button"
                  onClick={() => setTicketCount(3)}
                  className="px-3 py-1.5 rounded-lg bg-[#741529] text-[#FAF6F0] text-[11px] font-bold hover:bg-[#8C1A32] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cambiar a 3
                </button>
              </div>
            )}

            {/* Free Quantity Stepper (1 up to remaining slots) */}
            <div className="flex items-center justify-between bg-white border border-[#E6DDD1] rounded-xl px-4 py-2.5">
              <div className="text-left">
                <p className="text-xs font-bold text-[#1A1416]">
                  Ajusta tu cantidad exacta (desde 1 ticket)
                </p>
                <p className="text-[11px] text-[#524743]">
                  3 tickets S/ 25 · 4 tickets S/ 32 · 5 tickets S/ 40 (S/ 8 c/u desde 4)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={safeCount <= 1}
                  onClick={() => setTicketCount((prev) => Math.max(1, prev - 1))}
                  aria-label="Restar ticket"
                  className="w-9 h-9 rounded-lg bg-[#FAF6F0] border border-[#DDD0BF] flex items-center justify-center text-[#1A1416] hover:border-[#741529] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-mono tabular-nums text-sm font-bold text-[#1A1416]">
                  {safeCount}
                </span>
                <button
                  type="button"
                  disabled={safeCount >= (maxAllowed > 0 ? maxAllowed : MAX_SLOTS)}
                  onClick={() =>
                    setTicketCount((prev) =>
                      Math.min(maxAllowed > 0 ? maxAllowed : MAX_SLOTS, prev + 1)
                    )
                  }
                  aria-label="Sumar ticket"
                  className="w-9 h-9 rounded-lg bg-[#FAF6F0] border border-[#DDD0BF] flex items-center justify-center text-[#1A1416] hover:border-[#741529] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Live Calculation Summary with Explicit Savings Breakdown */}
            <div className="bg-white border border-[#C49A3E]/65 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 text-xs text-[#524743]">
                <p className="font-bold text-[#1A1416]">
                  {pack.totalSlots} {pack.totalSlots === 1 ? 'ticket' : 'tickets'} ·{' '}
                  <span className="text-[#741529]">{pack.promoLabel}</span>
                </p>
                <p className="font-mono tabular-nums text-[#1A1416] font-semibold">
                  {pack.totalSlots} de {MAX_SLOTS} espacios ({pack.winProbabilityPercent.toFixed(1)}
                  % prob.) · S/ {pack.pricePerSlot.toFixed(2)} c/u
                </p>
                <p className="font-mono tabular-nums text-[11px]">
                  {pack.savingsSoles > 0 ? (
                    <span className="font-bold text-emerald-800">
                      Ahorro aplicado: S/ {pack.savingsSoles}.00 (precio regular S/{' '}
                      {pack.regularAmountSoles}.00)
                    </span>
                  ) : (
                    <span className="text-[#6E625B]">
                      Precio regular: S/ {pack.regularAmountSoles}.00 · Ahorro: S/ 0.00
                    </span>
                  )}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-[10px] font-bold tracking-wider text-[#524743]">TOTAL A PAGAR</p>
                <div className="flex items-baseline justify-end gap-2">
                  {pack.savingsSoles > 0 && (
                    <span className="text-xs text-[#8A7D74] line-through">
                      S/ {pack.regularAmountSoles}.00
                    </span>
                  )}
                  <p className="text-2xl font-bold type-3d-wine">
                    S/ {pack.totalAmountSoles}.00
                  </p>
                </div>
              </div>
            </div>

            {/* Official Yape Payment Component */}
            <YapePaymentCard
              totalAmountSoles={pack.totalAmountSoles}
              totalSlots={pack.totalSlots}
              displayName={displayName}
              email={email}
              phoneOrRef={phoneOrRef}
              giftMessage={activeGiftMessage}
              yapeNumber={raffle?.yapeNumber}
              whatsappNumber={raffle?.whatsappNumber}
              extraInstructions={raffle?.paymentInstructions || ''}
            />

            {/* Always-Visible Tarjetita Dedication Selector (Works Even Before Sign-In) */}
            <div className="rounded-2xl bg-[#FDF9F2] border border-[#C49A3E]/50 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#1A1416] flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-[#741529] shrink-0" />
                    <span>¿Lo quieres para regalar?</span>
                  </p>
                  <p className="text-[11px] text-[#5C504B] leading-relaxed">
                    Podemos enviarlo con una pequeña dedicatoria de tu parte en la tarjetita.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-[#DDD0BF] rounded-xl shrink-0">
                  {(['Para alguien especial', 'Para mí'] as DedicationOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onDedicationChange(opt)}
                      className={`px-2.5 py-1.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                        dedication === opt
                          ? 'bg-[#161214] text-[#FAF6F0]'
                          : 'text-[#524743] hover:text-[#1A1416]'
                      }`}
                    >
                      {opt === 'Para alguien especial' ? (
                        <Gift className="w-3 h-3 shrink-0" />
                      ) : (
                        <UserCheck className="w-3 h-3 shrink-0" />
                      )}
                      <span>{opt === 'Para alguien especial' ? 'Sí, regalar' : 'Para mí'}</span>
                    </button>
                  ))}
                </div>
              </div>

              {dedication === 'Para alguien especial' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="modal-gift-message"
                      className="text-[11px] font-semibold text-[#5C504B]"
                    >
                      Escribe lo que te salga del corazón (opcional):
                    </label>
                    <span className="text-[10px] font-mono tabular-nums text-[#8A7D74] shrink-0">
                      {giftMessage.length}/{GIFT_MESSAGE_MAX}
                    </span>
                  </div>
                  <textarea
                    id="modal-gift-message"
                    rows={2}
                    maxLength={GIFT_MESSAGE_MAX}
                    value={giftMessage}
                    onChange={(e) => onGiftMessageChange(e.target.value)}
                    placeholder="Escribe tu dedicatoria para la tarjetita dentro de la caja NIMIA GIFT BOX..."
                    className="w-full rounded-xl bg-white border border-[#DDD0BF] px-3.5 py-2.5 text-sm text-[#1A1416] placeholder:text-[#8E8178] focus:outline-none focus:border-[#741529] resize-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Existing Verified Email Registration Flow */}
          <div className="pt-2 border-t border-[#E6DDD1] space-y-4">
            {!authReady ? (
              <p className="text-sm text-center text-[#524743] py-4">Conectando...</p>
            ) : !user ? (
              <div className="space-y-4 text-center">
                <div className="flex items-center justify-center gap-2 text-xs text-[#524743]">
                  <Mail className="w-4 h-4 text-[#8C671B]" />
                  <span>
                    Inicia sesión con tu correo para registrar tus {pack.totalSlots}{' '}
                    {pack.totalSlots === 1 ? 'espacio' : 'espacios'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void onSignIn()}
                  className="w-full wine-cta min-h-[52px] px-6 py-3.5 rounded-xl text-sm font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {signingIn
                      ? 'Abriendo acceso seguro...'
                      : 'CONTINUAR CON MI CORREO'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : !raffleExists ? (
              <p className="text-sm text-[#524743] text-center py-3">
                El organizador aún está activando esta edición.
              </p>
            ) : !isRaffleOpen ? (
              <p className="text-sm text-[#524743] text-center py-3">
                {raffle?.status === 'drawn'
                  ? `Sorteo finalizado. Ganador oficial: ${raffle.winnerDisplayName}.`
                  : 'Los 15 espacios ya están completos.'}
              </p>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="modal-name"
                      className="block text-xs font-bold text-[#1A1416]"
                    >
                      Nombre para la barra dorada
                    </label>
                    <input
                      id="modal-name"
                      type="text"
                      required
                      minLength={DISPLAY_NAME_MIN}
                      maxLength={DISPLAY_NAME_MAX}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Ej. Carlos Mendoza"
                      className="w-full rounded-xl bg-white border border-[#DDD0BF] px-3.5 py-2.5 text-sm text-[#1A1416] placeholder:text-[#8E8178] focus:outline-none focus:border-[#741529]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="modal-email"
                      className="block text-xs font-bold text-[#1A1416]"
                    >
                      Correo electrónico (privado)
                    </label>
                    <input
                      id="modal-email"
                      type="email"
                      required
                      maxLength={EMAIL_MAX}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu.correo@ejemplo.com"
                      className="w-full rounded-xl bg-white border border-[#DDD0BF] px-3.5 py-2.5 text-sm text-[#1A1416] placeholder:text-[#8E8178] focus:outline-none focus:border-[#741529]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="modal-ref"
                    className="block text-xs font-bold text-[#1A1416]"
                  >
                    Código de operación Yape / Plin (opcional)
                  </label>
                  <input
                    id="modal-ref"
                    type="text"
                    maxLength={PHONE_REF_MAX}
                    value={phoneOrRef}
                    onChange={(e) => setPhoneOrRef(e.target.value)}
                    placeholder="Ej. Op. #482910"
                    className="w-full rounded-xl bg-white border border-[#DDD0BF] px-3.5 py-2.5 text-sm text-[#1A1416] placeholder:text-[#8E8178] focus:outline-none focus:border-[#741529]"
                  />
                </div>

                {feedback && (
                  <div
                    role="status"
                    className={`rounded-xl px-4 py-3 text-xs leading-relaxed border space-y-2.5 ${
                      feedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <p>{feedback.text}</p>
                    {feedback.type === 'success' && (
                      <a
                        href={whatsappVoucherHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#742284] hover:bg-[#5A1768] text-white font-bold text-xs transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#00D1B2] shrink-0" />
                        <span>Enviar mi comprobante Yape al {activeWhatsApp.display}</span>
                      </a>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full wine-cta min-h-[52px] px-6 py-3.5 rounded-xl text-sm font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Enviando solicitud...'
                      : `CONFIRMAR ${pack.totalSlots} ${
                          pack.totalSlots === 1 ? 'BOLETO' : 'BOLETOS'
                        } · S/ ${pack.totalAmountSoles}`}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </form>
            )}

            {/* Personal Submissions Tracker */}
            {user && myRegistrations.length > 0 && (
              <div className="pt-3 border-t border-[#E6DDD1] space-y-2">
                <p className="text-xs font-bold text-[#1A1416]">Tus solicitudes</p>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {myRegistrations.map((reg) => {
                    const assigned = slots
                      .filter((s) => s.registrationId === reg.id)
                      .sort((a, b) => a.slotNumber - b.slotNumber);
                    return (
                      <div
                        key={reg.id}
                        className="bg-white border border-[#E6DDD1] rounded-lg px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1A1416] truncate">
                            {reg.displayName} · {reg.totalSlots} esp. (S/ {reg.totalAmountSoles})
                          </p>
                          {assigned.length > 0 && (
                            <p className="font-mono tabular-nums text-[11px] text-[#8C671B]">
                              Espacios {assigned.map((s) => formatSlotCode(s.slotNumber)).join(', ')}
                            </p>
                          )}
                          {reg.giftMessage && (
                            <p className="text-[11px] italic text-[#5C504B] truncate">
                              Dedicatoria: &ldquo;{reg.giftMessage}&rdquo;
                            </p>
                          )}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 ${
                            reg.status === 'approved'
                              ? 'text-emerald-700'
                              : reg.status === 'rejected'
                                ? 'text-rose-700'
                                : 'text-[#8C671B]'
                          }`}
                        >
                          {reg.status === 'approved' && (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado
                            </>
                          )}
                          {reg.status === 'pending' && (
                            <>
                              <Clock className="w-3.5 h-3.5" /> Pendiente
                            </>
                          )}
                          {reg.status === 'rejected' && (
                            <>
                              <XCircle className="w-3.5 h-3.5" /> Rechazado
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
