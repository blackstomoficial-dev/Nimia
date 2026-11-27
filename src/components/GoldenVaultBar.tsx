import { motion } from 'motion/react';
import { CheckCircle2, Crown, Plus } from 'lucide-react';
import {
  formatSlotCode,
  MAX_SLOTS,
  type GoldenSlot,
  type RaffleDoc,
} from '../types';

interface GoldenVaultBarProps {
  slots: GoldenSlot[];
  raffle: RaffleDoc | null;
  highlightedSlotNumber: number | null;
  isDrawing: boolean;
  onSelectAvailableSlot: () => void;
}

export function GoldenVaultBar({
  slots,
  raffle,
  highlightedSlotNumber,
  isDrawing,
  onSelectAvailableSlot,
}: GoldenVaultBarProps) {
  const occupiedCount = slots.length;
  const remainingCount = Math.max(0, MAX_SLOTS - occupiedCount);
  const progressRatio = Math.min(1, occupiedCount / MAX_SLOTS);
  const progressPercent = Math.round(progressRatio * 100);

  const slotByNumber = new Map<number, GoldenSlot>();
  for (const slot of slots) {
    slotByNumber.set(slot.slotNumber, slot);
  }

  const participantSummary = Array.from(
    slots
      .reduce((acc, slot) => {
        const key = slot.displayName.trim().toLowerCase();
        const existing = acc.get(key);
        if (existing) {
          existing.count += 1;
          existing.slotNumbers.push(slot.slotNumber);
        } else {
          acc.set(key, {
            displayName: slot.displayName,
            count: 1,
            slotNumbers: [slot.slotNumber],
          });
        }
        return acc;
      }, new Map<string, { displayName: string; count: number; slotNumbers: number[] }>())
      .values()
  ).sort((a, b) => b.count - a.count || a.slotNumbers[0] - b.slotNumbers[0]);

  const hasWinner =
    raffle?.status === 'drawn' &&
    raffle.winnerSlotNumber >= 1 &&
    raffle.winnerDisplayName.trim().length > 0;

  return (
    <section id="barra-dorada" className="py-16 sm:py-22 border-t border-[#E6DDD1] bg-[#FAF6F0]">
      <div className="max-w-[1080px] mx-auto px-5 sm:px-6 space-y-10">
        {/* Centered Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <p className="text-xs font-bold tracking-[0.2em] text-[#8C671B]">
            BARRA DORADA EN VIVO
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold type-3d-ink leading-[1.1]">
            Solo 15 espacios exclusivos.
          </h2>
          <p className="text-sm sm:text-base text-[#4E433F] leading-relaxed">
            Cada espacio ocupado se enciende en dorado y vino tinto con el nombre del participante.
            Cuantos más boletos adquieras, más espacios llevan tu nombre y mayores son tus
            oportunidades.
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono tabular-nums text-sm">
            <span className="text-[#741529] font-bold text-lg">
              {String(occupiedCount).padStart(2, '0')} / {MAX_SLOTS}
            </span>
            <span aria-hidden="true" className="text-[#C49A3E]">
              ·
            </span>
            <span className="text-[#4E433F] font-sans text-xs sm:text-sm font-medium">
              {remainingCount === 0
                ? 'Tablero completo · Listo para girar la ruleta en TikTok Live'
                : `${remainingCount} ${
                    remainingCount === 1 ? 'espacio libre' : 'espacios libres'
                  } (${progressPercent}% ocupado)`}
            </span>
          </div>
        </div>

        {/* Official Winner Banner */}
        {hasWinner && raffle && (
          <div className="max-w-2xl mx-auto bg-[#161214] text-[#FAF6F0] border border-[#C49A3E] rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#C49A3E]/20 border border-[#C49A3E]/50 flex items-center justify-center shrink-0">
                <Crown className="w-6 h-6 text-[#E2BE6D]" strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-[#E2BE6D]">
                  GANADOR OFICIAL
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold">
                  {raffle.winnerDisplayName}
                </h3>
                <p className="text-xs text-[#B8ACA5]">
                  Espacio ganador {formatSlotCode(raffle.winnerSlotNumber)} · {raffle.prizeName}
                </p>
              </div>
            </div>
            <span className="font-mono tabular-nums text-3xl font-bold text-[#E2BE6D]">
              {formatSlotCode(raffle.winnerSlotNumber)}
            </span>
          </div>
        )}

        {/* Centered Golden Bar & 15-Slot Vault */}
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-8 shadow-[0_14px_40px_-24px_rgba(26,20,22,0.14)] space-y-7">
          {/* 15 Individual Gilded Bar Segments that light up one-by-one as each slot fills */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#665B56]">
              <span className="font-semibold text-[#1A1416]">
                Barras doradas marcadas en tiempo real
              </span>
              <div className="flex items-center gap-4 font-mono tabular-nums">
                <span className="text-[#741529] font-bold">
                  {occupiedCount} {occupiedCount === 1 ? 'ocupado' : 'ocupados'} · {progressPercent}%
                </span>
                <span className="text-[#8A7D74]">
                  {remainingCount} {remainingCount === 1 ? 'libre' : 'libres'}
                </span>
              </div>
            </div>

            <div
              className="grid grid-cols-15 gap-1 sm:gap-1.5"
              role="progressbar"
              aria-valuenow={occupiedCount}
              aria-valuemin={0}
              aria-valuemax={MAX_SLOTS}
              aria-label="Espacios ocupados en la barra dorada"
            >
              {Array.from({ length: MAX_SLOTS }, (_, idx) => {
                const slotNum = idx + 1;
                const claimed = slotByNumber.get(slotNum);
                const isWinnerBar = hasWinner && raffle?.winnerSlotNumber === slotNum;
                const isHighlighted = highlightedSlotNumber === slotNum;

                return (
                  <div key={slotNum} className="flex flex-col items-center gap-1.5">
                    <div
                      title={
                        claimed
                          ? `${formatSlotCode(slotNum)} · Ocupado por ${claimed.displayName}`
                          : `${formatSlotCode(slotNum)} · Disponible`
                      }
                      className={`relative h-7 sm:h-8 w-full rounded-md overflow-hidden border transition-all duration-300 ${
                        isWinnerBar || isHighlighted
                          ? 'border-[#C49A3E] bg-[#161214] shadow-[0_0_12px_rgba(196,154,62,0.55)] scale-y-110'
                          : claimed
                            ? 'border-[#B68928] bg-[#F2E6D2] shadow-[0_4px_12px_-4px_rgba(182,137,40,0.65)]'
                            : 'border-[#E2D6C4] bg-[#F5EFE6]'
                      }`}
                    >
                      {claimed && (
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                          className={`w-full h-full origin-bottom ${
                            isWinnerBar || isHighlighted
                              ? 'bg-gradient-to-t from-[#9E7621] via-[#E8CA7A] to-[#FFF2C6]'
                              : 'golden-bar-fill'
                          }`}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[9px] sm:text-[10px] font-mono tabular-nums leading-none ${
                        isWinnerBar
                          ? 'text-[#161214] font-bold'
                          : claimed
                            ? 'text-[#8C671B] font-bold'
                            : 'text-[#A0948B]'
                      }`}
                    >
                      {String(slotNum).padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Clean Color Key (Unboxed Typography) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#665B56]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-3 h-3 rounded-sm bg-gradient-to-br from-[#741529] to-[#4E0E1C] border border-[#C49A3E]"
                  />
                  <span>Espacio ocupado (confirmado)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-3 h-3 rounded-sm bg-[#FAF6F0] border border-dashed border-[#CBBBA4]"
                  />
                  <span>Espacio disponible para ti</span>
                </span>
              </div>
              <span className="font-mono tabular-nums text-[#8C671B] font-semibold">
                {remainingCount > 0 ? `¡Quedan ${remainingCount}!` : '100% Completo'}
              </span>
            </div>
          </div>

          {/* 15 Centered Slots Grid — Vibrant Royal Wine & Champagne Gold when Occupied, Crisp Ivory when Available */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {Array.from({ length: MAX_SLOTS }, (_, index) => {
              const slotNum = index + 1;
              const claimed = slotByNumber.get(slotNum);
              const isWinnerSlot = hasWinner && raffle?.winnerSlotNumber === slotNum;
              const isHighlighted = highlightedSlotNumber === slotNum;

              if (claimed) {
                return (
                  <motion.div
                    key={slotNum}
                    initial={{ opacity: 0.85, scale: 0.97 }}
                    animate={{ opacity: 1, scale: isWinnerSlot || isHighlighted ? 1.03 : 1 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className={`rounded-xl p-4 min-h-[104px] text-center flex flex-col justify-between transition-all duration-200 ${
                      isWinnerSlot || isHighlighted
                        ? 'bg-[#161214] text-[#FAF6F0] border-2 border-[#E2BE6D] shadow-[0_14px_30px_-14px_rgba(196,154,62,0.75)]'
                        : 'bg-gradient-to-br from-[#6B1326] via-[#7A182D] to-[#4B0C1B] text-[#FAF6F0] border border-[#D4AA4F]/75 shadow-[0_12px_26px_-16px_rgba(116,21,41,0.65)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-xs font-bold text-[#F3D892]">
                        {formatSlotCode(slotNum)}
                      </span>
                      {isWinnerSlot ? (
                        <Crown className="w-4 h-4 text-[#F3D892]" strokeWidth={1.75} />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#F3D892]" strokeWidth={2} />
                      )}
                    </div>
                    <div className="pt-2">
                      <p
                        className="text-sm font-bold text-[#FAF6F0] truncate"
                        title={claimed.displayName}
                      >
                        {claimed.displayName}
                      </p>
                      <p className="text-[11px] mt-1 truncate text-[#F2D9DC]/85">
                        {isWinnerSlot
                          ? 'Ganador oficial'
                          : isDrawing && isHighlighted
                            ? 'Seleccionando...'
                            : `Ocupado · ${claimed.dedication}`}
                      </p>
                    </div>
                  </motion.div>
                );
              }

              const canClaim = raffle?.status !== 'drawn';

              return (
                <button
                  key={slotNum}
                  type="button"
                  disabled={!canClaim}
                  onClick={onSelectAvailableSlot}
                  className={`group rounded-xl p-4 min-h-[104px] text-center border border-dashed transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#741529] flex flex-col justify-between ${
                    canClaim
                      ? 'bg-[#FAF6F0] border-[#D4C3AA] hover:border-[#741529] hover:bg-white hover:-translate-y-0.5 cursor-pointer'
                      : 'bg-[#F4EFE8] border-[#E5DDD0] opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#8A7D74] group-hover:text-[#741529] transition-colors">
                      {formatSlotCode(slotNum)}
                    </span>
                    {canClaim && (
                      <Plus
                        className="w-3.5 h-3.5 text-[#8A7D74] group-hover:text-[#741529] transition-colors"
                        strokeWidth={1.75}
                      />
                    )}
                  </div>
                  <div className="pt-1">
                    <p className="text-sm font-semibold text-[#5C504A] group-hover:text-[#1A1416]">
                      Disponible
                    </p>
                    <p className="text-[11px] text-[#8A7D74] group-hover:text-[#741529] mt-0.5 font-medium transition-colors">
                      {canClaim ? 'Reservar · S/ 10' : 'Cerrado'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Multi-Slot Odds Leaderboard */}
          {participantSummary.length > 0 && (
            <div className="pt-6 border-t border-[#EFE7DC] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#665B56]">
                <span className="font-medium">Participantes confirmados y probabilidades</span>
                <span className="font-mono tabular-nums">
                  {participantSummary.length}{' '}
                  {participantSummary.length === 1 ? 'participante' : 'participantes'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2">
                {participantSummary.map((person) => {
                  const pct = ((person.count / MAX_SLOTS) * 100).toFixed(1);
                  return (
                    <div
                      key={person.displayName}
                      className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F2EAE0] text-sm"
                    >
                      <span className="text-[#1A1416] font-semibold truncate">
                        {person.displayName}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-[#741529] font-semibold whitespace-nowrap shrink-0">
                        {person.count} {person.count === 1 ? 'espacio' : 'espacios'} · {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
