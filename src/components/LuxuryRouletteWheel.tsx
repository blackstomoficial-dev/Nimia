import { useEffect, useRef, useState } from 'react';
import {
  Crown,
  ExternalLink,
  MessageCircle,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatSlotCode,
  MAX_SLOTS,
  TIKTOK_LIVE_URL,
  type GoldenSlot,
  type RaffleDoc,
} from '../types';
import { rouletteAudio } from '../utils/rouletteSound';

interface LuxuryRouletteWheelProps {
  slots: GoldenSlot[];
  raffle: RaffleDoc | null;
  isAdmin: boolean;
  isDrawingOfficial: boolean;
  onOfficialSpinResult: (winningSlot: GoldenSlot) => Promise<void>;
}

const SLICE_COUNT = MAX_SLOTS;
const SLICE_DEG = 360 / SLICE_COUNT; // 24 degrees per slot
const SPIN_DURATION_MS = 5800;

const WEDGE_STYLES = [
  { fill: '#181316', text: '#F6EFE5', sub: '#E2BE6D' }, // Deep Velvet Obsidian
  { fill: '#F6EFE5', text: '#1A1416', sub: '#967122' }, // Warm Silk Ivory
  { fill: '#741529', text: '#FAF6F0', sub: '#F0D794' }, // Deep Burgundy Wine
  { fill: '#D5AE55', text: '#1A1416', sub: '#4E370A' }, // Champagne Gold
  { fill: '#2B2226', text: '#F6EFE5', sub: '#E8C6C8' }, // Smoked Espresso
];

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function createSlicePath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, radius, endDeg);
  const end = polarToCartesian(cx, cy, radius, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function truncateLabel(name: string, maxLen: number): string {
  const clean = name.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

/** Smooth quartic ease-out curve for realistic live-broadcast roulette deceleration */
function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
    </svg>
  );
}

export function LuxuryRouletteWheel({
  slots,
  raffle,
  isAdmin,
  isDrawingOfficial,
  onOfficialSpinResult,
}: LuxuryRouletteWheelProps) {
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pointerKick, setPointerKick] = useState<boolean>(false);
  const [previewResult, setPreviewResult] = useState<{
    slotNumber: number;
    label: string;
    isOfficial: boolean;
  } | null>(null);

  const rafRef = useRef<number | null>(null);
  const pointerTimerRef = useRef<number | null>(null);
  const rotationRef = useRef<number>(0);
  const soundEnabledRef = useRef<boolean>(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (pointerTimerRef.current !== null) window.clearTimeout(pointerTimerRef.current);
    };
  }, []);

  const slotByNumber = new Map<number, GoldenSlot>();
  for (const s of slots) {
    slotByNumber.set(s.slotNumber, s);
  }

  const hasOfficialWinner =
    raffle?.status === 'drawn' &&
    raffle.winnerSlotNumber >= 1 &&
    raffle.winnerDisplayName.trim().length > 0;

  function triggerPointerKick() {
    setPointerKick(true);
    if (pointerTimerRef.current !== null) {
      window.clearTimeout(pointerTimerRef.current);
    }
    pointerTimerRef.current = window.setTimeout(() => {
      setPointerKick(false);
    }, 65);
  }

  function spinToSlot(targetSlotNumber: number, isOfficial: boolean, onDone?: () => void) {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    const startRotation = rotationRef.current;
    const sliceCenterDeg = (targetSlotNumber - 1) * SLICE_DEG + SLICE_DEG / 2;
    const desiredMod = (360 - sliceCenterDeg) % 360;
    const currentMod = ((startRotation % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const extraSpins = 7 * 360;
    const totalDelta = extraSpins + deltaMod;
    const targetRotation = startRotation + totalDelta;

    setIsSpinning(true);
    setPreviewResult(null);

    if (soundEnabledRef.current) {
      rouletteAudio.playSpinStart();
    }

    const startTime = performance.now();
    let lastPegIndex = Math.floor(startRotation / SLICE_DEG);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / SPIN_DURATION_MS);
      const eased = easeOutQuart(progress);
      const currentAngle = startRotation + totalDelta * eased;

      rotationRef.current = currentAngle;
      setRotationDeg(currentAngle);

      const currentPegIndex = Math.floor(currentAngle / SLICE_DEG);
      if (currentPegIndex !== lastPegIndex) {
        lastPegIndex = currentPegIndex;
        triggerPointerKick();
        if (soundEnabledRef.current) {
          rouletteAudio.playPegTick(progress);
        }
      }

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        rotationRef.current = targetRotation;
        setRotationDeg(targetRotation);
        setIsSpinning(false);
        setPointerKick(false);

        if (soundEnabledRef.current) {
          rouletteAudio.playWinnerFanfare();
        }

        const claimed = slotByNumber.get(targetSlotNumber);
        setPreviewResult({
          slotNumber: targetSlotNumber,
          label: claimed
            ? claimed.displayName
            : `Espacio ${formatSlotCode(targetSlotNumber)} (Libre)`,
          isOfficial,
        });
        if (onDone) onDone();
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  }

  function handleAdminOfficialSpin() {
    if (!isAdmin || slots.length === 0 || isSpinning || isDrawingOfficial) return;
    const rand = new Uint32Array(1);
    window.crypto.getRandomValues(rand);
    const winner = slots[rand[0] % slots.length];
    spinToSlot(winner.slotNumber, true, () => {
      void onOfficialSpinResult(winner);
    });
  }

  function handlePreviewSpin() {
    if (isSpinning || isDrawingOfficial) return;
    const rand = new Uint32Array(1);
    window.crypto.getRandomValues(rand);
    const pool =
      slots.length > 0
        ? slots.map((s) => s.slotNumber)
        : Array.from({ length: MAX_SLOTS }, (_, i) => i + 1);
    const targetSlot = pool[rand[0] % pool.length];
    spinToSlot(targetSlot, false);
  }

  return (
    <section
      id="ruleta"
      className="py-16 sm:py-24 border-t border-[#E6DDD1] bg-[#161214] text-[#FAF6F0]"
    >
      <div className="max-w-[980px] mx-auto px-5 sm:px-6 text-center space-y-10">
        {/* Centered Header */}
        <div className="max-w-xl mx-auto space-y-3">
          <p className="text-xs font-bold tracking-[0.2em] text-[#F4DE9E]">
            RULETA OFICIAL · NIMIA GIFT BOX
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold type-3d-gold leading-[1.1]">
            Gira la ruleta de los 15 espacios.
          </h2>
          <p className="text-sm sm:text-base text-[#C8BEB7] leading-relaxed">
            Cada nombre aprobado en la barra dorada ocupa su lugar exacto en esta ruleta. Cuantos
            más espacios asegures, más secciones llevan tu nombre.
          </p>
        </div>

        {/* Official Saved Winner Banner */}
        {hasOfficialWinner && raffle && !isSpinning && (
          <div className="max-w-lg mx-auto bg-[#211A1D] border border-[#DFBA62]/70 rounded-2xl px-6 py-5 flex items-center justify-center gap-4">
            <Crown className="w-7 h-7 text-[#E2BE6D] shrink-0" strokeWidth={1.6} />
            <div className="text-left">
              <p className="text-[11px] tracking-[0.16em] text-[#E2BE6D] font-semibold">
                GANADOR OFICIAL CONFIRMADO
              </p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF6F0]">
                {raffle.winnerDisplayName}{' '}
                <span className="font-mono text-lg text-[#E2BE6D]">
                  ({formatSlotCode(raffle.winnerSlotNumber)})
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Bespoke Luxury SVG Roulette Wheel */}
        <div className="relative mx-auto w-full max-w-[440px] aspect-square flex items-center justify-center">
          {/* Sculpted Top Gold Pointer with Physical Peg Kick */}
          <div
            aria-hidden="true"
            className="absolute -top-3 left-1/2 z-20 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] origin-top transition-transform duration-75"
            style={{
              transform: `translateX(-50%) rotate(${pointerKick ? -14 : 0}deg)`,
            }}
          >
            <svg width="36" height="42" viewBox="0 0 36 42" fill="none">
              <path
                d="M18 40L3 10C1.8 7.5 3.6 4 6.5 4H29.5C32.4 4 34.2 7.5 33 10L18 40Z"
                fill="url(#pointerGold)"
                stroke="#FAF6F0"
                strokeWidth="1.5"
              />
              <circle cx="18" cy="12" r="3.5" fill="#741529" />
              <defs>
                <linearGradient
                  id="pointerGold"
                  x1="4"
                  y1="4"
                  x2="32"
                  y2="38"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#F5E1A8" />
                  <stop offset="0.55" stopColor="#C99E42" />
                  <stop offset="1" stopColor="#8F691A" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Rotating Wheel Container */}
          <div className="w-full h-full rounded-full p-2.5 bg-gradient-to-br from-[#F3DC9B] via-[#B88D33] to-[#6F4F12] shadow-[0_26px_60px_-18px_rgba(0,0,0,0.85)]">
            <svg
              viewBox="0 0 500 500"
              className="w-full h-full rounded-full will-change-transform"
              style={{
                transform: `rotate(${rotationDeg}deg)`,
              }}
              role="img"
              aria-label="Ruleta oficial de 15 espacios NIMIA GIFT BOX"
            >
              {/* Outer Velvet Ring */}
              <circle cx="250" cy="250" r="246" fill="#141012" stroke="#E8CE8E" strokeWidth="2" />

              {/* 15 Wedges */}
              {Array.from({ length: SLICE_COUNT }, (_, idx) => {
                const slotNum = idx + 1;
                const startDeg = idx * SLICE_DEG;
                const endDeg = startDeg + SLICE_DEG;
                const midDeg = startDeg + SLICE_DEG / 2;
                const style = WEDGE_STYLES[idx % WEDGE_STYLES.length];
                const claimed = slotByNumber.get(slotNum);
                const label = claimed ? truncateLabel(claimed.displayName, 11) : 'Disponible';
                const pathD = createSlicePath(250, 250, 232, startDeg, endDeg);
                const stud = polarToCartesian(250, 250, 239, startDeg);

                return (
                  <g key={slotNum}>
                    <path
                      d={pathD}
                      fill={style.fill}
                      stroke="#C49A3E"
                      strokeWidth="1.2"
                    />
                    <g transform={`rotate(${midDeg - 90} 250 250)`}>
                      <text
                        x="316"
                        y="250"
                        fill={style.sub}
                        fontSize="10.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                        textAnchor="start"
                        dominantBaseline="central"
                      >
                        {formatSlotCode(slotNum)}
                      </text>
                      <text
                        x="466"
                        y="250"
                        fill={style.text}
                        fontSize={claimed ? '12' : '10'}
                        fontWeight={claimed ? '700' : '500'}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        opacity={claimed ? 1 : 0.7}
                        textAnchor="end"
                        dominantBaseline="central"
                      >
                        {label}
                      </text>
                    </g>
                    <circle cx={stud.x} cy={stud.y} r="3" fill="#F3DC9B" />
                  </g>
                );
              })}

              {/* Inner Decorative Gold Ring */}
              <circle
                cx="250"
                cy="250"
                r="52"
                fill="#161214"
                stroke="#E2BE6D"
                strokeWidth="3"
              />
              <circle
                cx="250"
                cy="250"
                r="43"
                fill="none"
                stroke="#741529"
                strokeWidth="1.5"
              />
              <text
                x="250"
                y="246"
                textAnchor="middle"
                fill="#F4DE9E"
                fontFamily="Playfair Display, serif"
                fontSize="16"
                fontWeight="700"
                letterSpacing="2"
              >
                NIMIA
              </text>
              <text
                x="250"
                y="262"
                textAnchor="middle"
                fill="#C8BEB7"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="7.5"
                fontWeight="600"
                letterSpacing="1.6"
              >
                GIFT BOX
              </text>
            </svg>
          </div>
        </div>

        {/* Live Spin Feedback */}
        {previewResult && !isSpinning && (
          <div className="max-w-md mx-auto bg-[#211A1D] border border-[#E2BE6D]/45 rounded-xl px-5 py-3.5 text-sm">
            <p className="text-[11px] tracking-[0.14em] text-[#E2BE6D] font-semibold">
              {previewResult.isOfficial
                ? 'RESULTADO OFICIAL REGISTRADO'
                : 'RESULTADO DE SIMULACIÓN'}
            </p>
            <p className="font-display text-2xl font-semibold text-[#FAF6F0] mt-0.5">
              {formatSlotCode(previewResult.slotNumber)} · {previewResult.label}
            </p>
          </div>
        )}

        {/* Action Controls + Broadcast Audio Toggle */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {isAdmin ? (
            <button
              type="button"
              disabled={slots.length === 0 || isSpinning || isDrawingOfficial}
              onClick={handleAdminOfficialSpin}
              className="champagne-cta min-h-[54px] px-9 py-3.5 rounded-xl text-sm font-semibold tracking-[0.08em] inline-flex items-center justify-center gap-2.5 transition-transform active:scale-[0.98] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              <span>
                {isSpinning ? 'GIRANDO RULETA OFICIAL...' : 'GIRAR RULETA OFICIAL'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSpinning}
              onClick={handlePreviewSpin}
              className="champagne-cta min-h-[54px] px-9 py-3.5 rounded-xl text-sm font-semibold tracking-[0.08em] inline-flex items-center justify-center gap-2.5 transition-transform active:scale-[0.98] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              <span>{isSpinning ? 'GIRANDO RULETA...' : 'PROBAR GIRO DE RULETA'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-pressed={soundEnabled}
            className="min-h-[54px] px-4 py-3 rounded-xl text-xs font-semibold border border-[#C49A3E]/35 bg-[#1F181C] text-[#F4DE9E] hover:border-[#E2BE6D] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>Sonido gala activo</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 shrink-0 text-[#9C9089]" />
                <span className="text-[#C8BEB7]">Sonido silenciado</span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-[#9C9089]">
          {isAdmin
            ? slots.length === 0
              ? 'Aprueba al menos un espacio en la barra dorada para girar la ruleta oficial.'
              : 'Al girar como administrador, el ganador queda guardado oficialmente para todos.'
            : 'Puedes probar el giro con sonido como simulación visual. El sorteo oficial lo ejecuta únicamente el administrador.'}
        </p>

        {/* Official TikTok Live Broadcast & WhatsApp Delivery Card */}
        <div className="pt-4 max-w-[820px] mx-auto">
          <div className="rounded-2xl bg-gradient-to-br from-[#1F181D] via-[#1A1418] to-[#141013] border border-[#C49A3E]/40 p-6 sm:p-8 text-left shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-3 max-w-xl">
                <p className="text-[11px] font-bold tracking-[0.2em] text-[#E2BE6D] flex items-center gap-2">
                  <TikTokIcon className="w-4 h-4 text-[#FAF6F0] shrink-0" />
                  <span>TRANSMISIÓN EN VIVO · TIKTOK LIVE</span>
                </p>

                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF6F0] leading-tight text-balance">
                  El sorteo se realizará en vivo por nuestra cuenta de TikTok
                </h3>

                <p className="text-sm text-[#D1C7C0] leading-relaxed">
                  ¡Sigue nuestro perfil oficial para ver girar esta ruleta en directo con total
                  transparencia! Apenas salga el ganador en vivo, nos comunicaremos de inmediato por{' '}
                  <strong className="text-[#FAF6F0]">WhatsApp</strong> para coordinar y pedirte la
                  dirección exacta a donde deseas que enviemos tu{' '}
                  <strong className="text-[#F4DE9E]">NIMIA GIFT BOX</strong>.
                </p>

                <p className="text-xs text-[#A99D96] flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5">
                  <span>Sorteo en vivo por TikTok</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#E2BE6D]">
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Contacto directo al ganador vía WhatsApp</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Envío a la dirección que elijas</span>
                </p>
              </div>

              <div className="shrink-0 flex flex-col items-stretch sm:items-center gap-2">
                <a
                  href={TIKTOK_LIVE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[52px] px-6 py-3.5 rounded-xl bg-[#FAF6F0] hover:bg-[#F4DE9E] text-[#141012] font-bold text-xs sm:text-sm tracking-wide inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shadow-[0_12px_28px_-14px_rgba(244,222,158,0.65)]"
                >
                  <TikTokIcon className="w-4 h-4 shrink-0" />
                  <span>Seguir en TikTok Live</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <span className="text-[11px] text-[#B8ACA5] text-center">
                  ¡Activa la campanita para el en vivo!
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
