import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowRight,
  LogOut,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { FreeRegisterPopup } from './components/FreeRegisterPopup';
import { GiftDedicationSection } from './components/GiftDedicationSection';
import { GoldenVaultBar } from './components/GoldenVaultBar';
import { HeroCountdown } from './components/HeroCountdown';
import { ImageWithFallback } from './components/ImageWithFallback';
import { LuxuryRouletteWheel } from './components/LuxuryRouletteWheel';
import { PastRafflesSection } from './components/PastRafflesSection';
import { Ticket3DShowcase } from './components/Ticket3DShowcase';
import { TicketModal } from './components/TicketModal';
import { VipTestimonialsCarousel } from './components/VipTestimonialsCarousel';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_EMAIL,
  calculateTicketPack,
  MAX_SLOTS,
  PAST_EDITION_MAX,
  PAST_EDITION_MIN,
  RAFFLE_ID,
  resolveWhatsAppPhone,
  TICKET_PRICE_SOLES,
  WHATSAPP_NUMBER_DISPLAY,
  WHATSAPP_PHONE_E164,
  YAPE_NUMBER_DISPLAY,
  YAPE_NUMBER_RAW,
  type AdminTabKey,
  type BoxEdition,
  type DedicationOption,
  type GoldenSlot,
  type PastRaffle,
  type RaffleDoc,
  type RaffleRegistration,
  type VipTestimonial,
} from './types';

import nimiaLogoImg from './assets/nimia-logo.png';
import modeloNimiaImg from './assets/modelo-nimia-regalo.png';

const OFFICIAL_TICKET_TIERS = [1, 2, 3, 4, 5].map((qty) => calculateTicketPack(qty));

const BOX_HOMBRE_ABIERTA = '/assets/box-hombre-abierta.png';
const BOX_MUJER_ABIERTA = '/assets/box-mujer-abierta.png';
const BOX_HOMBRE_CERRADA = '/assets/box-hombre-cerrada.png?v=2';
const BOX_MUJER_CERRADA = '/assets/box-mujer-cerrada.png?v=2';
const MODELO_NIMIA_REGALO = modeloNimiaImg;
const REGISTER_POPUP_SESSION_KEY = 'nimia_free_register_popup_seen';
const EXIT_POPUP_SESSION_KEY = 'nimia_exit_register_popup_seen';

function formatRealDrawDate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'Por confirmar por NIMIA GIFT BOX (se anunciará antes del cierre).';
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date(parsed));
  }
  return trimmed;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [raffle, setRaffle] = useState<RaffleDoc | null>(null);
  const [raffleLoaded, setRaffleLoaded] = useState<boolean>(false);
  const [raffleExists, setRaffleExists] = useState<boolean>(false);
  const [slots, setSlots] = useState<GoldenSlot[]>([]);
  const [registrations, setRegistrations] = useState<RaffleRegistration[]>([]);
  const [testimonials, setTestimonials] = useState<VipTestimonial[]>([]);
  const [pastRaffles, setPastRaffles] = useState<PastRaffle[]>([]);

  const [boxViewMode, setBoxViewMode] = useState<'open' | 'closed'>('open');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalInitialTickets, setModalInitialTickets] = useState<number>(1);
  const [draftDedication, setDraftDedication] = useState<DedicationOption>(
    'Para alguien especial'
  );
  const [draftGiftMessage, setDraftGiftMessage] = useState<string>('');
  const [registerPopupOpen, setRegisterPopupOpen] = useState<boolean>(false);
  const [registerPopupReason, setRegisterPopupReason] = useState<'timer' | 'exit'>('timer');
  const [adminTab, setAdminTab] = useState<AdminTabKey>('current');

  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [highlightedSlotNumber, setHighlightedSlotNumber] = useState<number | null>(null);
  const [logoLoadFailed, setLogoLoadFailed] = useState<boolean>(false);
  const bootstrappedRef = useRef<boolean>(false);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  // 1. Auth state listener (existing system untouched)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // 2. Public Raffle Metadata listener
  useEffect(() => {
    const rafflePath = `raffles/${RAFFLE_ID}`;
    const unsubscribe = onSnapshot(
      doc(db, 'raffles', RAFFLE_ID),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setRaffle({
            id: snapshot.id,
            title: String(data.title ?? 'NIMIA GIFT BOX — Sorteo Exclusivo'),
            prizeName: String(
              data.prizeName ?? 'Cajas NIMIA GIFT BOX (Para Hombre y Para Mujer)'
            ),
            maxSlots: Number(data.maxSlots ?? MAX_SLOTS),
            ticketPriceSoles: Number(data.ticketPriceSoles ?? TICKET_PRICE_SOLES),
            status: (data.status as RaffleDoc['status']) ?? 'open',
            paymentInstructions: String(data.paymentInstructions ?? ''),
            winnerSlotNumber: Number(data.winnerSlotNumber ?? 0),
            winnerDisplayName: String(data.winnerDisplayName ?? ''),
            howItWorks: String(data.howItWorks ?? ''),
            drawDate: String(data.drawDate ?? ''),
            conditions: String(data.conditions ?? ''),
            winnerAnnouncement: String(data.winnerAnnouncement ?? ''),
            deliveryInfo: String(data.deliveryInfo ?? ''),
            yapeNumber: typeof data.yapeNumber === 'string' ? data.yapeNumber : '',
            whatsappNumber: typeof data.whatsappNumber === 'string' ? data.whatsappNumber : '',
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          });
          setRaffleExists(true);
        } else {
          setRaffle(null);
          setRaffleExists(false);
        }
        setRaffleLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, rafflePath);
      }
    );
    return () => unsubscribe();
  }, []);

  // 3. Auto-initialize default raffle document on first admin sign-in
  useEffect(() => {
    if (!authReady || !raffleLoaded || raffleExists || !isAdmin || bootstrappedRef.current) {
      return;
    }
    bootstrappedRef.current = true;
    const rafflePath = `raffles/${RAFFLE_ID}`;
    void setDoc(doc(db, 'raffles', RAFFLE_ID), {
      title: 'NIMIA GIFT BOX — Sorteo Exclusivo',
      prizeName: 'Cajas NIMIA GIFT BOX (Para Hombre y Para Mujer)',
      maxSlots: MAX_SLOTS,
      ticketPriceSoles: TICKET_PRICE_SOLES,
      status: 'open',
      paymentInstructions:
        `Yapea al +51 ${YAPE_NUMBER_DISPLAY} y envía tu captura por WhatsApp al +51 ${WHATSAPP_NUMBER_DISPLAY}.`,
      winnerSlotNumber: 0,
      winnerDisplayName: '',
      howItWorks:
        'Cada boleto aprobado asigna un espacio numerado del #01 al #15 en la barra dorada y en la ruleta oficial. Al completarse los espacios o llegar la fecha confirmada se gira la ruleta.',
      drawDate: '',
      conditions:
        'Cupo estrictamente limitado a 15 espacios. La participación queda confirmada únicamente tras la aprobación del administrador.',
      winnerAnnouncement:
        'El sorteo se transmite en vivo por TikTok. El ganador oficial queda publicado en esta página y se le contacta de inmediato por WhatsApp.',
      deliveryInfo:
        'Nos comunicamos con el ganador vía WhatsApp para pedirle la dirección exacta a donde desea que enviemos su NIMIA GIFT BOX.',
      yapeNumber: YAPE_NUMBER_RAW,
      whatsappNumber: WHATSAPP_PHONE_E164,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => {
      bootstrappedRef.current = false;
      handleFirestoreError(error, OperationType.CREATE, rafflePath);
    });
  }, [authReady, raffleLoaded, raffleExists, isAdmin]);

  // 4. Public Golden Bar Slots listener (Zero PII)
  useEffect(() => {
    const slotsPath = `raffles/${RAFFLE_ID}/slots`;
    const slotsQuery = query(
      collection(db, 'raffles', RAFFLE_ID, 'slots'),
      where('slotNumber', '>=', 1),
      where('slotNumber', '<=', MAX_SLOTS),
      orderBy('slotNumber', 'asc')
    );

    const unsubscribe = onSnapshot(
      slotsQuery,
      (snapshot) => {
        const list: GoldenSlot[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            slotNumber: Number(data.slotNumber),
            displayName: String(data.displayName ?? ''),
            dedication:
              data.dedication === 'Para mí' ? 'Para mí' : 'Para alguien especial',
            registrationId: String(data.registrationId ?? ''),
            approvedAt: data.approvedAt ?? null,
          };
        });
        setSlots(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, slotsPath);
      }
    );

    return () => unsubscribe();
  }, []);

  // 4b. Public VIP Testimonials listener (Zero PII)
  useEffect(() => {
    const testimonialsPath = `raffles/${RAFFLE_ID}/testimonials`;
    const testimonialsQuery = query(
      collection(db, 'raffles', RAFFLE_ID, 'testimonials'),
      where('rating', '>=', 1),
      where('rating', '<=', 5)
    );

    const unsubscribe = onSnapshot(
      testimonialsQuery,
      (snapshot) => {
        const list: VipTestimonial[] = snapshot.docs
          .map((d): VipTestimonial => {
            const data = d.data();
            return {
              id: d.id,
              authorName: String(data.authorName ?? ''),
              editionLabel: String(data.editionLabel ?? ''),
              quote: String(data.quote ?? ''),
              rating: Number(data.rating ?? 5),
              createdAt: data.createdAt ?? null,
            };
          })
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setTestimonials(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, testimonialsPath);
      }
    );

    return () => unsubscribe();
  }, []);

  // 4c. Public Past Raffles Historical Archive listener (Zero PII)
  useEffect(() => {
    const pastPath = `raffles/${RAFFLE_ID}/pastRaffles`;
    const pastQuery = query(
      collection(db, 'raffles', RAFFLE_ID, 'pastRaffles'),
      where('editionOrder', '>=', PAST_EDITION_MIN),
      where('editionOrder', '<=', PAST_EDITION_MAX),
      orderBy('editionOrder', 'desc')
    );

    const unsubscribe = onSnapshot(
      pastQuery,
      (snapshot) => {
        const list: PastRaffle[] = snapshot.docs.map((d): PastRaffle => {
          const data = d.data();
          const rawBox = data.boxEdition;
          const boxEdition: BoxEdition =
            rawBox === 'hombre' || rawBox === 'duo' ? rawBox : 'mujer';
          return {
            id: d.id,
            editionOrder: Number(data.editionOrder ?? 1),
            editionTitle: String(data.editionTitle ?? ''),
            winnerDisplayName: String(data.winnerDisplayName ?? ''),
            winnerSlotNumber: Number(data.winnerSlotNumber ?? 1),
            prizeName: String(data.prizeName ?? ''),
            boxEdition,
            drawDateLabel: String(data.drawDateLabel ?? ''),
            highlightNote: String(data.highlightNote ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setPastRaffles(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, pastPath);
      }
    );

    return () => unsubscribe();
  }, []);

  // 5. Private Registrations listener (Owner-scoped or Admin-scoped, PII protected)
  useEffect(() => {
    if (!authReady || !user) {
      setRegistrations([]);
      return;
    }

    const regsPath = `raffles/${RAFFLE_ID}/registrations`;
    const regsQuery = isAdmin
      ? query(collection(db, 'raffles', RAFFLE_ID, 'registrations'))
      : query(
          collection(db, 'raffles', RAFFLE_ID, 'registrations'),
          where('userId', '==', user.uid)
        );

    const unsubscribe = onSnapshot(
      regsQuery,
      (snapshot) => {
        const list: RaffleRegistration[] = snapshot.docs
          .map((d): RaffleRegistration => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId ?? ''),
              displayName: String(data.displayName ?? ''),
              email: String(data.email ?? ''),
              phoneOrRef: String(data.phoneOrRef ?? ''),
              dedication:
                data.dedication === 'Para mí' ? 'Para mí' : 'Para alguien especial',
              giftMessage: typeof data.giftMessage === 'string' ? data.giftMessage : '',
              paidTickets: Number(data.paidTickets ?? 1),
              freeTickets: Number(data.freeTickets ?? 0),
              totalSlots: Number(data.totalSlots ?? 1),
              totalAmountSoles: Number(data.totalAmountSoles ?? TICKET_PRICE_SOLES),
              status: (data.status as RaffleRegistration['status']) ?? 'pending',
              assignedSlots: Array.isArray(data.assignedSlots)
                ? data.assignedSlots.map((n: unknown) => Number(n))
                : undefined,
              emailStatus:
                data.emailStatus === 'sent' ||
                data.emailStatus === 'failed' ||
                data.emailStatus === 'pending'
                  ? data.emailStatus
                  : undefined,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? Date.now();
            const tb = b.createdAt?.toMillis?.() ?? Date.now();
            return tb - ta;
          });
        setRegistrations(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, regsPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, user, isAdmin]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('No pudimos completar el inicio de sesión. Intenta nuevamente.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  // 10-second dwell popup inviting guests to register free (max once per session)
  useEffect(() => {
    if (!authReady || user || modalOpen || registerPopupOpen) return;
    try {
      if (window.sessionStorage.getItem(REGISTER_POPUP_SESSION_KEY) === '1') {
        return;
      }
    } catch {
      // Ignore restricted storage contexts
    }

    const timer = window.setTimeout(() => {
      setRegisterPopupReason('timer');
      setRegisterPopupOpen(true);
      try {
        window.sessionStorage.setItem(REGISTER_POPUP_SESSION_KEY, '1');
      } catch {
        // Ignore restricted storage contexts
      }
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [authReady, user, modalOpen, registerPopupOpen]);

  // Exit-intent detection: invite unregistered guests to sign up before leaving (max once per session)
  useEffect(() => {
    if (!authReady || user || modalOpen || registerPopupOpen) return;

    function handleExitIntent(e: MouseEvent) {
      if (e.clientY > 12 || e.relatedTarget !== null) return;
      try {
        if (window.sessionStorage.getItem(EXIT_POPUP_SESSION_KEY) === '1') {
          return;
        }
        window.sessionStorage.setItem(EXIT_POPUP_SESSION_KEY, '1');
        window.sessionStorage.setItem(REGISTER_POPUP_SESSION_KEY, '1');
      } catch {
        // Ignore restricted storage contexts
      }
      setRegisterPopupReason('exit');
      setRegisterPopupOpen(true);
    }

    document.addEventListener('mouseout', handleExitIntent);
    return () => document.removeEventListener('mouseout', handleExitIntent);
  }, [authReady, user, modalOpen, registerPopupOpen]);

  const handleCloseRegisterPopup = useCallback(() => {
    setRegisterPopupOpen(false);
    try {
      window.sessionStorage.setItem(REGISTER_POPUP_SESSION_KEY, '1');
    } catch {
      // Ignore restricted storage contexts
    }
  }, []);

  const handleRegisterFromPopup = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setRegisterPopupOpen(false);
      setModalInitialTickets(1);
      setModalOpen(true);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('No pudimos completar el inicio de sesión. Intenta nuevamente.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const openTicketModal = useCallback((paidCount: number) => {
    setRegisterPopupOpen(false);
    setModalInitialTickets(paidCount);
    setModalOpen(true);
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleOpenAdminArchive = useCallback(() => {
    setAdminTab('archive');
    scrollToSection('panel-admin');
  }, [scrollToSection]);

  // Save official winner chosen by the LuxuryRouletteWheel when Admin spins
  const handleSaveOfficialWinner = useCallback(
    async (winningSlot: GoldenSlot) => {
      if (!isAdmin) return;
      const rafflePath = `raffles/${RAFFLE_ID}`;
      try {
        await updateDoc(doc(db, 'raffles', RAFFLE_ID), {
          status: 'drawn',
          winnerSlotNumber: winningSlot.slotNumber,
          winnerDisplayName: winningSlot.displayName,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, rafflePath);
      }
    },
    [isAdmin]
  );

  // Triggered from AdminDashboard "Realizar sorteo en vivo" button -> scrolls directly to Roulette Wheel
  const handleTriggerLiveDraw = useCallback(async () => {
    if (!isAdmin || slots.length === 0 || isDrawing) return;
    scrollToSection('ruleta');
    setIsDrawing(true);

    const randomBuffer = new Uint32Array(1);
    window.crypto.getRandomValues(randomBuffer);
    const winningSlot = slots[randomBuffer[0] % slots.length];

    const totalSteps = 12;
    for (let step = 0; step < totalSteps; step++) {
      setHighlightedSlotNumber(slots[step % slots.length].slotNumber);
      await new Promise((resolve) => setTimeout(resolve, 90 + step * 15));
    }

    setHighlightedSlotNumber(winningSlot.slotNumber);
    await handleSaveOfficialWinner(winningSlot);
    setIsDrawing(false);
    setTimeout(() => setHighlightedSlotNumber(null), 1600);
  }, [isAdmin, slots, isDrawing, scrollToSection, handleSaveOfficialWinner]);

  const remainingSlots = Math.max(0, MAX_SLOTS - slots.length);
  const isRaffleOpen = raffleExists && raffle?.status === 'open' && remainingSlots > 0;
  const myRegistrations = user
    ? registrations.filter((r) => r.userId === user.uid)
    : [];

  const transparencyItems = [
    {
      label: 'Cómo funciona el sorteo',
      value:
        raffle?.howItWorks?.trim() ||
        'Cada boleto aprobado asigna un espacio del #01 al #15 en la barra dorada y en la ruleta oficial.',
    },
    {
      label: 'Fecha del sorteo',
      value: formatRealDrawDate(raffle?.drawDate || ''),
    },
    {
      label: 'Condiciones de participación',
      value:
        raffle?.conditions?.trim() ||
        'Máximo 15 espacios. Tarifas oficiales: 1 ticket S/ 10, 2 por S/ 20, 3 por S/ 25 (ahorras S/ 5), 4 por S/ 32 (ahorras S/ 8) y 5 por S/ 40 (ahorras S/ 10). Participación válida al ser aprobada.',
    },
    {
      label: 'Anuncio del ganador',
      value:
        raffle?.winnerAnnouncement?.trim() ||
        'El sorteo se realiza en vivo por TikTok, queda publicado en esta página y se contacta al ganador inmediatamente por WhatsApp.',
    },
    {
      label: 'Entrega del premio',
      value:
        raffle?.deliveryInfo?.trim() ||
        'Nos comunicamos por WhatsApp con el ganador para pedirle la dirección donde desea recibir su caja NIMIA GIFT BOX.',
    },
  ];

  return (
    <div id="inicio" className="min-h-screen bg-[#FAF6F0] text-[#1A1416] flex flex-col">
      {/* Top Bar: Velvet Obsidian Crest Header Carrying Official Gold NIMIA Logo */}
      <header className="sticky top-0 z-40 bg-[#161214]/96 backdrop-blur-md border-b border-[#C49A3E]/25">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Official NIMIA GIFT BOX Logo + Gleaming Gold Brand Lockup */}
          <a
            href="#inicio"
            aria-label="NIMIA GIFT BOX Inicio"
            className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2BE6D] rounded"
          >
            {!logoLoadFailed && (
              <img
                src={nimiaLogoImg}
                alt=""
                aria-hidden="true"
                onError={() => setLogoLoadFailed(true)}
                className="h-10 sm:h-11 w-auto object-contain mix-blend-screen shrink-0"
              />
            )}
            <span className="flex flex-col leading-none text-left">
              <span className="font-display text-lg sm:text-xl font-bold tracking-[0.16em] text-[#F0D07A]">
                NIMIA
              </span>
              <span className="text-[9px] font-bold tracking-[0.28em] text-[#E6DDD1]/85 mt-0.5">
                GIFT BOX
              </span>
            </span>
          </a>

          {/* Zone 2: 4 Clean Single-Line Navigation Links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#C8BEB7]"
          >
            <a
              href="#regalos"
              className="hover:text-[#FAF6F0] transition-colors whitespace-nowrap shrink-0"
            >
              Los Regalos
            </a>
            <a
              href="#boletos"
              className="hover:text-[#FAF6F0] transition-colors whitespace-nowrap shrink-0"
            >
              Boletos
            </a>
            <a
              href="#barra-dorada"
              className="hover:text-[#FAF6F0] transition-colors whitespace-nowrap shrink-0"
            >
              15 Espacios
            </a>
            <a
              href="#sorteos-pasados"
              className="hover:text-[#FAF6F0] transition-colors whitespace-nowrap shrink-0"
            >
              Ganadores
            </a>
            {isAdmin ? (
              <a
                href="#panel-admin"
                className="text-[#E2BE6D] hover:text-[#F5E1A8] transition-colors whitespace-nowrap shrink-0"
              >
                Panel Admin
              </a>
            ) : (
              <a
                href="#ruleta"
                className="hover:text-[#FAF6F0] transition-colors whitespace-nowrap shrink-0"
              >
                Ruleta
              </a>
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openTicketModal(1)}
              className="wine-cta px-4 py-2.5 rounded-lg text-xs font-bold tracking-wide transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              BOLETOS · S/ 10
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* CENTERED HERO — Real Transparent PNG Gift Boxes Front & Center */}
        <section id="regalos" className="pt-12 pb-16 sm:pt-16 sm:pb-22">
          <div className="max-w-[1120px] mx-auto px-5 sm:px-6 text-center space-y-8">
            {/* Emotional Conversion Headline & Clarity */}
            <div className="max-w-3xl mx-auto space-y-4">
              <p className="text-xs font-bold tracking-[0.22em] text-[#8C671B]">
                SORTEO EXCLUSIVO NIMIA GIFT BOX · SOLO {MAX_SLOTS} ESPACIOS
              </p>

              <h1 className="font-display text-4xl sm:text-6xl font-bold type-3d-ink leading-[1.08] tracking-tight">
                ¿Tienes a esa persona especial que te gustaría sorprender?
              </h1>

              <p className="text-base sm:text-lg text-[#4E433F] leading-relaxed max-w-2xl mx-auto">
                Esta es tu oportunidad. Imagina su reacción al abrir su cajita{' '}
                <span className="text-[#1A1416] font-bold">NIMIA GIFT BOX</span> con perfumes
                originales, accesorios y luces cálidas. Con{' '}
                <span className="text-[#741529] font-bold">solo S/ {TICKET_PRICE_SOLES}</span>{' '}
                puedes sorprenderla, sorprenderlo o darte ese gusto inolvidable.
              </p>
            </div>

            {/* Minimalist Centered Countdown */}
            <div className="flex justify-center">
              <HeroCountdown
                drawDate={raffle?.drawDate || ''}
                status={raffle?.status || 'open'}
                remainingSlots={remainingSlots}
              />
            </div>

            {/* Clean Segmented Switch: Ver Abiertas (Contenido) vs Ver En Cajita (Cerradas) */}
            <div className="flex justify-center pt-1">
              <div className="inline-flex items-center p-1 rounded-xl bg-[#EFE6DA] border border-[#E0D3C2]">
                <button
                  type="button"
                  onClick={() => setBoxViewMode('open')}
                  className={`px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    boxViewMode === 'open'
                      ? 'bg-[#161214] text-[#FAF6F0] shadow-sm'
                      : 'text-[#665B56] hover:text-[#1A1416]'
                  }`}
                >
                  Ver contenido (Abiertas)
                </button>
                <button
                  type="button"
                  onClick={() => setBoxViewMode('closed')}
                  className={`px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    boxViewMode === 'closed'
                      ? 'bg-[#161214] text-[#FAF6F0] shadow-sm'
                      : 'text-[#665B56] hover:text-[#1A1416]'
                  }`}
                >
                  Ver en su cajita (Cerradas)
                </button>
              </div>
            </div>

            {/* Centered Side-by-Side Transparent PNG Gift Boxes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 pt-2 items-end max-w-[980px] mx-auto">
              {/* Gift 1: Men's Box PNG */}
              <div className="flex flex-col items-center space-y-5">
                <div className="w-full max-w-[390px] aspect-[4/4.6] flex items-center justify-center p-2 product-float">
                  <ImageWithFallback
                    src={boxViewMode === 'open' ? BOX_HOMBRE_ABIERTA : BOX_HOMBRE_CERRADA}
                    alt="Caja NIMIA GIFT BOX para hombre con perfume Sweet Black Exclusive, atomizador, billetera y llavero"
                    fallbackTitle="Caja Para Hombre"
                    className="w-full h-full object-contain product-png-shadow transition-transform duration-300 hover:-translate-y-1.5"
                  />
                </div>
                <div className="space-y-1.5 max-w-sm">
                  <p className="text-[11px] font-bold tracking-[0.18em] text-[#8C671B]">
                    PARA SORPRENDERLO · EDICIÓN HOMBRE
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold type-3d-ink">
                    Caja Sweet Black Exclusive
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4E433F] leading-relaxed">
                    Perfume Cyzone Eau de Parfum 50 ml · Atomizador negro NIMIA · Billetera y
                    llavero metálico · Cajita con tarjeta y luces cálidas listas para regalar.
                  </p>
                </div>
              </div>

              {/* Gift 2: Women's Box PNG */}
              <div className="flex flex-col items-center space-y-5">
                <div className="w-full max-w-[390px] aspect-[4/4.6] flex items-center justify-center p-2 product-float-delayed">
                  <ImageWithFallback
                    src={boxViewMode === 'open' ? BOX_MUJER_ABIERTA : BOX_MUJER_CERRADA}
                    alt="Caja NIMIA GIFT BOX para mujer con perfume Miss L'BEL, lip gloss, lipstick, pulsera de perlas y scrunchie"
                    fallbackTitle="Caja Para Mujer"
                    className="w-full h-full object-contain product-png-shadow transition-transform duration-300 hover:-translate-y-1.5"
                  />
                </div>
                <div className="space-y-1.5 max-w-sm">
                  <p className="text-[11px] font-bold tracking-[0.18em] text-[#741529]">
                    PARA SORPRENDERLA · EDICIÓN MUJER
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold type-3d-ink">
                    Caja Miss L&apos;BEL Parfum
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4E433F] leading-relaxed">
                    Perfume Miss L&apos;BEL 50 ml · Lip Gloss y Lipstick · Pulsera de perlas y
                    scrunchie de satén · Cajita con tarjeta y luces cálidas que enamoran al abrirla.
                  </p>
                </div>
              </div>
            </div>

            {/* Big Centered Hero Price & Action Button */}
            <div className="pt-6 space-y-3">
              <p className="text-sm sm:text-base font-semibold text-[#1A1416]">
                Con solo <span className="text-[#741529] font-bold">S/ {TICKET_PRICE_SOLES}</span>{' '}
                puedes hacer su día inolvidable — elige tu paquete o empieza con 1 boleto.
              </p>
              <button
                type="button"
                onClick={() => openTicketModal(1)}
                className="group wine-cta min-h-[60px] px-10 sm:px-14 py-4 rounded-xl text-sm sm:text-base font-bold tracking-[0.08em] inline-flex items-center justify-center gap-3 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <span>QUIERO SORPRENDER — DESDE S/ {TICKET_PRICE_SOLES}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 shrink-0" />
              </button>
              <p className="text-xs sm:text-sm text-[#4E433F] font-mono tabular-nums">
                {OFFICIAL_TICKET_TIERS.map((tier, idx) => (
                  <span key={tier.totalSlots}>
                    {idx > 0 && <span className="mx-1.5 text-[#C49A3E]">·</span>}
                    <strong className={tier.savingsSoles > 0 ? 'text-[#741529]' : 'text-[#1A1416]'}>
                      {tier.totalSlots} {tier.totalSlots === 1 ? 'ticket' : 'tickets'} S/{' '}
                      {tier.totalAmountSoles}
                    </strong>
                    {tier.savingsSoles > 0 && (
                      <span className="font-sans text-[#4E433F]">
                        {' '}
                        (ahorras S/ {tier.savingsSoles})
                      </span>
                    )}
                  </span>
                ))}
              </p>
            </div>

            {/* Emotional Gift Reveal Spotlight (Transparent PNG right below primary CTA) */}
            <div className="pt-8 max-w-[980px] mx-auto">
              <div className="relative rounded-2xl bg-gradient-to-br from-[#F4ECE1] via-[#FAF6F0] to-[#F1E6D6] border border-[#E2D4C0] overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-12 items-center">
                  {/* Left: Hyper-realistic Transparent PNG Portrait Opening NIMIA GIFT BOX */}
                  <div className="md:col-span-5 relative flex items-end justify-center pt-6 px-4 sm:px-6 bg-[radial-gradient(ellipse_at_bottom,rgba(196,154,62,0.16),transparent_70%)]">
                    <ImageWithFallback
                      src={MODELO_NIMIA_REGALO}
                      alt="Joven sonriendo feliz mientras abre su caja NIMIA GIFT BOX con perfume Miss L'BEL y accesorios"
                      fallbackTitle="NIMIA GIFT BOX · Sorpresa Especial"
                      className="w-full max-w-[330px] sm:max-w-[360px] h-auto object-contain object-bottom product-png-shadow"
                    />
                  </div>

                  {/* Right: Emotional Intention Message */}
                  <div className="md:col-span-7 text-left px-6 py-8 sm:px-10 sm:py-11 space-y-5">
                    <p className="text-xs font-bold tracking-[0.22em] text-[#8C671B]">
                      LO QUE ENAMORA ES LA INTENCIÓN
                    </p>

                    <blockquote className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold type-3d-ink leading-[1.18] text-balance">
                      &ldquo;Sorpréndela: los pequeños detalles no cuestan mucho. Hoy puedes
                      sorprenderla con solo S/ {TICKET_PRICE_SOLES}.&rdquo;
                    </blockquote>

                    <p className="text-sm sm:text-base text-[#4E433F] leading-relaxed">
                      Ella no va a recordar cuánto gastaste, sino el instante en que pensaste en
                      ella y viste su sonrisa al abrir su cajita{' '}
                      <strong className="text-[#1A1416]">NIMIA GIFT BOX</strong>. ¿Lo quieres para
                      regalar? Podemos enviarlo con una pequeña dedicatoria de tu parte — escribe lo
                      que te salga del corazón al reservar tus boletos.
                    </p>

                    <div className="pt-2 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => openTicketModal(1)}
                        className="px-6 py-3 rounded-xl text-xs font-bold tracking-[0.06em] bg-[#161214] text-[#FAF6F0] hover:bg-[#2A2125] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                      >
                        <span>Regalar esta emoción desde S/ {TICKET_PRICE_SOLES}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>

                      <span className="text-xs font-mono tabular-nums text-[#665B56]">
                        {remainingSlots} de {MAX_SLOTS} espacios disponibles
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* TARJETITA DE DEDICATORIA PERSONALIZADA — VISIBLE DIRECTO EN LA PÁGINA */}
        <GiftDedicationSection
          dedication={draftDedication}
          giftMessage={draftGiftMessage}
          onDedicationChange={setDraftDedication}
          onGiftMessageChange={setDraftGiftMessage}
          onReserveWithDedication={() => openTicketModal(1)}
        />

        {/* INTERACTIVE 3D TICKETS SHOWCASE */}
        <Ticket3DShowcase
          remainingSlots={remainingSlots}
          isRaffleOpen={isRaffleOpen}
          onSelectPack={(count) => openTicketModal(count)}
        />

        {/* SOLO 15 ESPACIOS EXCLUSIVOS — CENTERED GOLDEN BAR */}
        <GoldenVaultBar
          slots={slots}
          raffle={raffle}
          highlightedSlotNumber={highlightedSlotNumber}
          isDrawing={isDrawing}
          onSelectAvailableSlot={() => openTicketModal(1)}
        />

        {/* LA RULETA GIRATORIA OFICIAL AL FINAL */}
        <LuxuryRouletteWheel
          slots={slots}
          raffle={raffle}
          isAdmin={isAdmin}
          isDrawingOfficial={isDrawing}
          onOfficialSpinResult={handleSaveOfficialWinner}
        />

        {/* TESTIMONIOS VIP — CARRUSEL NOIR D'OR */}
        <VipTestimonialsCarousel testimonials={testimonials} />

        {/* SORTEOS PASADOS — ARCHIVO HISTÓRICO DE GANADORES Y PREMIOS */}
        <PastRafflesSection
          pastRaffles={pastRaffles}
          isAdmin={isAdmin}
          onParticipate={() => openTicketModal(1)}
          onOpenAdminArchive={handleOpenAdminArchive}
        />

        {/* CONFIANZA Y TRANSPARENCIA (Centered Discreet Real-Data Section) */}
        <section id="transparencia" className="py-16 sm:py-20 bg-[#FAF6F0] border-t border-[#E6DDD1]">
          <div className="max-w-[860px] mx-auto px-5 sm:px-6 space-y-8">
            <div className="text-center space-y-2">
              <p className="text-xs font-bold tracking-[0.2em] text-[#8C671B]">
                CONFIANZA Y TRANSPARENCIA
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold type-3d-ink">
                Condiciones reales del sorteo
              </h2>
            </div>

            <dl className="bg-white border border-[#E6DDD1] rounded-2xl divide-y divide-[#EFE7DC]">
              {transparencyItems.map((item) => (
                <div
                  key={item.label}
                  className="p-5 sm:px-7 sm:py-5 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-6 items-baseline"
                >
                  <dt className="sm:col-span-4 text-xs sm:text-sm font-semibold text-[#1A1416]">
                    {item.label}
                  </dt>
                  <dd className="sm:col-span-8 text-xs sm:text-sm text-[#665B56] leading-relaxed">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* PANEL DE ADMINISTRADOR (Preserved for blackstom.oficial@gmail.com) */}
        {isAdmin && user && (
          <AdminDashboard
            user={user}
            raffle={raffle}
            slots={slots}
            registrations={registrations}
            testimonials={testimonials}
            pastRaffles={pastRaffles}
            activeTab={adminTab}
            onTabChange={setAdminTab}
            onTriggerLiveDraw={handleTriggerLiveDraw}
            isDrawing={isDrawing}
          />
        )}
      </main>

      {/* Velvet Obsidian Footer with Official NIMIA Logo & Account Controls */}
      <footer className="bg-[#161214] text-[#FAF6F0] border-t border-[#C49A3E]/25 py-10">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            {!logoLoadFailed && (
              <img
                src={nimiaLogoImg}
                alt=""
                aria-hidden="true"
                onError={() => setLogoLoadFailed(true)}
                className="h-10 w-auto object-contain mix-blend-screen shrink-0"
              />
            )}
            <div className="space-y-0.5 text-left">
              <p className="font-display text-sm font-bold tracking-[0.14em] text-[#F0D07A]">
                NIMIA GIFT BOX
              </p>
              <p className="text-xs text-[#A89C95]">
                Solo {MAX_SLOTS} espacios exclusivos por edición
              </p>
              {authError && <p className="text-xs text-rose-400">{authError}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs">
            {(() => {
              const activeSupportWa = resolveWhatsAppPhone(raffle?.whatsappNumber);
              return (
                <a
                  href={`https://wa.me/${activeSupportWa.e164}?text=${encodeURIComponent(
                    'Hola NIMIA GIFT BOX, necesito ayuda con mi participación en el sorteo.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#E2BE6D] hover:text-[#FAF6F0] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Soporte WhatsApp · {activeSupportWa.display}</span>
                </a>
              );
            })()}

            {user ? (
              <>
                <span className="text-[#C8BEB7]">
                  {isAdmin ? 'Admin · ' : ''}
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="text-[#C8BEB7] hover:text-[#FAF6F0] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Cerrar sesión</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="text-[#C8BEB7] hover:text-[#E2BE6D] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Acceso participante / administrador</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* 10-Second Dwell & Exit-Intent Popup: Regístrate gratis para participar */}
      <FreeRegisterPopup
        isOpen={registerPopupOpen && !user && !modalOpen}
        reason={registerPopupReason}
        signingIn={signingIn}
        onClose={handleCloseRegisterPopup}
        onRegisterFree={handleRegisterFromPopup}
      />

      {/* Interactive Ticket Quantity & Email Registration Modal */}
      <TicketModal
        isOpen={modalOpen}
        initialPaidTickets={modalInitialTickets}
        onClose={() => setModalOpen(false)}
        user={user}
        authReady={authReady}
        raffle={raffle}
        raffleExists={raffleExists}
        slots={slots}
        myRegistrations={myRegistrations}
        dedication={draftDedication}
        giftMessage={draftGiftMessage}
        onDedicationChange={setDraftDedication}
        onGiftMessageChange={setDraftGiftMessage}
        onSignIn={handleSignIn}
        signingIn={signingIn}
      />
    </div>
  );
}
