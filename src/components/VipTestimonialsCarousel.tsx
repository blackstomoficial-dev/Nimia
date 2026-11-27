import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Quote, Star } from 'lucide-react';
import type { VipTestimonial } from '../types';

interface VipTestimonialsCarouselProps {
  testimonials: VipTestimonial[];
}

const DEFAULT_VIP_TESTIMONIALS: VipTestimonial[] = [
  {
    id: 'vip-1',
    authorName: 'Carlos Mendoza',
    editionLabel: "Caja Miss L'BEL · Regalo de aniversario",
    quote:
      'Quería sorprender a mi enamorada sin complicarme y la presentación de NIMIA superó todo. Cuando abrió la cajita y se encendieron las luces con el perfume, su reacción no tuvo precio.',
    rating: 5,
  },
  {
    id: 'vip-2',
    authorName: 'Valeria Paredes',
    editionLabel: 'Caja Sweet Black Exclusive · Edición Hombre',
    quote:
      'El perfume huele increíble y el detalle del atomizador negro con la billetera y el llavero lo hace ver como un regalo de boutique exclusiva. Llegó impecable y listo para entregar.',
    rating: 5,
  },
  {
    id: 'vip-3',
    authorName: 'Diego Salcedo',
    editionLabel: 'Participante de los 15 espacios · Lima',
    quote:
      'Con S/ 25 llevé 3 espacios y apenas aprobaron mi registro vi mi nombre al instante en la barra dorada y en la ruleta. Todo se siente transparente, ordenado y muy elegante.',
    rating: 5,
  },
  {
    id: 'vip-4',
    authorName: 'Camila Rojas',
    editionLabel: "Caja Miss L'BEL · Detalle especial",
    quote:
      'Cada elemento dentro de la caja está elegido con muchísimo gusto: la pulsera de perlas, el scrunchie de satén y el aroma del perfume. Se nota el cariño en cada detalle.',
    rating: 5,
  },
];

export function VipTestimonialsCarousel({ testimonials }: VipTestimonialsCarouselProps) {
  const items = testimonials.length > 0 ? testimonials : DEFAULT_VIP_TESTIMONIALS;
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const safeIndex = activeIndex % items.length;
  const current = items[safeIndex];

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, items.length]);

  useEffect(() => {
    if (isPaused || items.length <= 1) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, items.length]);

  function handlePrev() {
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  }

  function handleNext() {
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % items.length);
  }

  function handleSelect(index: number) {
    setDirection(index >= safeIndex ? 1 : -1);
    setActiveIndex(index);
  }

  const filledStars = Math.max(1, Math.min(5, Math.round(current.rating || 5)));

  return (
    <section
      id="testimonios"
      aria-label="Testimonios VIP"
      className="relative py-20 sm:py-24 bg-[#110E10] text-[#FAF6F0] border-t border-[#C49A3E]/25 overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      {/* Subtle Noir D'Or Ambient Gold Radial Highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(196,154,62,0.14),transparent_68%)]"
      />

      <div className="relative max-w-[960px] mx-auto px-5 sm:px-6 space-y-10">
        {/* Centered Noir D'Or Header */}
        <div className="text-center max-w-xl mx-auto space-y-3">
          <p className="text-xs font-bold tracking-[0.24em] text-[#E2BE6D]">
            TESTIMONIOS VIP · EXPERIENCIA NIMIA
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold type-3d-gold leading-[1.1]">
            Historias reales de quienes ya sorprendieron.
          </h2>
          <p className="text-sm sm:text-base text-[#BEB2AA] leading-relaxed">
            La emoción de abrir una caja NIMIA GIFT BOX contada por quienes ya vivieron el
            detalle.
          </p>
        </div>

        {/* Noir D'Or Sculpted Editorial Carousel Stage */}
        <div className="relative rounded-2xl bg-[#181316] border border-[#C49A3E]/35 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)] px-6 py-10 sm:px-14 sm:py-12">
          {/* Top Hairline Gold Ornament & Counter */}
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#C49A3E]/20">
            <div className="flex items-center gap-1" aria-label={`${filledStars} de 5 estrellas`}>
              {Array.from({ length: 5 }, (_, idx) => (
                <Star
                  key={idx}
                  className={`w-4 h-4 ${
                    idx < filledStars
                      ? 'text-[#E2BE6D] fill-[#E2BE6D]'
                      : 'text-[#C49A3E]/30'
                  }`}
                  strokeWidth={1.6}
                />
              ))}
            </div>
            <span className="font-mono tabular-nums text-xs tracking-[0.18em] text-[#C8BEB7]">
              {String(safeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </span>
          </div>

          {/* Animated Quote Content */}
          <div className="min-h-[210px] sm:min-h-[190px] flex flex-col justify-center py-8 text-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.figure
                key={current.id}
                initial={{ opacity: 0, x: direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -24 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                <Quote
                  aria-hidden="true"
                  className="w-7 h-7 text-[#C49A3E]/60 mx-auto"
                  strokeWidth={1.5}
                />
                <blockquote className="font-display italic text-xl sm:text-[26px] leading-[1.45] text-[#FAF6F0] max-w-2xl mx-auto">
                  &ldquo;{current.quote}&rdquo;
                </blockquote>
                <figcaption className="pt-2 space-y-1">
                  <p className="text-sm sm:text-base font-bold tracking-wide text-[#F4DE9E]">
                    {current.authorName}
                  </p>
                  <p className="text-xs text-[#B8ACA5] tracking-wide">
                    {current.editionLabel}
                  </p>
                </figcaption>
              </motion.figure>
            </AnimatePresence>
          </div>

          {/* Bottom Controls: Hairline Progress Indicators + Prev/Next Buttons */}
          {items.length > 1 && (
            <div className="pt-6 border-t border-[#C49A3E]/20 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2" role="tablist" aria-label="Elegir testimonio">
                {items.map((item, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Ver testimonio ${idx + 1} de ${items.length}: ${item.authorName}`}
                      onClick={() => handleSelect(idx)}
                      className="py-3 px-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2BE6D] rounded"
                    >
                      <span
                        className={`block h-[2px] rounded-full transition-all duration-300 ${
                          isActive
                            ? 'w-9 bg-[#E2BE6D]'
                            : 'w-4 bg-white/20 hover:bg-white/40'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Testimonio anterior"
                  className="w-11 h-11 rounded-xl border border-[#C49A3E]/35 bg-[#120F11] text-[#F4DE9E] hover:border-[#E2BE6D] hover:bg-[#221A1D] transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2BE6D]"
                >
                  <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Siguiente testimonio"
                  className="w-11 h-11 rounded-xl border border-[#C49A3E]/35 bg-[#120F11] text-[#F4DE9E] hover:border-[#E2BE6D] hover:bg-[#221A1D] transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2BE6D]"
                >
                  <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
