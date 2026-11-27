import { ArrowRight, Gift, Heart, UserCheck } from 'lucide-react';
import {
  GIFT_MESSAGE_MAX,
  TICKET_PRICE_SOLES,
  type DedicationOption,
} from '../types';

interface GiftDedicationSectionProps {
  dedication: DedicationOption;
  giftMessage: string;
  onDedicationChange: (value: DedicationOption) => void;
  onGiftMessageChange: (value: string) => void;
  onReserveWithDedication: () => void;
}

const SUGGESTED_PHRASES = [
  'Para ti, porque mereces detalles bonitos hoy y siempre.',
  'Un pequeño detalle para recordarte lo especial que eres para mí.',
  'Que este aroma te acompañe y te recuerde cuánto te quiero.',
];

export function GiftDedicationSection({
  dedication,
  giftMessage,
  onDedicationChange,
  onGiftMessageChange,
  onReserveWithDedication,
}: GiftDedicationSectionProps) {
  const isGift = dedication === 'Para alguien especial';
  const trimmedMessage = giftMessage.trim();

  return (
    <section
      id="dedicatoria"
      className="py-16 sm:py-20 bg-[#F6EFE5] border-y border-[#E5D8C6]"
    >
      <div className="max-w-[1040px] mx-auto px-5 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Toggle + Heartfelt Dedication Composer */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-[0.22em] text-[#8C671B]">
                TARJETITA PERSONALIZADA INCLUIDA
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold type-3d-ink leading-tight">
                ¿Lo quieres para regalar?
              </h2>
              <p className="text-sm sm:text-base text-[#4E433F] leading-relaxed">
                Podemos enviarlo con una pequeña dedicatoria de tu parte.{' '}
                <strong className="text-[#1A1416]">Escribe lo que te salga del corazón</strong> y,
                si ganas, imprimiremos tu mensaje en la tarjetita dentro de la caja NIMIA GIFT BOX.
              </p>
            </div>

            {/* Clean Segmented Choice */}
            <div className="inline-grid grid-cols-2 gap-1.5 p-1 bg-white border border-[#DDD0BF] rounded-xl w-full sm:w-auto">
              {(
                [
                  { value: 'Para alguien especial', label: 'Sí, para regalar' },
                  { value: 'Para mí', label: 'Es para mí' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onDedicationChange(opt.value)}
                  className={`px-4 py-2.5 text-xs font-bold rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    dedication === opt.value
                      ? 'bg-[#161214] text-[#FAF6F0] shadow-sm'
                      : 'text-[#5C504B] hover:text-[#1A1416]'
                  }`}
                >
                  {opt.value === 'Para alguien especial' ? (
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            {isGift ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="page-gift-dedication"
                    className="text-xs font-bold text-[#1A1416] flex items-center gap-1.5"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#741529] shrink-0" />
                    <span>Tu mensaje para la tarjetita (opcional)</span>
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-[#7C7068]">
                    {giftMessage.length}/{GIFT_MESSAGE_MAX}
                  </span>
                </div>

                <textarea
                  id="page-gift-dedication"
                  rows={3}
                  maxLength={GIFT_MESSAGE_MAX}
                  value={giftMessage}
                  onChange={(e) => onGiftMessageChange(e.target.value)}
                  placeholder="Escribe lo que te salga del corazón..."
                  className="w-full rounded-xl bg-white border border-[#D8C7B2] px-4 py-3 text-sm text-[#1A1416] placeholder:text-[#8E8178] focus:outline-none focus:border-[#741529] focus:ring-2 focus:ring-[#741529]/15 resize-none shadow-xs"
                />

                {/* Subtle Inspiration Starters */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#7C7068]">
                    ¿Necesitas inspiración? Toca una idea para usarla:
                  </p>
                  <div className="flex flex-col sm:flex-row sm:flex-wrap gap-1.5">
                    {SUGGESTED_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => onGiftMessageChange(phrase)}
                        className="text-left text-[11px] text-[#5C504B] hover:text-[#741529] bg-white/80 hover:bg-white border border-[#E5D8C6] hover:border-[#C49A3E] rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
                      >
                        &ldquo;{phrase}&rdquo;
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-white/80 border border-[#E5D8C6] p-4 text-xs sm:text-sm text-[#5C504B] leading-relaxed">
                ¡Perfecto! También mereces consentirte con una caja{' '}
                <strong className="text-[#1A1416]">NIMIA GIFT BOX</strong>. Tu caja igual llegará
                con su tarjetita oficial de bienvenida y luces cálidas.
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onReserveWithDedication}
                className="wine-cta min-h-[50px] px-7 py-3 rounded-xl text-xs sm:text-sm font-bold tracking-wide inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <span>
                  {isGift && trimmedMessage
                    ? `Guardar mi tarjetita y reservar · S/ ${TICKET_PRICE_SOLES}`
                    : `Reservar mi boleto desde S/ ${TICKET_PRICE_SOLES}`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              {isGift && trimmedMessage && (
                <span className="text-xs font-semibold text-emerald-800">
                  ✓ Tu mensaje se cargará automáticamente al reservar
                </span>
              )}
            </div>
          </div>

          {/* Right Column: Live Luxury NIMIA GIFT BOX Stationery Card Preview */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-[380px] rounded-2xl bg-gradient-to-br from-[#FFFDF9] via-[#FBF5E8] to-[#F3E5CA] p-3 shadow-[0_22px_50px_-24px_rgba(32,19,14,0.38)] border border-[#D4B166]/60">
              {/* Inner Gold Foil Frame */}
              <div className="rounded-xl border border-[#C49A3E]/55 px-6 py-7 text-center space-y-5 bg-[radial-gradient(ellipse_at_top,rgba(226,190,109,0.16),transparent_65%)]">
                {/* Stationery Header */}
                <div className="space-y-1">
                  <p className="font-display text-lg font-bold tracking-[0.18em] text-[#741529]">
                    NIMIA
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <span className="h-px w-8 bg-[#C49A3E]/70" />
                    <span className="text-[9px] font-bold tracking-[0.26em] text-[#8C671B]">
                      GIFT BOX
                    </span>
                    <span className="h-px w-8 bg-[#C49A3E]/70" />
                  </div>
                </div>

                {/* Live Handwritten-Feel Message */}
                <div className="min-h-[112px] flex items-center justify-center px-2">
                  {isGift ? (
                    <p
                      className={`font-display italic text-base sm:text-lg leading-relaxed break-words ${
                        trimmedMessage ? 'text-[#23191B]' : 'text-[#8C7B72]'
                      }`}
                    >
                      &ldquo;
                      {trimmedMessage ||
                        'Tu dedicatoria aparecerá aquí, impresa con cariño dentro de la caja NIMIA GIFT BOX.'}
                      &rdquo;
                    </p>
                  ) : (
                    <p className="font-display italic text-base sm:text-lg leading-relaxed text-[#23191B]">
                      &ldquo;¡Gracias por participar! Un detalle pensado para consentirte y hacer
                      brillar tu día.&rdquo;
                    </p>
                  )}
                </div>

                {/* Heart Crest & Footer */}
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-center gap-2.5 text-[#741529]">
                    <span className="h-px w-10 bg-[#C49A3E]/55" />
                    <Heart className="w-3.5 h-3.5 fill-[#741529]/15" />
                    <span className="h-px w-10 bg-[#C49A3E]/55" />
                  </div>
                  <p className="text-[10px] font-semibold tracking-[0.16em] text-[#7C6B61]">
                    {isGift ? 'VISTA PREVIA DE TU TARJETITA' : 'TARJETITA OFICIAL NIMIA'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
