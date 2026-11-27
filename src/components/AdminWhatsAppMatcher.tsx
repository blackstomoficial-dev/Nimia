import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Link2,
  Mail,
  MessageCircle,
  Sparkles,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  calculateTicketPack,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  EMAIL_MAX,
  EMAIL_REGEX,
  formatSlotCode,
  MAX_SLOTS,
  PHONE_REF_MAX,
  type DedicationOption,
  type RaffleRegistration,
} from '../types';

export interface WhatsAppPrefillPayload {
  amountSoles?: number | null;
  displayName?: string;
  phoneOrRef?: string;
  nonce: number;
}

interface AdminWhatsAppMatcherProps {
  registrations: RaffleRegistration[];
  freeSlotNumbers: number[];
  busyId: string | null;
  prefill: WhatsAppPrefillPayload | null;
  onApprovePending: (reg: RaffleRegistration) => Promise<void>;
  onQuickCreateAndApprove: (payload: {
    displayName: string;
    email: string;
    phoneOrRef: string;
    ticketCount: number;
    dedication: DedicationOption;
    giftMessage: string;
  }) => Promise<boolean>;
}

const OFFICIAL_AMOUNT_TO_TICKETS: Record<number, number> = {
  10: 1,
  20: 2,
  25: 3,
  32: 4,
  40: 5,
  48: 6,
  56: 7,
  64: 8,
  72: 9,
  80: 10,
  88: 11,
  96: 12,
  104: 13,
  112: 14,
  120: 15,
};

const QUICK_AMOUNTS = [
  { amount: 10, label: 'S/ 10 · 1 bol.' },
  { amount: 20, label: 'S/ 20 · 2 bol.' },
  { amount: 25, label: 'S/ 25 · 3 bol.' },
  { amount: 32, label: 'S/ 32 · 4 bol.' },
  { amount: 40, label: 'S/ 40 · 5 bol.' },
];

function inferNameFromEmail(email: string): string {
  const local = email.split('@')[0] || '';
  const cleaned = local
    .replace(/[._\-+0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
  return cleaned.slice(0, DISPLAY_NAME_MAX);
}

export function AdminWhatsAppMatcher({
  registrations,
  freeSlotNumbers,
  busyId,
  prefill,
  onApprovePending,
  onQuickCreateAndApprove,
}: AdminWhatsAppMatcherProps) {
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const [emailInput, setEmailInput] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');
  const [customName, setCustomName] = useState<string>('');
  const [refNote, setRefNote] = useState<string>('');
  const [creating, setCreating] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Sync external prefill from AdminYapeValidator
  useEffect(() => {
    if (!prefill) return;
    if (prefill.amountSoles && prefill.amountSoles > 0) {
      setAmountInput(String(Math.round(prefill.amountSoles)));
    }
    if (prefill.displayName) {
      setCustomName(prefill.displayName);
    }
    if (prefill.phoneOrRef) {
      setRefNote(prefill.phoneOrRef);
    }
    setLocalError(null);
    window.setTimeout(() => {
      emailInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      emailInputRef.current?.focus();
    }, 80);
  }, [prefill]);

  const normalizedEmail = emailInput.trim().toLowerCase();
  const parsedAmount = useMemo(() => {
    const num = Number(amountInput.replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
  }, [amountInput]);

  const pendingRegs = useMemo(
    () => registrations.filter((r) => r.status === 'pending'),
    [registrations]
  );

  const approvedForEmail = useMemo(() => {
    if (!normalizedEmail) return [];
    return registrations.filter(
      (r) => r.status === 'approved' && r.email.toLowerCase() === normalizedEmail
    );
  }, [registrations, normalizedEmail]);

  // Automatic real-time linking against pending registrations
  const matchState = useMemo(() => {
    if (!normalizedEmail && parsedAmount === null) {
      return { kind: 'idle' as const };
    }

    // 1. Exact email matches in pending queue
    const emailPendingMatches = normalizedEmail
      ? pendingRegs.filter((r) => r.email.toLowerCase() === normalizedEmail)
      : [];

    // 2. Partial email suggestions (startsWith / includes) when typing
    const partialEmailMatches =
      normalizedEmail.length >= 2 && emailPendingMatches.length === 0
        ? pendingRegs.filter((r) => r.email.toLowerCase().includes(normalizedEmail))
        : [];

    if (emailPendingMatches.length > 0) {
      if (parsedAmount !== null) {
        const exactBoth = emailPendingMatches.find(
          (r) => r.totalAmountSoles === parsedAmount
        );
        if (exactBoth) {
          return { kind: 'exact_match' as const, reg: exactBoth };
        }
        return {
          kind: 'email_amount_mismatch' as const,
          reg: emailPendingMatches[0],
        };
      }
      return { kind: 'email_only_match' as const, reg: emailPendingMatches[0] };
    }

    if (partialEmailMatches.length > 0) {
      const narrowed =
        parsedAmount !== null
          ? partialEmailMatches.filter((r) => r.totalAmountSoles === parsedAmount)
          : partialEmailMatches;
      return {
        kind: 'suggestions' as const,
        candidates: (narrowed.length > 0 ? narrowed : partialEmailMatches).slice(0, 4),
      };
    }

    // 3. Amount-only matches when email is empty or not found in pending
    const amountPendingMatches =
      parsedAmount !== null
        ? pendingRegs.filter((r) => r.totalAmountSoles === parsedAmount)
        : [];

    if (!normalizedEmail && amountPendingMatches.length > 0) {
      return {
        kind: 'amount_candidates' as const,
        candidates: amountPendingMatches.slice(0, 4),
      };
    }

    return {
      kind: 'no_pending_found' as const,
      amountCandidates: amountPendingMatches.slice(0, 3),
    };
  }, [normalizedEmail, parsedAmount, pendingRegs]);

  const officialTicketCount =
    parsedAmount !== null ? OFFICIAL_AMOUNT_TO_TICKETS[parsedAmount] ?? null : null;
  const officialPack =
    officialTicketCount !== null ? calculateTicketPack(officialTicketCount) : null;

  const effectiveQuickName =
    customName.trim() ||
    approvedForEmail[0]?.displayName ||
    (EMAIL_REGEX.test(normalizedEmail) ? inferNameFromEmail(normalizedEmail) : '');

  async function handleOneClickApprove(reg: RaffleRegistration) {
    setLocalError(null);
    await onApprovePending(reg);
    setEmailInput('');
    setAmountInput('');
    setCustomName('');
    setRefNote('');
  }

  async function handleOneClickDirectWhatsAppConfirm() {
    setLocalError(null);
    const cleanEmail = normalizedEmail.slice(0, EMAIL_MAX);
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setLocalError('Ingresa un correo electrónico válido del cliente para vincular el pago.');
      return;
    }
    if (!officialPack) {
      setLocalError(
        'Ingresa un monto oficial válido (S/ 10, 20, 25, 32, 40, 48, 56, 64, 72 u 80).'
      );
      return;
    }
    const cleanName = effectiveQuickName.trim().slice(0, DISPLAY_NAME_MAX);
    if (cleanName.length < DISPLAY_NAME_MIN) {
      setLocalError('Escribe un nombre (mínimo 2 caracteres) para mostrar en la barra dorada.');
      return;
    }
    if (freeSlotNumbers.length < officialPack.totalSlots) {
      setLocalError(
        `Solo quedan ${freeSlotNumbers.length} espacios disponibles en la barra dorada.`
      );
      return;
    }

    setCreating(true);
    try {
      const ok = await onQuickCreateAndApprove({
        displayName: cleanName,
        email: cleanEmail,
        phoneOrRef:
          refNote.trim().slice(0, PHONE_REF_MAX) || `Pago WhatsApp · S/ ${officialPack.totalAmountSoles}`,
        ticketCount: officialPack.totalSlots,
        dedication: 'Para alguien especial',
        giftMessage: '',
      });
      if (ok) {
        setEmailInput('');
        setAmountInput('');
        setCustomName('');
        setRefNote('');
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div
      id="vinculador-whatsapp"
      className="bg-[#141115] border border-emerald-500/35 rounded-2xl p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-emerald-400">
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-bold tracking-[0.18em] uppercase">
              Vinculación Automática de Pagos por WhatsApp
            </span>
          </div>
          <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
            Vincula el pago recibido en WhatsApp y confirma con 1 clic
          </h3>
          <p className="text-xs text-[#B2A69E] leading-relaxed">
            Ingresa el <strong className="text-[#F7F1E8]">correo del cliente</strong> y el{' '}
            <strong className="text-[#F7F1E8]">monto recibido en Yape</strong>. El panel busca
            automáticamente su registro pendiente para aprobarlo con un solo clic —o crea y aprueba
            sus espacios al instante si solo pagó por WhatsApp.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#E8CE8E] bg-[#0B0A0C] border border-white/10 rounded-lg px-3 py-1.5 shrink-0">
          {freeSlotNumbers.length} / {MAX_SLOTS} espacios libres
        </span>
      </div>

      {/* Inputs: Email + Amount + Quick Presets */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-6 space-y-1.5">
          <label
            htmlFor="wa-match-email"
            className="text-xs font-semibold text-[#F7F1E8] flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Correo del cliente</span>
          </label>
          <input
            ref={emailInputRef}
            id="wa-match-email"
            type="email"
            maxLength={EMAIL_MAX}
            value={emailInput}
            onChange={(e) => {
              setEmailInput(e.target.value);
              setLocalError(null);
            }}
            placeholder="Ej. cliente@gmail.com"
            list="pending-emails-datalist"
            className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-emerald-400"
          />
          <datalist id="pending-emails-datalist">
            {pendingRegs.map((r) => (
              <option key={r.id} value={r.email}>
                {r.displayName} · S/ {r.totalAmountSoles}
              </option>
            ))}
          </datalist>
        </div>

        <div className="md:col-span-3 space-y-1.5">
          <label
            htmlFor="wa-match-amount"
            className="text-xs font-semibold text-[#F7F1E8] block"
          >
            Monto Yape (S/)
          </label>
          <input
            id="wa-match-amount"
            type="number"
            min={10}
            max={120}
            step={1}
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setLocalError(null);
            }}
            placeholder="Ej. 10, 25, 40"
            className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-emerald-400"
          />
        </div>

        <div className="md:col-span-3 space-y-1.5">
          <label
            htmlFor="wa-match-ref"
            className="text-xs font-semibold text-[#F7F1E8] block"
          >
            Ref. / Operación (opcional)
          </label>
          <input
            id="wa-match-ref"
            type="text"
            maxLength={PHONE_REF_MAX}
            value={refNote}
            onChange={(e) => setRefNote(e.target.value)}
            placeholder="Ej. Op. 482910"
            className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-emerald-400"
          />
        </div>
      </div>

      {/* Quick Amount Selector Row */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-[#B2A69E] mr-1">Montos oficiales:</span>
        {QUICK_AMOUNTS.map((item) => {
          const active = parsedAmount === item.amount;
          return (
            <button
              key={item.amount}
              type="button"
              onClick={() => {
                setAmountInput(String(item.amount));
                setLocalError(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-emerald-500 text-[#0B1210] font-bold'
                  : 'bg-[#0B0A0C] border border-white/15 text-[#C8BEB7] hover:border-emerald-400/60 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {localError && (
        <div
          role="alert"
          className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{localError}</span>
        </div>
      )}

      {/* Automatic Link Match Output */}
      {matchState.kind === 'exact_match' && (
        <div className="rounded-xl bg-emerald-950/45 border border-emerald-500/55 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>¡Registro vinculado automáticamente! Correo y monto coinciden al 100%</span>
            </div>
            <p className="text-sm font-semibold text-[#F7F1E8]">
              {matchState.reg.displayName}{' '}
              <span className="font-normal text-[#C8BEB7]">· {matchState.reg.email}</span>
            </p>
            <p className="text-xs font-mono tabular-nums text-[#E8CE8E]">
              Monto: S/ {matchState.reg.totalAmountSoles}.00 · {matchState.reg.totalSlots}{' '}
              {matchState.reg.totalSlots === 1 ? 'espacio' : 'espacios'} (se asignarán:{' '}
              {freeSlotNumbers
                .slice(0, matchState.reg.totalSlots)
                .map(formatSlotCode)
                .join(', ') || 'Sin cupo'}
              )
            </p>
            {matchState.reg.giftMessage && (
              <p className="text-xs italic text-[#F4DE9E]">
                Tarjetita: &ldquo;{matchState.reg.giftMessage}&rdquo;
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={
              busyId === matchState.reg.id ||
              freeSlotNumbers.length < matchState.reg.totalSlots
            }
            onClick={() => void handleOneClickApprove(matchState.reg)}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091410] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span>
              {busyId === matchState.reg.id
                ? 'Confirmando...'
                : 'Confirmar pago con 1 clic'}
            </span>
          </button>
        </div>
      )}

      {matchState.kind === 'email_only_match' && (
        <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
              <Link2 className="w-4 h-4 shrink-0" />
              <span>Registro pendiente encontrado por correo</span>
            </div>
            <p className="text-sm font-semibold text-[#F7F1E8]">
              {matchState.reg.displayName}{' '}
              <span className="font-normal text-[#C8BEB7]">· {matchState.reg.email}</span>
            </p>
            <p className="text-xs font-mono tabular-nums text-[#E8CE8E]">
              Solicitud pendiente por S/ {matchState.reg.totalAmountSoles}.00 (
              {matchState.reg.totalSlots}{' '}
              {matchState.reg.totalSlots === 1 ? 'espacio' : 'espacios'})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAmountInput(String(matchState.reg.totalAmountSoles))}
              className="px-3.5 py-2 rounded-lg border border-white/20 text-xs text-[#E3DBD5] hover:text-white cursor-pointer whitespace-nowrap"
            >
              Usar S/ {matchState.reg.totalAmountSoles}
            </button>
            <button
              type="button"
              disabled={
                busyId === matchState.reg.id ||
                freeSlotNumbers.length < matchState.reg.totalSlots
              }
              onClick={() => void handleOneClickApprove(matchState.reg)}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091410] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>Confirmar pago (S/ {matchState.reg.totalAmountSoles})</span>
            </button>
          </div>
        </div>
      )}

      {matchState.kind === 'email_amount_mismatch' && (
        <div className="rounded-xl bg-amber-950/40 border border-amber-500/45 p-4 space-y-3">
          <div className="flex items-start gap-2 text-amber-300 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Correo encontrado en pendientes ({matchState.reg.displayName}), pero su solicitud es
              por S/ {matchState.reg.totalAmountSoles}.00 y tú ingresaste S/ {parsedAmount}.00
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={
                busyId === matchState.reg.id ||
                freeSlotNumbers.length < matchState.reg.totalSlots
              }
              onClick={() => void handleOneClickApprove(matchState.reg)}
              className="champagne-cta px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Aprobar solicitud original (S/ {matchState.reg.totalAmountSoles})</span>
            </button>
            {officialPack && (
              <button
                type="button"
                disabled={creating || freeSlotNumbers.length < officialPack.totalSlots}
                onClick={() => {
                  setCustomName(matchState.reg.displayName);
                  void handleOneClickDirectWhatsAppConfirm();
                }}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091410] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Confirmar pago real por S/ {officialPack.totalAmountSoles} (
                  {officialPack.totalSlots}{' '}
                  {officialPack.totalSlots === 1 ? 'espacio' : 'espacios'})
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {(matchState.kind === 'suggestions' || matchState.kind === 'amount_candidates') && (
        <div className="rounded-xl bg-[#0B0A0C] border border-white/10 p-4 space-y-2.5">
          <p className="text-xs font-semibold text-[#E8CE8E] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>
              {matchState.kind === 'amount_candidates'
                ? `Solicitudes pendientes que coinciden con S/ ${parsedAmount}.00:`
                : 'Coincidencias sugeridas en solicitudes pendientes:'}
            </span>
          </p>
          <div className="divide-y divide-white/10">
            {matchState.candidates.map((cand) => (
              <div
                key={cand.id}
                className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-xs min-w-0">
                  <p className="font-semibold text-[#F7F1E8]">
                    {cand.displayName}{' '}
                    <span className="font-normal text-[#B2A69E]">· {cand.email}</span>
                  </p>
                  <p className="font-mono tabular-nums text-[#E8CE8E]">
                    S/ {cand.totalAmountSoles}.00 · {cand.totalSlots}{' '}
                    {cand.totalSlots === 1 ? 'espacio' : 'espacios'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailInput(cand.email);
                      setAmountInput(String(cand.totalAmountSoles));
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-white/15 text-[11px] text-[#C8BEB7] hover:text-white cursor-pointer"
                  >
                    Seleccionar
                  </button>
                  <button
                    type="button"
                    disabled={
                      busyId === cand.id || freeSlotNumbers.length < cand.totalSlots
                    }
                    onClick={() => void handleOneClickApprove(cand)}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#091410] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>Confirmar 1 clic</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {matchState.kind === 'no_pending_found' && (
        <div className="rounded-xl bg-[#0B0A0C] border border-white/15 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#F7F1E8] flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  No hay solicitud pendiente con ese correo — puedes confirmar el pago directo aquí
                </span>
              </p>
              {approvedForEmail.length > 0 && (
                <p className="text-[11px] text-[#E8CE8E]">
                  Nota: {approvedForEmail[0].displayName} ya tiene {approvedForEmail.length}{' '}
                  {approvedForEmail.length === 1 ? 'registro aprobado' : 'registros aprobados'}{' '}
                  previos. Se sumarán nuevos espacios.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6 space-y-1">
              <label
                htmlFor="wa-direct-name"
                className="block text-[11px] font-semibold text-[#C8BEB7]"
              >
                Nombre para la barra dorada
              </label>
              <input
                id="wa-direct-name"
                type="text"
                maxLength={DISPLAY_NAME_MAX}
                value={customName || effectiveQuickName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ej. María Fernanda"
                className="w-full rounded-xl bg-[#141115] border border-white/15 px-3 py-2 text-xs text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="sm:col-span-6 flex items-center justify-end">
              <button
                type="button"
                disabled={
                  creating ||
                  !EMAIL_REGEX.test(normalizedEmail) ||
                  !officialPack ||
                  freeSlotNumbers.length < (officialPack?.totalSlots || 1)
                }
                onClick={() => void handleOneClickDirectWhatsAppConfirm()}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#091410] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>
                  {creating
                    ? 'Confirmando y asignando...'
                    : officialPack
                      ? `Confirmar S/ ${officialPack.totalAmountSoles} y asignar ${officialPack.totalSlots} ${
                          officialPack.totalSlots === 1 ? 'espacio' : 'espacios'
                        } (1 clic)`
                      : 'Ingresa correo y monto oficial (ej. 10, 25, 40)'}
                </span>
              </button>
            </div>
          </div>

          {matchState.amountCandidates.length > 0 && (
            <div className="pt-2.5 border-t border-white/10 space-y-1.5">
              <p className="text-[11px] text-[#B2A69E]">
                ¿Quizás corresponde a alguna de estas solicitudes pendientes por S/ {parsedAmount}?
              </p>
              <div className="flex flex-wrap gap-2">
                {matchState.amountCandidates.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => {
                      setEmailInput(cand.email);
                      setAmountInput(String(cand.totalAmountSoles));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#141115] border border-white/15 hover:border-emerald-400/60 text-[11px] text-[#E3DBD5] cursor-pointer"
                  >
                    {cand.displayName} ({cand.email})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
