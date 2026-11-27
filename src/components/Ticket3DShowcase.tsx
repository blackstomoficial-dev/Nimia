import { ArrowRight, Gift, Percent, Ticket } from 'lucide-react';
import {
  calculateTicketPack,
  MAX_SLOTS,
  TICKET_PRICE_SOLES,
} from '../types';

interface Ticket3DShowcaseProps {
  remainingSlots: number;
  isRaffleOpen: boolean;
  onSelectPack: (ticketCount: number) => void;
}

const TICKET_TIERS = [
  {
    count: 1,
    title: '1 Ticket',
    subtitle: 'Precio regular',
    badge: null,
    featured: false,
  },
  {
    count: 2,
    title: '2 Tickets',
    subtitle: 'Doble oportunidad',
    badge: null,
    featured: false,
  },
  {
    count: 3,
    title: '3 Tickets',
    subtitle: 'Ahorras S/ 5',
    badge: 'Más elegido',
    featured: true,
  },
  {
    count: 4,
    title: '4 Tickets',
    subtitle: 'Ahorras S/ 8',
    badge: null,
    featured: false,
  },
  {
    count: 5,
    title: '5 Tickets',
    subtitle: 'Ahorras S/ 10 · 5.º gratis',
    badge: 'Mejor valor',
    featured: true,
  },
];

function MiniTicketVisual({
  count,
  savingsSoles,
  freeTickets,
  totalAmountSoles,
}: {
  count: number;
  savingsSoles: number;
  freeTickets: number;
  totalAmountSoles: number;
}) {
  return (
    <div className="ticket-3d-stage w-full flex flex-col items-center justify-center gap-2 py-4 min-h-[124px]">
      {/* Metallic Gold 3D Ticket (with subtle fanned back card for 2+) */}
      <div className="relative flex items-center justify-center pt-1">
        {count >= 2 && (
          <div
            aria-hidden="true"
            className="absolute -top-0.5 -left-1.5 w-[114px] h-[56px] rounded-lg ticket-3d-gold opacity-75 -rotate-6"
          />
        )}
        <div className="relative z-10 w-[124px] h-[62px] rounded-lg ticket-3d-gold px-3 py-2 flex flex-col justify-between text-[#231807] overflow-hidden">
          <span
            aria-hidden="true"
            className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white"
          />
          <span
            aria-hidden="true"
            className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white"
          />
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold tracking-[0.14em] uppercase opacity-85">
              NIMIA
            </span>
            <Ticket className="w-3.5 h-3.5 opacity-85" strokeWidth={2} />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono tabular-nums text-xs font-bold">
              {count}x
            </span>
            <span className="font-mono tabular-nums text-[11px] font-bold">
              S/ {totalAmountSoles}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Deep Wine 3D Savings / Free Bonus Stub Stacked Cleanly Underneath */}
      {savingsSoles > 0 ? (
        <div className="relative w-[124px] h-[28px] rounded-md ticket-3d-wine px-2.5 flex items-center justify-between text-[#FAF6F0] overflow-hidden">
          <span
            aria-hidden="true"
            className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white"
          />
          <span
            aria-hidden="true"
            className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white"
          />
          <span className="inline-flex items-center gap-1 text-[9px] font-bold tracking-[0.1em] text-[#F4DE9E]">
            {freeTickets > 0 ? (
              <Gift className="w-3 h-3 text-[#F4DE9E] shrink-0" strokeWidth={2} />
            ) : (
              <Percent className="w-3 h-3 text-[#F4DE9E] shrink-0" strokeWidth={2} />
            )}
            <span>{freeTickets > 0 ? '+1 GRATIS' : `AHORRO`}</span>
          </span>
          <span className="font-mono tabular-nums text-[10px] font-bold text-[#FAF6F0]">
            {freeTickets > 0 ? `-S/${savingsSoles}` : `-S/${savingsSoles}`}
          </span>
        </div>
      ) : (
        <div className="h-[28px] flex items-center justify-center">
          <span className="text-[10px] font-mono tabular-nums font-medium text-[#8A7D74]">
            {count === 1 ? 'Entrada oficial' : '2 oportunidades'}
          </span>
        </div>
      )}
    </div>
  );
}

export function Ticket3DShowcase({
  remainingSlots,
  isRaffleOpen: _isRaffleOpen,
  onSelectPack,
}: Ticket3DShowcaseProps) {
  return (
    <section id="boletos" className="py-16 sm:py-22 border-t border-[#E6DDD1] bg-[#F4ECE1]/65">
      <div className="max-w-[1120px] mx-auto px-5 sm:px-6 text-center space-y-10">
        {/* Centered Header */}
        <div className="max-w-2xl mx-auto space-y-3">
          <p className="text-xs font-bold tracking-[0.2em] text-[#8C671B]">
            BOLETOS Y PAQUETES CON DESCUENTO
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold type-3d-ink leading-[1.12]">
            Participa desde 1 boleto (S/ {TICKET_PRICE_SOLES}) o ahorra llevando paquetes.
          </h2>
          <p className="text-sm sm:text-base text-[#4E433F] leading-relaxed">
            Con solo <strong className="text-[#1A1416]">S/ {TICKET_PRICE_SOLES}</strong> ya puedes
            sorprender a esa persona especial. Y si quieres asegurar más espacios en la ruleta,
            lleva <strong className="text-[#741529]">3 tickets por S/ 25</strong>,{' '}
            <strong className="text-[#741529]">4 por S/ 32</strong> o{' '}
            <strong className="text-[#741529]">5 por S/ 40</strong>.
          </p>
        </div>

        {/* Interactive 3D Ticket Cards Grid (1 to 5 Tickets) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {TICKET_TIERS.map((tier) => {
            const calc = calculateTicketPack(tier.count);
            const exceedsRemaining = remainingSlots > 0 && calc.totalSlots > remainingSlots;

            return (
              <button
                key={tier.count}
                type="button"
                onClick={() => onSelectPack(tier.count)}
                className={`group relative overflow-hidden text-center rounded-2xl p-5 bg-white border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#741529] flex flex-col justify-between cursor-pointer hover:-translate-y-1 hover:border-[#741529]/70 hover:shadow-[0_20px_42px_-20px_rgba(116,21,41,0.34)] active:scale-[0.99] ${
                  tier.featured
                    ? 'border-[#C49A3E]/85 shadow-[0_16px_36px_-22px_rgba(150,113,34,0.42)]'
                    : 'border-[#E2D6C5] shadow-[0_10px_28px_-22px_rgba(26,20,22,0.18)]'
                }`}
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-bold tracking-[0.16em] text-[#8C671B] min-h-[16px]">
                    {tier.badge ? tier.badge.toUpperCase() : '\u00A0'}
                  </p>
                  <h3 className="font-display text-2xl sm:text-[26px] font-bold type-3d-ink">
                    {tier.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#741529]">{tier.subtitle}</p>
                </div>

                <MiniTicketVisual
                  count={calc.totalSlots}
                  savingsSoles={calc.savingsSoles}
                  freeTickets={calc.freeTickets}
                  totalAmountSoles={calc.totalAmountSoles}
                />

                <div className="pt-4 border-t border-[#EFE7DC] space-y-1.5">
                  <div className="flex items-baseline justify-center gap-2 font-mono tabular-nums">
                    {calc.savingsSoles > 0 && (
                      <span className="text-sm text-[#8A7D74] line-through">
                        S/ {calc.regularAmountSoles}
                      </span>
                    )}
                    <p className="text-2xl font-bold type-3d-wine">
                      S/ {calc.totalAmountSoles}
                    </p>
                  </div>
                  <p className="text-xs text-[#4E433F] font-mono tabular-nums font-medium">
                    {calc.totalSlots}{' '}
                    {calc.totalSlots === 1 ? 'espacio' : 'espacios'} de {MAX_SLOTS} ·{' '}
                    {calc.winProbabilityPercent.toFixed(0)}% prob.
                  </p>
                  {exceedsRemaining && (
                    <p className="text-[10px] font-semibold text-[#8C671B]">
                      Quedan {remainingSlots}{' '}
                      {remainingSlots === 1 ? 'espacio' : 'espacios'} libres
                    </p>
                  )}
                  <span className="inline-flex items-center justify-center gap-1 text-xs font-bold text-[#741529] pt-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Elegir esta opción</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Big Centered Main Price Button */}
        <div className="pt-2 space-y-3">
          <button
            type="button"
            onClick={() => onSelectPack(1)}
            className="wine-cta min-h-[60px] px-10 sm:px-14 py-4 rounded-xl text-sm sm:text-base font-bold tracking-[0.08em] inline-flex items-center justify-center gap-3 transition-transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <span>QUIERO PARTICIPAR — DESDE S/ {TICKET_PRICE_SOLES}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
          <p className="text-xs sm:text-sm text-[#4E433F]">
            Elige libremente 1, 2, 3, 4, 5 o los espacios que desees y registra tu correo en
            segundos.
          </p>
        </div>
      </div>
    </section>
  );
}
