import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { MAX_SLOTS, type RaffleStatus } from '../types';

interface HeroCountdownProps {
  drawDate: string;
  status: RaffleStatus;
  remainingSlots: number;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function parseTargetDate(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

function computeRemaining(targetMs: number, nowMs: number): TimeRemaining | null {
  const diff = targetMs - nowMs;
  if (diff <= 0) return null;

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds };
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export function HeroCountdown({
  drawDate,
  status,
  remainingSlots,
}: HeroCountdownProps) {
  const targetMs = parseTargetDate(drawDate);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!targetMs) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [targetMs]);

  if (status === 'drawn') {
    return (
      <div className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#161214] text-[#FAF6F0] text-xs">
        <Clock className="w-3.5 h-3.5 text-[#E2BE6D] shrink-0" strokeWidth={1.75} />
        <span>Sorteo finalizado · Revisa el ganador oficial en la ruleta</span>
      </div>
    );
  }

  const remaining = targetMs ? computeRemaining(targetMs, nowMs) : null;

  if (remaining) {
    const formattedDate = new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(targetMs!));

    return (
      <div
        aria-label="Cuenta regresiva para el sorteo"
        className="mx-auto max-w-md bg-white border border-[#E5DACB] rounded-2xl px-5 py-4 space-y-3 shadow-[0_10px_30px_-20px_rgba(26,20,22,0.18)]"
      >
        <div className="flex items-center justify-center gap-2 text-[11px] tracking-[0.14em] text-[#7A6A5E] font-medium">
          <Clock className="w-3.5 h-3.5 text-[#B48A30]" strokeWidth={1.75} />
          <span>CIERRE PROGRAMADO</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-[#1A1416]">{formattedDate}</span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {[
            { value: remaining.days, label: 'Días' },
            { value: remaining.hours, label: 'Horas' },
            { value: remaining.minutes, label: 'Min' },
            { value: remaining.seconds, label: 'Seg' },
          ].map((unit) => (
            <div
              key={unit.label}
              className="flex flex-col items-center justify-center py-2 rounded-xl bg-[#FAF6F0] border border-[#EBE2D5]"
            >
              <span className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#1A1416] leading-none">
                {padTwo(unit.value)}
              </span>
              <span className="text-[10px] tracking-[0.12em] text-[#7A6A5E] mt-1">
                {unit.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const customDateText = drawDate.trim();

  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2.5 rounded-xl bg-white border border-[#E5DACB] text-xs text-[#665B56] shadow-[0_8px_24px_-18px_rgba(26,20,22,0.15)]">
      <span className="inline-flex items-center gap-1.5 text-[#1A1416] font-medium">
        <Clock className="w-3.5 h-3.5 text-[#B48A30]" strokeWidth={1.75} />
        {customDateText
          ? `Sorteo: ${customDateText}`
          : remainingSlots > 0
            ? `Cierra al completar los ${MAX_SLOTS} espacios`
            : 'Los 15 espacios están completos'}
      </span>
      <span aria-hidden="true" className="text-[#C49A3E]">·</span>
      <span className="font-mono tabular-nums text-[#741529] font-semibold">
        {remainingSlots > 0
          ? `Quedan ${remainingSlots} disponibles`
          : 'Listo para girar la ruleta'}
      </span>
    </div>
  );
}
