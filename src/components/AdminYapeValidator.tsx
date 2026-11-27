import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  ScanSearch,
  ShieldCheck,
  Upload,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import {
  calculateTicketPack,
  type RaffleRegistration,
} from '../types';

export interface YapeValidationResult {
  isYapeReceipt: boolean;
  hasYapeOrOperacion: boolean;
  detectedKeywords: string[];
  recipientName: string;
  expectedRecipient: string;
  matchesRecipient: boolean;
  payerName: string;
  amountSoles: number | null;
  expectedAmountSoles: number | null;
  matchesExpectedAmount: boolean | null;
  suggestedTickets: number | null;
  operationCode: string;
  dateTimeText: string;
  confidence: 'alta' | 'media' | 'baja';
  summary: string;
  passedAllChecks: boolean;
}

interface AdminYapeValidatorProps {
  user: User;
  targetPendingReg: RaffleRegistration | null;
  pendingRegs: RaffleRegistration[];
  freeSlotsCount: number;
  busyId: string | null;
  onClearTarget: () => void;
  onApprovePending: (reg: RaffleRegistration) => Promise<void>;
  onMarkPendingVerified: (regId: string, result: YapeValidationResult) => void;
  onPrefillManualSale: (data: {
    displayName: string;
    phoneOrRef: string;
    ticketCount: number;
    amountSoles: number | null;
  }) => void;
}

const DEFAULT_RECIPIENT = 'Selene Cort';
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.readAsDataURL(file);
  });
}

export function AdminYapeValidator({
  user,
  targetPendingReg,
  pendingRegs,
  freeSlotsCount,
  busyId,
  onClearTarget,
  onApprovePending,
  onMarkPendingVerified,
  onPrefillManualSale,
}: AdminYapeValidatorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [expectedRecipient, setExpectedRecipient] = useState<string>(DEFAULT_RECIPIENT);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<YapeValidationResult | null>(null);

  // Reset result whenever the target pending registration changes
  useEffect(() => {
    setResult(null);
    setErrorMsg(null);
  }, [targetPendingReg?.id]);

  // Allow pasting a WhatsApp screenshot directly with Ctrl+V / Cmd+V when focused on the panel
  async function loadImageFile(file: File) {
    setErrorMsg(null);
    setResult(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrorMsg('Formato no permitido. Sube o pega una captura PNG, JPG o WEBP.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('La imagen pesa más de 4 MB. Usa una captura más ligera.');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setPreviewUrl(dataUrl);
      setMimeType(file.type);
    } catch {
      setErrorMsg('No se pudo cargar la captura seleccionada.');
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void loadImageFile(file);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void loadImageFile(file);
          return;
        }
      }
    }
  }

  async function handleRunValidation() {
    if (!previewUrl) {
      setErrorMsg('Primero sube o pega (Ctrl+V) la captura de Yape del cliente.');
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/validate-yape-voucher', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType,
          expectedRecipient: expectedRecipient.trim() || DEFAULT_RECIPIENT,
          expectedAmountSoles: targetPendingReg ? targetPendingReg.totalAmountSoles : null,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        result?: YapeValidationResult;
      };

      if (!response.ok || !payload.ok || !payload.result) {
        setErrorMsg(payload.error || 'No se pudo analizar la captura.');
        return;
      }

      setResult(payload.result);
      if (targetPendingReg) {
        onMarkPendingVerified(targetPendingReg.id, payload.result);
      }
    } catch {
      setErrorMsg('Error de conexión con el verificador de comprobantes. Intenta de nuevo.');
    } finally {
      setAnalyzing(false);
    }
  }

  // Find a matching pending registration if validating a standalone WhatsApp receipt
  const autoMatchedPending =
    !targetPendingReg && result?.amountSoles
      ? pendingRegs.find((reg) => {
          const sameAmount = reg.totalAmountSoles === Math.round(result.amountSoles || 0);
          if (!sameAmount) return false;
          if (!result.payerName) return true;
          const firstWord = result.payerName.toLowerCase().split(' ')[0];
          return firstWord.length >= 3 && reg.displayName.toLowerCase().includes(firstWord);
        }) ||
        pendingRegs.find((reg) => reg.totalAmountSoles === Math.round(result.amountSoles || 0)) ||
        null
      : null;

  const suggestedPack =
    result?.suggestedTickets ? calculateTicketPack(result.suggestedTickets) : null;

  return (
    <div
      id="validador-yape"
      onPaste={handlePaste}
      tabIndex={-1}
      className="bg-[#141115] border border-[#00D1B2]/35 rounded-2xl p-6 space-y-5 focus:outline-none"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#00D1B2]">
            <ScanSearch className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-bold tracking-[0.18em] uppercase">
              Validación Automática de Comprobante Yape
            </span>
          </div>
          <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
            Verifica «Yape / Operación», destinatario y monto antes de aprobar
          </h3>
          <p className="text-xs text-[#B2A69E] leading-relaxed">
            Sube o pega con <span className="font-mono text-[#F7F1E8]">Ctrl+V</span> la captura que
            te envió el cliente por WhatsApp. El lector detecta palabras clave (Yape / Operación),
            verifica que diga <strong className="text-[#F7F1E8]">{expectedRecipient}</strong> y lee
            el monto exacto.
          </p>
        </div>

        {/* Editable expected beneficiary (defaults to Selene Cort) */}
        <div className="shrink-0 w-full md:w-56 space-y-1">
          <label
            htmlFor="expected-yape-recipient"
            className="block text-[11px] font-semibold text-[#B2A69E]"
          >
            Titular esperado en Yape
          </label>
          <input
            id="expected-yape-recipient"
            type="text"
            maxLength={60}
            value={expectedRecipient}
            onChange={(e) => setExpectedRecipient(e.target.value)}
            placeholder="Selene Cort"
            className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3 py-2 text-xs font-semibold text-[#F7F1E8] focus:outline-none focus:border-[#00D1B2]"
          />
        </div>
      </div>

      {/* Active Pending Registration Banner (when triggered from a pending row) */}
      {targetPendingReg && (
        <div className="rounded-xl bg-[#1D1620] border border-[#D5B263]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <p className="font-bold text-[#E8CE8E]">
              Verificando solicitud pendiente de {targetPendingReg.displayName}
            </p>
            <p className="text-[#C8BEB7] font-mono tabular-nums">
              {targetPendingReg.email} · Esperado:{' '}
              <strong className="text-white">S/ {targetPendingReg.totalAmountSoles}.00</strong> (
              {targetPendingReg.totalSlots}{' '}
              {targetPendingReg.totalSlots === 1 ? 'espacio' : 'espacios'})
            </p>
          </div>
          <button
            type="button"
            onClick={onClearTarget}
            className="text-xs text-[#B2A69E] hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Validar captura libre</span>
          </button>
        </div>
      )}

      {/* Upload / Paste Zone + Results Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Drop/Paste/Upload Control */}
        <div className="lg:col-span-5 space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border border-dashed border-white/25 hover:border-[#00D1B2]/70 bg-[#0B0A0C] p-4 text-center cursor-pointer transition-colors space-y-3"
          >
            {previewUrl ? (
              <div className="space-y-2">
                <img
                  src={previewUrl}
                  alt="Vista previa de captura Yape"
                  className="max-h-56 mx-auto rounded-lg object-contain border border-white/10"
                />
                <p className="text-[11px] text-[#B2A69E]">
                  Haz clic para cambiar la imagen o pega otra con Ctrl+V
                </p>
              </div>
            ) : (
              <div className="py-6 space-y-2.5">
                <div className="w-11 h-11 rounded-xl bg-[#742284]/35 border border-[#00D1B2]/35 mx-auto flex items-center justify-center text-[#00D1B2]">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#F7F1E8]">
                    Subir captura de Yape o pegar (Ctrl+V)
                  </p>
                  <p className="text-[11px] text-[#B2A69E]">
                    PNG, JPG o WEBP · Máx. 4 MB (no se guarda en la base de datos)
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!previewUrl || analyzing}
              onClick={() => void handleRunValidation()}
              className="flex-1 min-h-[42px] px-4 py-2.5 rounded-xl bg-[#00D1B2] hover:bg-[#00E0BE] text-[#140B1A] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Analizando captura...</span>
                </>
              ) : (
                <>
                  <ScanSearch className="w-4 h-4 shrink-0" />
                  <span>Validación Automática</span>
                </>
              )}
            </button>

            {previewUrl && (
              <button
                type="button"
                disabled={analyzing}
                onClick={() => {
                  setPreviewUrl(null);
                  setResult(null);
                  setErrorMsg(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-white/15 text-xs text-[#B2A69E] hover:text-white cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Right: Structured Verification Checklist & Instant Action */}
        <div className="lg:col-span-7">
          {!result ? (
            <div className="rounded-xl bg-[#0B0A0C] border border-white/10 p-5 space-y-3 text-xs text-[#B2A69E]">
              <p className="font-semibold text-[#F7F1E8] flex items-center gap-2">
                <ClipboardPaste className="w-4 h-4 text-[#D5B263]" />
                <span>¿Qué revisa la Validación Automática?</span>
              </p>
              <ul className="space-y-2 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-[#00D1B2] font-bold">1.</span>
                  <span>
                    Detecta palabras clave oficiales del voucher como{' '}
                    <strong className="text-[#F7F1E8]">«Yape»</strong>,{' '}
                    <strong className="text-[#F7F1E8]">«¡Yapeaste!»</strong> u{' '}
                    <strong className="text-[#F7F1E8]">«Operación»</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#00D1B2] font-bold">2.</span>
                  <span>
                    Verifica que el destino del pago muestre{' '}
                    <strong className="text-[#F7F1E8]">{expectedRecipient}</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#00D1B2] font-bold">3.</span>
                  <span>
                    Lee el <strong className="text-[#F7F1E8]">monto exacto en soles</strong> y el
                    código de operación, y calcula automáticamente los boletos correspondientes.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#00D1B2] font-bold">4.</span>
                  <span>
                    Si el cliente te pagó por WhatsApp sin registrarse antes en la web, podrás
                    cargar sus datos directo en{' '}
                    <strong className="text-[#F7F1E8]">Registrar venta directa</strong> para solo
                    escribir su correo y aprobarlo al instante.
                  </span>
                </li>
              </ul>
            </div>
          ) : (
            <div
              className={`rounded-xl border p-5 space-y-4 ${
                result.passedAllChecks
                  ? 'bg-emerald-950/35 border-emerald-500/45'
                  : 'bg-amber-950/35 border-amber-500/45'
              }`}
            >
              {/* Verdict Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {result.passedAllChecks ? (
                    <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                  )}
                  <p className="text-sm font-bold text-[#F7F1E8]">
                    {result.passedAllChecks
                      ? 'Comprobante Yape verificado correctamente'
                      : 'Revisión manual recomendada antes de aprobar'}
                  </p>
                </div>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-black/35 text-[#C8BEB7]">
                  Confianza: {result.confidence}
                </span>
              </div>

              <p className="text-xs text-[#E3DBD5] leading-relaxed">{result.summary}</p>

              {/* 3 Core Check Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {/* Check 1: Keywords */}
                <div className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {result.hasYapeOrOperacion ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="text-[#F7F1E8]">Yape / Operación</span>
                  </div>
                  <p className="text-[11px] text-[#B2A69E] break-words">
                    {result.detectedKeywords.length > 0
                      ? result.detectedKeywords.slice(0, 4).join(', ')
                      : 'No se detectaron palabras clave'}
                  </p>
                </div>

                {/* Check 2: Recipient (Selene Cort) */}
                <div className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {result.matchesRecipient ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="text-[#F7F1E8]">Titular ({result.expectedRecipient})</span>
                  </div>
                  <p className="text-[11px] text-[#B2A69E] break-words">
                    {result.recipientName || 'No visible en captura'}
                  </p>
                </div>

                {/* Check 3: Amount */}
                <div className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {result.amountSoles !== null && result.matchesExpectedAmount !== false ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="text-[#F7F1E8]">Monto detectado</span>
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#E8CE8E] font-bold">
                    {result.amountSoles !== null
                      ? `S/ ${result.amountSoles.toFixed(2)}`
                      : 'No legible'}
                    {result.expectedAmountSoles !== null && (
                      <span className="font-sans font-normal text-[#B2A69E]">
                        {' '}
                        (esperado S/ {result.expectedAmountSoles})
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Extra Metadata Detected */}
              {(result.operationCode || result.payerName || result.dateTimeText) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#C8BEB7] font-mono">
                  {result.operationCode && <span>Op.: {result.operationCode}</span>}
                  {result.payerName && <span>Pagador: {result.payerName}</span>}
                  {result.dateTimeText && <span>Fecha: {result.dateTimeText}</span>}
                </div>
              )}

              {/* Contextual Next Action Buttons */}
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2.5">
                {targetPendingReg ? (
                  <button
                    type="button"
                    disabled={
                      busyId === targetPendingReg.id ||
                      freeSlotsCount < targetPendingReg.totalSlots
                    }
                    onClick={() => void onApprovePending(targetPendingReg)}
                    className="champagne-cta px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Aprobar solicitud de {targetPendingReg.displayName}</span>
                  </button>
                ) : (
                  <>
                    {autoMatchedPending && (
                      <button
                        type="button"
                        disabled={
                          busyId === autoMatchedPending.id ||
                          freeSlotsCount < autoMatchedPending.totalSlots
                        }
                        onClick={() => void onApprovePending(autoMatchedPending)}
                        className="champagne-cta px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Aprobar solicitud coincidente: {autoMatchedPending.displayName} (S/{' '}
                          {autoMatchedPending.totalAmountSoles})
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        onPrefillManualSale({
                          displayName: result.payerName || '',
                          phoneOrRef: result.operationCode
                            ? `Yape Op. ${result.operationCode}`
                            : 'Yape verificado',
                          ticketCount: suggestedPack ? suggestedPack.totalSlots : 1,
                          amountSoles: result.amountSoles,
                        })
                      }
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/20 text-[#F7F1E8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#00D1B2] shrink-0" />
                      <span>
                        Vincular con correo del cliente (1 clic)
                        {result.amountSoles
                          ? ` · S/ ${Math.round(result.amountSoles)}`
                          : ''}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
