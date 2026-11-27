import { useMemo, useState } from 'react';
import { ArrowRight, Archive } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import { formatSlotCode, type BoxEdition, type PastRaffle } from '../types';

const BOX_HOMBRE_ABIERTA = '/assets/box-hombre-abierta.png';
const BOX_MUJER_ABIERTA = '/assets/box-mujer-abierta.png';

type EditionFilter = 'all' | BoxEdition;

const BOX_EDITION_LABELS: Record<BoxEdition, string> = {
  mujer: 'Edición Mujer',
  hombre: 'Edición Hombre',
  duo: 'Edición Dúo',
};

interface PastRafflesSectionProps {
  pastRaffles: PastRaffle[];
  isAdmin: boolean;
  onParticipate: () => void;
  onOpenAdminArchive: () => void;
}

export function PastRafflesSection({
  pastRaffles,
  isAdmin,
  onParticipate,
  onOpenAdminArchive,
}: PastRafflesSectionProps) {
  const [filter, setFilter] = useState<EditionFilter>('all');

  const availableCategories = useMemo(() => {
    const set = new Set<BoxEdition>();
    for (const item of pastRaffles) {
      set.add(item.boxEdition);
    }
    return set;
  }, [pastRaffles]);

  const filteredRaffles = useMemo(() => {
    if (filter === 'all') return pastRaffles;
    return pastRaffles.filter((item) => item.boxEdition === filter);
  }, [pastRaffles, filter]);

  const showFilters = pastRaffles.length > 1 && availableCategories.size > 1;

  return (
    <section
      id="sorteos-pasados"
      aria-label="Sorteos Pasados"
      className="py-20 sm:py-24 bg-[#F4EDE3] text-[#1A1416] border-t border-[#E3D7C5]"
    >
      <div className="max-w-[1120px] mx-auto px-5 sm:px-6 space-y-12">
        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold tracking-[0.22em] text-[#8C671B]">
              ARCHIVO HISTÓRICO · NIMIA GIFT BOX
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold type-3d-ink leading-[1.1] text-balance">
              Sorteos pasados y ganadores confirmados
            </h2>
            <p className="text-sm sm:text-base text-[#4E433F] leading-relaxed">
              Cada edición de 15 espacios concluye con un ganador oficial y la entrega de su caja
              NIMIA GIFT BOX. Aquí conservamos el registro transparente de ediciones anteriores.
            </p>
          </div>

          {pastRaffles.length > 0 && (
            <div className="flex flex-col sm:items-end gap-1 shrink-0">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#1A1416]">
                {String(pastRaffles.length).padStart(2, '0')}
              </p>
              <p className="text-xs text-[#665B56]">
                {pastRaffles.length === 1
                  ? 'Edición archivada · 1 premio entregado'
                  : `Ediciones archivadas · ${pastRaffles.length} premios entregados`}
              </p>
            </div>
          )}
        </div>

        {/* Interactive Edition Filter Controls (Only when multiple categories exist) */}
        {showFilters && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#EAE0D2] border border-[#DDD0BC] w-fit">
            {(
              [
                { key: 'all', label: 'Todas las ediciones' },
                { key: 'mujer', label: 'Edición Mujer' },
                { key: 'hombre', label: 'Edición Hombre' },
                { key: 'duo', label: 'Edición Dúo' },
              ] as const
            )
              .filter((tab) => tab.key === 'all' || availableCategories.has(tab.key))
              .map((tab) => {
                const isActive = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C671B] ${
                      isActive
                        ? 'bg-[#161214] text-[#FAF6F0] shadow-sm'
                        : 'text-[#5C504B] hover:text-[#1A1416]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
          </div>
        )}

        {/* Archive Grid or Honest Editorial Empty State */}
        {pastRaffles.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF6F0] border border-[#DFD2BE] px-6 py-12 sm:px-12 sm:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 flex items-center justify-center rounded-xl bg-[#161214] border border-[#C49A3E]/30 px-6 py-8">
                <div className="grid grid-cols-2 gap-3 w-full max-w-[300px] items-end">
                  <div className="aspect-[4/4.4] flex items-center justify-center">
                    <ImageWithFallback
                      src={BOX_HOMBRE_ABIERTA}
                      alt="Caja NIMIA GIFT BOX Edición Hombre"
                      fallbackTitle="Edición Hombre"
                      className="w-full h-full object-contain product-png-shadow"
                    />
                  </div>
                  <div className="aspect-[4/4.4] flex items-center justify-center">
                    <ImageWithFallback
                      src={BOX_MUJER_ABIERTA}
                      alt="Caja NIMIA GIFT BOX Edición Mujer"
                      fallbackTitle="Edición Mujer"
                      className="w-full h-full object-contain product-png-shadow"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <p className="text-xs font-mono tabular-nums tracking-[0.14em] text-[#8C671B]">
                  REGISTRO OFICIAL · EDICIÓN EN CURSO
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1416] text-balance">
                  El historial de ganadores se inaugurará al concluir esta edición
                </h3>
                <p className="text-sm text-[#4E433F] leading-relaxed max-w-xl">
                  Para garantizar total transparencia, aquí solo publicamos resultados verificados
                  de sorteos realizados por NIMIA GIFT BOX, indicando nombre del ganador, espacio
                  ganador (#01–#15) y la caja entregada.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onParticipate}
                    className="wine-cta px-6 py-3 rounded-xl text-xs font-bold tracking-[0.06em] inline-flex items-center gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  >
                    <span>Participar en esta edición</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={onOpenAdminArchive}
                      className="px-5 py-3 rounded-xl text-xs font-semibold border border-[#1A1416]/20 text-[#1A1416] hover:bg-[#1A1416] hover:text-[#FAF6F0] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Archive className="w-4 h-4 shrink-0" />
                      <span>Registrar sorteo pasado</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredRaffles.map((item) => (
              <article
                key={item.id}
                className="group bg-[#FAF6F0] border border-[#DFD2BE] rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(22,18,20,0.35)]"
              >
                {/* Studio Product Visual (Consistent 4:3 Ratio) */}
                <div className="relative aspect-[4/3] bg-[#161214] flex items-center justify-center p-6 overflow-hidden border-b border-[#C49A3E]/25">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(226,190,109,0.16),transparent_68%)]"
                  />
                  {item.boxEdition === 'duo' ? (
                    <div className="relative z-10 grid grid-cols-2 gap-2 w-full h-full items-center">
                      <ImageWithFallback
                        src={BOX_HOMBRE_ABIERTA}
                        alt={`Premio sorteado: ${item.prizeName} — Edición Hombre`}
                        fallbackTitle="Edición Hombre"
                        className="w-full h-full object-contain product-png-shadow"
                      />
                      <ImageWithFallback
                        src={BOX_MUJER_ABIERTA}
                        alt={`Premio sorteado: ${item.prizeName} — Edición Mujer`}
                        fallbackTitle="Edición Mujer"
                        className="w-full h-full object-contain product-png-shadow"
                      />
                    </div>
                  ) : (
                    <ImageWithFallback
                      src={item.boxEdition === 'hombre' ? BOX_HOMBRE_ABIERTA : BOX_MUJER_ABIERTA}
                      alt={`Premio sorteado: ${item.prizeName}`}
                      fallbackTitle={item.prizeName}
                      className="relative z-10 w-full h-full object-contain product-png-shadow"
                    />
                  )}
                </div>

                {/* Editorial Card Content (Strict Zero-Pill Metadata Discipline) */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    {/* Quiet Unboxed Metadata Line */}
                    <p className="text-xs font-mono tabular-nums text-[#7C6B61] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[#8C671B]">
                        Edición #{String(item.editionOrder).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.drawDateLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#1A1416]">
                        Espacio {formatSlotCode(item.winnerSlotNumber)}
                      </span>
                    </p>

                    {/* Winner Name */}
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold tracking-[0.14em] text-[#7C6B61]">
                        GANADOR OFICIAL
                      </p>
                      <h3 className="font-display text-2xl font-bold text-[#1A1416] leading-tight">
                        {item.winnerDisplayName}
                      </h3>
                    </div>

                    {/* Awarded Prize */}
                    <div className="pt-2 border-t border-[#E6DAC8] space-y-1">
                      <p className="text-sm font-semibold text-[#741529] leading-snug">
                        {item.prizeName}
                      </p>
                      <p className="text-xs text-[#665B56]">
                        {item.editionTitle} · {BOX_EDITION_LABELS[item.boxEdition]}
                      </p>
                    </div>
                  </div>

                  {item.highlightNote && (
                    <p className="text-xs text-[#4E433F] leading-relaxed pt-3 border-t border-[#ECE2D4]">
                      {item.highlightNote}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
