import { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import { MAX_SLOTS, TICKET_PRICE_SOLES } from '../types';

const BOX_HOMBRE_ABIERTA = '/assets/box-hombre-abierta.png';
const BOX_MUJER_ABIERTA = '/assets/box-mujer-abierta.png';
const BOX_HOMBRE_CERRADA = '/assets/box-hombre-cerrada.png?v=2';
const BOX_MUJER_CERRADA = '/assets/box-mujer-cerrada.png?v=2';

interface FreeRegisterPopupProps {
  isOpen: boolean;
  reason: 'timer' | 'exit';
  signingIn: boolean;
  onClose: () => void;
  onRegisterFree: () => Promise<void>;
}

export function FreeRegisterPopup({
  isOpen,
  reason,
  signingIn,
  onClose,
  onRegisterFree,
}: FreeRegisterPopupProps) {
  const [viewMode, setViewMode] = useState<'open' | 'closed'>('open');
  const isExitIntent = reason === 'exit';

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="free-register-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0B090A]/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-[560px] rounded-2xl bg-[#151114] text-[#FAF6F0] border border-[#C49A3E]/45 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.92)] overflow-hidden">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso de registro"
          className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-xl bg-[#1E181C]/90 border border-white/15 text-[#C8BEB7] hover:text-[#FAF6F0] hover:border-[#E2BE6D]/60 transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2BE6D]"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Showcase: Both Presentations (Hombre + Mujer) */}
        <div className="relative bg-gradient-to-b from-[#1E171B] to-[#130F12] border-b border-[#C49A3E]/25 px-6 pt-6 pb-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(226,190,109,0.18),transparent_68%)]"
          />

          <div className="relative z-10 flex flex-col items-center gap-4">
            {/* Compact Presentation Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0D0A0C] border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('open')}
                className={`px-3 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'open'
                    ? 'bg-[#E2BE6D] text-[#141115]'
                    : 'text-[#B8ACA5] hover:text-[#FAF6F0]'
                }`}
              >
                Abiertas
              </button>
              <button
                type="button"
                onClick={() => setViewMode('closed')}
                className={`px-3 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'closed'
                    ? 'bg-[#E2BE6D] text-[#141115]'
                    : 'text-[#B8ACA5] hover:text-[#FAF6F0]'
                }`}
              >
                En su cajita
              </button>
            </div>

            {/* Side-by-Side Both Clean Transparent PNG Gift Boxes */}
            <div className="grid grid-cols-2 gap-4 sm:gap-6 w-full max-w-[400px] items-end">
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-full aspect-[4/4.2] flex items-center justify-center">
                  <ImageWithFallback
                    src={viewMode === 'open' ? BOX_HOMBRE_ABIERTA : BOX_HOMBRE_CERRADA}
                    alt="Caja NIMIA GIFT BOX Edición Hombre"
                    fallbackTitle="Edición Hombre"
                    className="w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)]"
                  />
                </div>
                <p className="text-[11px] font-medium tracking-[0.12em] text-[#E2BE6D]">
                  EDICIÓN HOMBRE
                </p>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <div className="w-full aspect-[4/4.2] flex items-center justify-center">
                  <ImageWithFallback
                    src={viewMode === 'open' ? BOX_MUJER_ABIERTA : BOX_MUJER_CERRADA}
                    alt="Caja NIMIA GIFT BOX Edición Mujer"
                    fallbackTitle="Edición Mujer"
                    className="w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)]"
                  />
                </div>
                <p className="text-[11px] font-medium tracking-[0.12em] text-[#E2BE6D]">
                  EDICIÓN MUJER
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copy & Action */}
        <div className="p-6 sm:p-7 text-center space-y-5">
          <div className="space-y-2.5">
            <p className="text-[11px] font-mono tabular-nums tracking-[0.18em] text-[#E2BE6D]">
              {isExitIntent
                ? `ANTES DE IRTE · SOLO ${MAX_SLOTS} ESPACIOS · DESDE S/ ${TICKET_PRICE_SOLES}`
                : `NIMIA GIFT BOX · SOLO ${MAX_SLOTS} ESPACIOS · DESDE S/ ${TICKET_PRICE_SOLES}`}
            </p>
            <h2
              id="free-register-popup-title"
              className="font-display text-2xl sm:text-3xl font-bold type-3d-gold leading-tight text-balance"
            >
              {isExitIntent
                ? '¿Ya te vas? Regístrate gratis antes de salir'
                : 'Regístrate gratis para participar'}
            </h2>
            <p className="text-sm text-[#CEC3BC] leading-relaxed max-w-md mx-auto">
              {isExitIntent ? (
                <>
                  No dejes pasar la oportunidad de sorprender a esa persona especial con solo{' '}
                  <strong className="text-[#FAF6F0]">S/ {TICKET_PRICE_SOLES}</strong>. Regístrate
                  gratis en segundos y asegura tu lugar antes de que se llenen los {MAX_SLOTS}{' '}
                  espacios.
                </>
              ) : (
                <>
                  Los pequeños detalles no cuestan mucho — lo que enamora es la intención. Crea tu
                  registro gratuito en segundos y elige desde 1 boleto por solo{' '}
                  <strong className="text-[#FAF6F0]">S/ {TICKET_PRICE_SOLES}</strong>.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void onRegisterFree()}
              className="w-full sm:w-auto champagne-cta min-h-[48px] px-7 py-3 rounded-xl text-xs sm:text-sm font-bold tracking-wide inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-55 cursor-pointer whitespace-nowrap"
            >
              <span>
                {signingIn
                  ? 'Conectando...'
                  : isExitIntent
                    ? 'Registrarme gratis ahora'
                    : 'Registrarme gratis ahora'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-medium text-[#B8ACA5] hover:text-[#FAF6F0] border border-white/15 hover:border-white/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isExitIntent ? 'Salir por ahora' : 'Seguir viendo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
