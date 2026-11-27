import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Archive,
  Check,
  Crown,
  Mail,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  ScanSearch,
  Settings,
  ShieldCheck,
  Smartphone,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { AdminPastRafflesTab } from './AdminPastRafflesTab';
import {
  AdminWhatsAppMatcher,
  type WhatsAppPrefillPayload,
} from './AdminWhatsAppMatcher';
import { AdminYapeValidator, type YapeValidationResult } from './AdminYapeValidator';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  calculateTicketPack,
  CONDITIONS_MAX,
  CONTACT_PHONE_MAX,
  CONTACT_PHONE_REGEX,
  DELIVERY_INFO_MAX,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  DRAW_DATE_MAX,
  EMAIL_MAX,
  EMAIL_REGEX,
  formatSlotCode,
  getMaxPaidTicketsForRemaining,
  getSlotDocId,
  GIFT_MESSAGE_MAX,
  HOW_IT_WORKS_MAX,
  MAX_SLOTS,
  PAYMENT_NOTES_MAX,
  PHONE_REF_MAX,
  RAFFLE_ID,
  resolveWhatsAppPhone,
  resolveYapePhone,
  TESTIMONIAL_AUTHOR_MAX,
  TESTIMONIAL_AUTHOR_MIN,
  TESTIMONIAL_EDITION_MAX,
  TESTIMONIAL_EDITION_MIN,
  TESTIMONIAL_QUOTE_MAX,
  TESTIMONIAL_QUOTE_MIN,
  WHATSAPP_NUMBER_DISPLAY,
  WINNER_ANNOUNCEMENT_MAX,
  YAPE_NUMBER_DISPLAY,
  type AdminTabKey,
  type DedicationOption,
  type GoldenSlot,
  type PastRaffle,
  type RaffleDoc,
  type RaffleRegistration,
  type VipTestimonial,
} from '../types';

interface AdminDashboardProps {
  user: User;
  raffle: RaffleDoc | null;
  slots: GoldenSlot[];
  registrations: RaffleRegistration[];
  testimonials: VipTestimonial[];
  pastRaffles: PastRaffle[];
  activeTab: AdminTabKey;
  onTabChange: (tab: AdminTabKey) => void;
  onTriggerLiveDraw: () => Promise<void>;
  isDrawing: boolean;
}

export function AdminDashboard({
  user,
  raffle,
  slots,
  registrations,
  testimonials,
  pastRaffles,
  activeTab,
  onTabChange,
  onTriggerLiveDraw,
  isDrawing,
}: AdminDashboardProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adminMessage, setAdminMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  // Editable dynamic Yape & WhatsApp contact channels
  const [yapeNumberInput, setYapeNumberInput] = useState<string>(
    raffle?.yapeNumber || `+51 ${YAPE_NUMBER_DISPLAY}`
  );
  const [whatsappNumberInput, setWhatsappNumberInput] = useState<string>(
    raffle?.whatsappNumber || `+51 ${WHATSAPP_NUMBER_DISPLAY}`
  );
  const [savingChannels, setSavingChannels] = useState<boolean>(false);

  // Editable campaign, countdown date & transparency info state
  const [paymentNote, setPaymentNote] = useState<string>(raffle?.paymentInstructions || '');
  const [drawDate, setDrawDate] = useState<string>(raffle?.drawDate || '');
  const [howItWorks, setHowItWorks] = useState<string>(raffle?.howItWorks || '');
  const [conditions, setConditions] = useState<string>(raffle?.conditions || '');
  const [winnerAnnouncement, setWinnerAnnouncement] = useState<string>(
    raffle?.winnerAnnouncement || ''
  );
  const [deliveryInfo, setDeliveryInfo] = useState<string>(raffle?.deliveryInfo || '');
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  useEffect(() => {
    if (!raffle) return;
    setYapeNumberInput(raffle.yapeNumber || `+51 ${YAPE_NUMBER_DISPLAY}`);
    setWhatsappNumberInput(raffle.whatsappNumber || `+51 ${WHATSAPP_NUMBER_DISPLAY}`);
    setPaymentNote(raffle.paymentInstructions || '');
    setDrawDate(raffle.drawDate || '');
    setHowItWorks(raffle.howItWorks || '');
    setConditions(raffle.conditions || '');
    setWinnerAnnouncement(raffle.winnerAnnouncement || '');
    setDeliveryInfo(raffle.deliveryInfo || '');
  }, [raffle]);

  // Direct manual sale state
  const manualEmailInputRef = useRef<HTMLInputElement | null>(null);
  const [manualName, setManualName] = useState<string>('');
  const [manualEmail, setManualEmail] = useState<string>('');
  const [manualRef, setManualRef] = useState<string>('');
  const [manualPaid, setManualPaid] = useState<number>(1);
  const [manualDedication, setManualDedication] =
    useState<DedicationOption>('Para alguien especial');

  // Yape automatic voucher validator & WhatsApp matcher state
  const [validatingRegId, setValidatingRegId] = useState<string | null>(null);
  const [verifiedRegResults, setVerifiedRegResults] = useState<
    Record<string, YapeValidationResult>
  >({});
  const [whatsappMatcherPrefill, setWhatsappMatcherPrefill] =
    useState<WhatsAppPrefillPayload | null>(null);
  const [manualGiftMessage, setManualGiftMessage] = useState<string>('');
  const [addingManual, setAddingManual] = useState<boolean>(false);

  // VIP Testimonials manager state
  const [testiAuthor, setTestiAuthor] = useState<string>('');
  const [testiEdition, setTestiEdition] = useState<string>("Caja Miss L'BEL · Lima");
  const [testiQuote, setTestiQuote] = useState<string>('');
  const [testiRating, setTestiRating] = useState<number>(5);
  const [savingTesti, setSavingTesti] = useState<boolean>(false);

  const pendingRegs = registrations.filter((r) => r.status === 'pending');
  const approvedRegs = registrations.filter((r) => r.status === 'approved');
  const rejectedRegs = registrations.filter((r) => r.status === 'rejected');

  const occupiedNumbers = new Set(slots.map((s) => s.slotNumber));
  const freeSlotNumbers: number[] = [];
  for (let i = 1; i <= MAX_SLOTS; i++) {
    if (!occupiedNumbers.has(i)) {
      freeSlotNumbers.push(i);
    }
  }

  const confirmedRevenue = approvedRegs.reduce((sum, r) => sum + r.totalAmountSoles, 0);
  const maxManualPaid = getMaxPaidTicketsForRemaining(freeSlotNumbers.length);
  const manualPack = calculateTicketPack(
    Math.max(1, Math.min(manualPaid, Math.max(1, maxManualPaid)))
  );

  async function handleApprove(reg: RaffleRegistration) {
    setAdminMessage(null);
    if (freeSlotNumbers.length < reg.totalSlots) {
      setAdminMessage({
        type: 'error',
        text: `No hay suficientes espacios libres. ${reg.displayName} solicitó ${reg.totalSlots}, pero solo quedan ${freeSlotNumbers.length}.`,
      });
      return;
    }

    setBusyId(reg.id);
    const assignedNumbers = freeSlotNumbers.slice(0, reg.totalSlots);
    const willBeFull = freeSlotNumbers.length - reg.totalSlots === 0;
    const regPath = `raffles/${RAFFLE_ID}/registrations/${reg.id}`;

    try {
      const batch = writeBatch(db);
      const regRef = doc(db, 'raffles', RAFFLE_ID, 'registrations', reg.id);
      batch.update(regRef, {
        status: 'approved',
        assignedSlots: assignedNumbers,
        emailStatus: 'pending',
        updatedAt: serverTimestamp(),
      });

      for (const slotNum of assignedNumbers) {
        const slotDocRef = doc(db, 'raffles', RAFFLE_ID, 'slots', getSlotDocId(slotNum));
        batch.set(slotDocRef, {
          slotNumber: slotNum,
          displayName: reg.displayName,
          dedication: reg.dedication,
          registrationId: reg.id,
          approvedAt: serverTimestamp(),
        });
      }

      if (willBeFull && raffle?.status === 'open') {
        const raffleRef = doc(db, 'raffles', RAFFLE_ID);
        batch.update(raffleRef, {
          status: 'full',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setAdminMessage({
        type: 'success',
        text: `Aprobado: ${reg.displayName} ahora ocupa ${assignedNumbers
          .map(formatSlotCode)
          .join(', ')} en la barra dorada.`,
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'Error al aprobar la solicitud. Revisa permisos o vuelve a intentarlo.',
      });
      handleFirestoreError(error, OperationType.WRITE, regPath);
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(reg: RaffleRegistration) {
    setAdminMessage(null);
    setBusyId(reg.id);
    const regPath = `raffles/${RAFFLE_ID}/registrations/${reg.id}`;
    try {
      await updateDoc(doc(db, 'raffles', RAFFLE_ID, 'registrations', reg.id), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
      setAdminMessage({
        type: 'success',
        text: `Solicitud de ${reg.displayName} marcada como rechazada.`,
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudo rechazar la solicitud.',
      });
      handleFirestoreError(error, OperationType.UPDATE, regPath);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeApproved(reg: RaffleRegistration) {
    setAdminMessage(null);
    setBusyId(reg.id);
    const regPath = `raffles/${RAFFLE_ID}/registrations/${reg.id}`;
    try {
      const batch = writeBatch(db);
      const linkedSlots = slots.filter((s) => s.registrationId === reg.id);
      for (const s of linkedSlots) {
        batch.delete(doc(db, 'raffles', RAFFLE_ID, 'slots', s.id));
      }
      batch.update(doc(db, 'raffles', RAFFLE_ID, 'registrations', reg.id), {
        status: 'rejected',
        assignedSlots: [],
        updatedAt: serverTimestamp(),
      });
      if (raffle?.status === 'full') {
        batch.update(doc(db, 'raffles', RAFFLE_ID), {
          status: 'open',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setAdminMessage({
        type: 'success',
        text: `Se liberaron ${linkedSlots.length} espacios de ${reg.displayName}.`,
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudieron liberar los espacios.',
      });
      handleFirestoreError(error, OperationType.WRITE, regPath);
    } finally {
      setBusyId(null);
    }
  }

  async function createAndApproveDirectRegistration(payload: {
    displayName: string;
    email: string;
    phoneOrRef: string;
    ticketCount: number;
    dedication: DedicationOption;
    giftMessage: string;
  }): Promise<boolean> {
    setAdminMessage(null);
    const cleanName = payload.displayName.trim().slice(0, DISPLAY_NAME_MAX);
    const cleanEmail = payload.email.trim().toLowerCase().slice(0, EMAIL_MAX);
    const cleanRef = payload.phoneOrRef.trim().slice(0, PHONE_REF_MAX);
    const pack = calculateTicketPack(payload.ticketCount);

    if (cleanName.length < DISPLAY_NAME_MIN) {
      setAdminMessage({
        type: 'error',
        text: 'Ingresa el nombre del participante (mínimo 2 caracteres).',
      });
      return false;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setAdminMessage({
        type: 'error',
        text: 'Ingresa un correo electrónico válido para el registro.',
      });
      return false;
    }
    if (freeSlotNumbers.length < pack.totalSlots) {
      setAdminMessage({
        type: 'error',
        text: `Solo quedan ${freeSlotNumbers.length} espacios disponibles en la barra dorada.`,
      });
      return false;
    }

    const assignedNumbers = freeSlotNumbers.slice(0, pack.totalSlots);
    const willBeFull = freeSlotNumbers.length - pack.totalSlots === 0;
    const regRef = doc(collection(db, 'raffles', RAFFLE_ID, 'registrations'));

    try {
      const batch = writeBatch(db);
      batch.set(regRef, {
        userId: user.uid,
        displayName: cleanName,
        email: cleanEmail,
        phoneOrRef: cleanRef || 'Venta directa',
        dedication: payload.dedication,
        giftMessage:
          payload.dedication === 'Para alguien especial'
            ? payload.giftMessage.trim().slice(0, GIFT_MESSAGE_MAX)
            : '',
        paidTickets: pack.paidTickets,
        freeTickets: pack.freeTickets,
        totalSlots: pack.totalSlots,
        totalAmountSoles: pack.totalAmountSoles,
        status: 'approved',
        assignedSlots: assignedNumbers,
        emailStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const slotNum of assignedNumbers) {
        const slotDocRef = doc(db, 'raffles', RAFFLE_ID, 'slots', getSlotDocId(slotNum));
        batch.set(slotDocRef, {
          slotNumber: slotNum,
          displayName: cleanName,
          dedication: payload.dedication,
          registrationId: regRef.id,
          approvedAt: serverTimestamp(),
        });
      }

      if (willBeFull && raffle?.status === 'open') {
        batch.update(doc(db, 'raffles', RAFFLE_ID), {
          status: 'full',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setAdminMessage({
        type: 'success',
        text: `Pago confirmado: ${cleanName} ahora ocupa ${assignedNumbers
          .map(formatSlotCode)
          .join(', ')} en la barra dorada.`,
      });
      return true;
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudo confirmar el pago directo.',
      });
      handleFirestoreError(error, OperationType.WRITE, `raffles/${RAFFLE_ID}/registrations`);
      return false;
    }
  }

  async function handleDirectManualEntry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAddingManual(true);
    try {
      const ok = await createAndApproveDirectRegistration({
        displayName: manualName,
        email: manualEmail,
        phoneOrRef: manualRef,
        ticketCount: manualPaid,
        dedication: manualDedication,
        giftMessage: manualGiftMessage,
      });
      if (ok) {
        setManualName('');
        setManualEmail('');
        setManualRef('');
        setManualGiftMessage('');
      }
    } finally {
      setAddingManual(false);
    }
  }

  async function handleSaveContactChannels(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAdminMessage(null);

    const cleanYape = yapeNumberInput.trim().slice(0, CONTACT_PHONE_MAX);
    const cleanWhatsApp = whatsappNumberInput.trim().slice(0, CONTACT_PHONE_MAX);

    if (!CONTACT_PHONE_REGEX.test(cleanYape) || !CONTACT_PHONE_REGEX.test(cleanWhatsApp)) {
      setAdminMessage({
        type: 'error',
        text: 'Usa únicamente números, espacios, +, - o paréntesis en los teléfonos.',
      });
      return;
    }

    const yapeDigits = cleanYape.replace(/\D/g, '');
    const waDigits = cleanWhatsApp.replace(/\D/g, '');
    if (yapeDigits.length < 9 || waDigits.length < 9) {
      setAdminMessage({
        type: 'error',
        text: 'Ingresa números válidos de al menos 9 dígitos para Yape y WhatsApp.',
      });
      return;
    }

    setSavingChannels(true);
    const path = `raffles/${RAFFLE_ID}`;
    try {
      await updateDoc(doc(db, 'raffles', RAFFLE_ID), {
        yapeNumber: cleanYape,
        whatsappNumber: cleanWhatsApp,
        updatedAt: serverTimestamp(),
      });
      const resolvedYape = resolveYapePhone(cleanYape);
      const resolvedWa = resolveWhatsAppPhone(cleanWhatsApp);
      setAdminMessage({
        type: 'success',
        text: `Canales actualizados en vivo: Yape ${resolvedYape.display} y WhatsApp ${resolvedWa.display}.`,
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudieron actualizar los números de Yape y WhatsApp.',
      });
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setSavingChannels(false);
    }
  }

  async function handleSaveCampaignInfo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingSettings(true);
    setAdminMessage(null);
    const path = `raffles/${RAFFLE_ID}`;
    try {
      await updateDoc(doc(db, 'raffles', RAFFLE_ID), {
        paymentInstructions: paymentNote.trim().slice(0, PAYMENT_NOTES_MAX),
        drawDate: drawDate.trim().slice(0, DRAW_DATE_MAX),
        howItWorks: howItWorks.trim().slice(0, HOW_IT_WORKS_MAX),
        conditions: conditions.trim().slice(0, CONDITIONS_MAX),
        winnerAnnouncement: winnerAnnouncement.trim().slice(0, WINNER_ANNOUNCEMENT_MAX),
        deliveryInfo: deliveryInfo.trim().slice(0, DELIVERY_INFO_MAX),
        updatedAt: serverTimestamp(),
      });
      setAdminMessage({
        type: 'success',
        text: 'Información oficial, fecha de cuenta regresiva y condiciones actualizadas.',
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudieron guardar los cambios.',
      });
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResetEdition() {
    setBusyId('reset');
    setAdminMessage(null);
    try {
      const batch = writeBatch(db);
      for (const s of slots) {
        batch.delete(doc(db, 'raffles', RAFFLE_ID, 'slots', s.id));
      }
      for (const r of registrations) {
        batch.delete(doc(db, 'raffles', RAFFLE_ID, 'registrations', r.id));
      }
      batch.update(doc(db, 'raffles', RAFFLE_ID), {
        status: 'open',
        winnerSlotNumber: 0,
        winnerDisplayName: '',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setConfirmReset(false);
      setAdminMessage({
        type: 'success',
        text: 'Nueva edición lista: los 15 espacios dorados están abiertos nuevamente.',
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudo reiniciar la edición.',
      });
      handleFirestoreError(error, OperationType.WRITE, `raffles/${RAFFLE_ID}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddTestimonial(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAdminMessage(null);
    const cleanAuthor = testiAuthor.trim().slice(0, TESTIMONIAL_AUTHOR_MAX);
    const cleanEdition = testiEdition.trim().slice(0, TESTIMONIAL_EDITION_MAX);
    const cleanQuote = testiQuote.trim().slice(0, TESTIMONIAL_QUOTE_MAX);
    const safeRating = Math.max(1, Math.min(5, Math.round(testiRating)));

    if (
      cleanAuthor.length < TESTIMONIAL_AUTHOR_MIN ||
      cleanEdition.length < TESTIMONIAL_EDITION_MIN ||
      cleanQuote.length < TESTIMONIAL_QUOTE_MIN
    ) {
      setAdminMessage({
        type: 'error',
        text: 'Completa el nombre, edición y un comentario de al menos 10 caracteres.',
      });
      return;
    }

    setSavingTesti(true);
    const path = `raffles/${RAFFLE_ID}/testimonials`;
    try {
      await addDoc(collection(db, path), {
        authorName: cleanAuthor,
        editionLabel: cleanEdition,
        quote: cleanQuote,
        rating: safeRating,
        createdAt: serverTimestamp(),
      });
      setTestiAuthor('');
      setTestiQuote('');
      setAdminMessage({
        type: 'success',
        text: `Testimonio VIP de ${cleanAuthor} publicado en el carrusel.`,
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudo publicar el testimonio VIP.',
      });
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSavingTesti(false);
    }
  }

  async function handleDeleteTestimonial(item: VipTestimonial) {
    setBusyId(item.id);
    setAdminMessage(null);
    const path = `raffles/${RAFFLE_ID}/testimonials/${item.id}`;
    try {
      await deleteDoc(doc(db, 'raffles', RAFFLE_ID, 'testimonials', item.id));
      setAdminMessage({
        type: 'success',
        text: `Testimonio de ${item.authorName} eliminado.`,
      });
    } catch (error) {
      setAdminMessage({
        type: 'error',
        text: 'No se pudo eliminar el testimonio.',
      });
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="panel-admin" className="py-16 border-t border-[#D5B263]/30 bg-[#0F0C10]">
      <div className="max-w-[1180px] mx-auto px-5 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium tracking-[0.18em] text-[#D5B263]">
              Panel de administrador · NIMIA GIFT BOX
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F7F1E8]">
              Gestión de tickets, barra dorada e información real
            </h2>
            <p className="text-sm text-[#B2A69E]">
              Sesión autorizada: <span className="text-[#F7F1E8]">{user.email}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={slots.length === 0 || isDrawing}
              onClick={() => void onTriggerLiveDraw()}
              className="champagne-cta px-5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>
                {isDrawing
                  ? 'Sorteando ganador...'
                  : raffle?.status === 'drawn'
                    ? 'Volver a sortear'
                    : 'Realizar sorteo en vivo'}
              </span>
            </button>

            {!confirmReset ? (
              <button
                type="button"
                disabled={busyId === 'reset'}
                onClick={() => setConfirmReset(true)}
                className="px-4 py-2.5 rounded-lg text-xs font-medium border border-white/15 text-[#B2A69E] hover:text-[#F7F1E8] hover:border-white/30 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Nueva edición</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-[#231216] border border-rose-500/40 rounded-lg px-3 py-1.5">
                <span className="text-xs text-rose-200 whitespace-nowrap">
                  ¿Limpiar los 15 espacios?
                </span>
                <button
                  type="button"
                  disabled={busyId === 'reset'}
                  onClick={() => void handleResetEdition()}
                  className="px-2.5 py-1 rounded bg-rose-700 text-white text-xs font-semibold hover:bg-rose-600 cursor-pointer whitespace-nowrap"
                >
                  Sí, reiniciar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 text-xs text-[#B2A69E] hover:text-[#F7F1E8] cursor-pointer whitespace-nowrap"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Admin KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#141115] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-[#B2A69E]">Espacios ocupados</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#E8CE8E] mt-1">
              {slots.length} / {MAX_SLOTS}
            </p>
          </div>
          <div className="bg-[#141115] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-[#B2A69E]">Solicitudes pendientes</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#F7F1E8] mt-1">
              {pendingRegs.length}
            </p>
          </div>
          <div className="bg-[#141115] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-[#B2A69E]">Recaudación confirmada</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#F7F1E8] mt-1">
              S/ {confirmedRevenue}
            </p>
          </div>
          <div className="bg-[#141115] border border-white/10 rounded-xl p-5">
            <p className="text-xs text-[#B2A69E]">Estado de la edición</p>
            <p className="text-xl font-semibold text-[#F7F1E8] mt-1">
              {raffle?.status === 'drawn'
                ? 'Sorteada'
                : raffle?.status === 'full'
                  ? 'Completa (15/15)'
                  : 'Abierta'}
            </p>
          </div>
        </div>

        {adminMessage && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-xs border ${
              adminMessage.type === 'success'
                ? 'bg-[#161E15] border-emerald-500/35 text-emerald-200'
                : 'bg-[#241317] border-rose-500/35 text-rose-200'
            }`}
          >
            {adminMessage.text}
          </div>
        )}

        {/* Admin Workspace Tabs */}
        <div
          role="tablist"
          aria-label="Secciones del panel administrador"
          className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#141115] border border-white/10 w-fit max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'current'}
            onClick={() => onTabChange('current')}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'current'
                ? 'bg-[#E2BE6D] text-[#141115] shadow-sm'
                : 'text-[#C8BEB7] hover:text-[#F7F1E8] hover:bg-white/5'
            }`}
          >
            <Ticket className="w-3.5 h-3.5 shrink-0" />
            <span>Edición actual ({pendingRegs.length} pendientes)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'archive'}
            onClick={() => onTabChange('archive')}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'archive'
                ? 'bg-[#E2BE6D] text-[#141115] shadow-sm'
                : 'text-[#C8BEB7] hover:text-[#F7F1E8] hover:bg-white/5'
            }`}
          >
            <Archive className="w-3.5 h-3.5 shrink-0" />
            <span className="font-sans">
              Archivo histórico{' '}
              <span className="font-mono tabular-nums">({pastRaffles.length})</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'settings'}
            onClick={() => onTabChange('settings')}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'settings'
                ? 'bg-[#E2BE6D] text-[#141115] shadow-sm'
                : 'text-[#C8BEB7] hover:text-[#F7F1E8] hover:bg-white/5'
            }`}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span>Configuración y Testimonios</span>
          </button>
        </div>

        {/* TAB 1: EDICIÓN ACTUAL */}
        {activeTab === 'current' && (
          <div className="space-y-8">
        {/* Automatic WhatsApp Payment Linker (Email + Amount -> 1-Click Confirm) */}
        <AdminWhatsAppMatcher
          registrations={registrations}
          freeSlotNumbers={freeSlotNumbers}
          busyId={busyId}
          prefill={whatsappMatcherPrefill}
          onApprovePending={handleApprove}
          onQuickCreateAndApprove={createAndApproveDirectRegistration}
        />

        {/* Pending Queue */}
        <div className="bg-[#141115] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
              Solicitudes pendientes ({pendingRegs.length})
            </h3>
            <span className="text-xs text-[#B2A69E] font-mono tabular-nums">
              {freeSlotNumbers.length} espacios disponibles
            </span>
          </div>

          {pendingRegs.length === 0 ? (
            <p className="text-sm text-[#B2A69E] py-3">
              No hay solicitudes pendientes. Cuando alguien se registre con su correo aparecerá
              aquí para que presiones Aceptar.
            </p>
          ) : (
            <div className="divide-y divide-white/10">
              {pendingRegs.map((reg) => {
                const validation = verifiedRegResults[reg.id];
                return (
                  <div
                    key={reg.id}
                    className="py-4 first:pt-1 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                        <span className="font-semibold text-[#F7F1E8]">{reg.displayName}</span>
                        <span className="text-[#B2A69E]">·</span>
                        <span className="text-[#B2A69E] break-all">{reg.email}</span>
                        {validation && (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              validation.passedAllChecks
                                ? 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300'
                                : 'bg-amber-950/80 border border-amber-500/40 text-amber-300'
                            }`}
                          >
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            <span>
                              {validation.passedAllChecks
                                ? `Yape verificado (S/ ${validation.amountSoles ?? reg.totalAmountSoles})`
                                : 'Revisar captura'}
                            </span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#B2A69E] font-mono tabular-nums">
                        {reg.paidTickets} pagados
                        {reg.freeTickets > 0 ? ` + ${reg.freeTickets} gratis` : ''} ={' '}
                        <span className="text-[#E8CE8E] font-semibold">
                          {reg.totalSlots} {reg.totalSlots === 1 ? 'espacio' : 'espacios'}
                        </span>{' '}
                        · S/ {reg.totalAmountSoles} · {reg.dedication}
                        {reg.phoneOrRef ? ` · Ref: ${reg.phoneOrRef}` : ''}
                      </p>
                      {reg.giftMessage && (
                        <p className="text-xs italic text-[#F4DE9E] pt-0.5">
                          Dedicatoria de regalo: &ldquo;{reg.giftMessage}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setValidatingRegId(reg.id);
                          document
                            .getElementById('validador-yape')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                          validatingRegId === reg.id
                            ? 'bg-[#00D1B2]/20 border-[#00D1B2] text-[#00D1B2]'
                            : 'border-[#00D1B2]/45 text-[#00D1B2] hover:bg-[#00D1B2]/15'
                        }`}
                      >
                        <ScanSearch className="w-3.5 h-3.5 shrink-0" />
                        <span>Validación Automática</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === reg.id || freeSlotNumbers.length < reg.totalSlots}
                        onClick={() => void handleApprove(reg)}
                        className="champagne-cta px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Aceptar</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === reg.id}
                        onClick={() => void handleReject(reg)}
                        className="px-3.5 py-2 rounded-lg text-xs font-medium border border-white/15 text-[#B2A69E] hover:text-rose-300 hover:border-rose-500/40 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5 shrink-0" />
                        <span>Rechazar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Automatic Yape Receipt Image Validator (Keywords + Selene Cort + Amount) */}
        <AdminYapeValidator
          user={user}
          targetPendingReg={pendingRegs.find((r) => r.id === validatingRegId) || null}
          pendingRegs={pendingRegs}
          freeSlotsCount={freeSlotNumbers.length}
          busyId={busyId}
          onClearTarget={() => setValidatingRegId(null)}
          onApprovePending={async (reg) => {
            await handleApprove(reg);
            setValidatingRegId((prev) => (prev === reg.id ? null : prev));
          }}
          onMarkPendingVerified={(regId, res) => {
            setVerifiedRegResults((prev) => ({ ...prev, [regId]: res }));
          }}
          onPrefillManualSale={({ displayName, phoneOrRef, ticketCount, amountSoles }) => {
            if (displayName) setManualName(displayName);
            if (phoneOrRef) setManualRef(phoneOrRef);
            const clampedTickets = Math.max(
              1,
              Math.min(10, Math.min(ticketCount, Math.max(1, freeSlotNumbers.length)))
            );
            setManualPaid(clampedTickets);
            setWhatsappMatcherPrefill({
              amountSoles: amountSoles ?? calculateTicketPack(clampedTickets).totalAmountSoles,
              displayName,
              phoneOrRef,
              nonce: Date.now(),
            });
            setAdminMessage({
              type: 'success',
              text: 'Monto y datos del comprobante cargados en el Vinculador de WhatsApp. Ingresa el correo del cliente para confirmar con 1 clic.',
            });
          }}
        />

        {/* Manual Entry + Approved List */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleDirectManualEntry(e)}
            className="lg:col-span-5 bg-[#141115] border border-white/10 rounded-2xl p-6 space-y-4"
          >
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
                Registrar venta directa
              </h3>
              <p className="text-xs text-[#B2A69E]">
                Agrega directamente a la barra dorada a quienes pagaron por WhatsApp o efectivo.
              </p>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                minLength={DISPLAY_NAME_MIN}
                maxLength={DISPLAY_NAME_MAX}
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Nombre para la barra dorada"
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
              <input
                ref={manualEmailInputRef}
                type="email"
                required
                maxLength={EMAIL_MAX}
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                placeholder="Correo electrónico del comprador"
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
              <input
                type="text"
                maxLength={PHONE_REF_MAX}
                value={manualRef}
                onChange={(e) => setManualRef(e.target.value)}
                placeholder="Referencia Yape / Plin (opcional)"
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  aria-label="Cantidad de boletos"
                  value={manualPaid}
                  onChange={(e) => setManualPaid(Number(e.target.value))}
                  className="rounded-xl bg-[#0B0A0C] border border-white/15 px-3 py-2.5 text-sm text-[#F7F1E8] focus:outline-none focus:border-[#D5B263]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
                    const p = calculateTicketPack(n);
                    return (
                      <option key={n} value={n} disabled={p.totalSlots > freeSlotNumbers.length}>
                        {n} {n === 1 ? 'boleto' : 'boletos'} · S/ {p.totalAmountSoles}
                        {p.savingsSoles > 0 ? ` (-S/${p.savingsSoles})` : ''}
                      </option>
                    );
                  })}
                </select>
                <select
                  aria-label="Dedicatoria"
                  value={manualDedication}
                  onChange={(e) => setManualDedication(e.target.value as DedicationOption)}
                  className="rounded-xl bg-[#0B0A0C] border border-white/15 px-3 py-2.5 text-sm text-[#F7F1E8] focus:outline-none focus:border-[#D5B263]"
                >
                  <option value="Para alguien especial">Para alguien especial</option>
                  <option value="Para mí">Para mí</option>
                </select>
              </div>
              {manualDedication === 'Para alguien especial' && (
                <textarea
                  rows={2}
                  maxLength={GIFT_MESSAGE_MAX}
                  value={manualGiftMessage}
                  onChange={(e) => setManualGiftMessage(e.target.value)}
                  placeholder="Dedicatoria personal para la tarjeta (opcional)"
                  className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={addingManual || freeSlotNumbers.length === 0}
              className="w-full champagne-cta px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>
                {addingManual
                  ? 'Agregando...'
                  : `Aceptar y asignar ${manualPack.totalSlots} ${
                      manualPack.totalSlots === 1 ? 'espacio' : 'espacios'
                    }`}
              </span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-[#141115] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
                  Aprobados en barra dorada ({approvedRegs.length})
                </h3>
                <p className="text-xs text-[#B2A69E]">
                  Al aprobar un boleto se dispara el aviso automático de Firebase Cloud Functions
                  (o puedes enviar respaldo manual).
                </p>
              </div>
              {rejectedRegs.length > 0 && (
                <span className="text-xs text-[#B2A69E] shrink-0">
                  {rejectedRegs.length} rechazados
                </span>
              )}
            </div>

            {approvedRegs.length === 0 ? (
              <p className="text-sm text-[#B2A69E]">
                Todavía no hay registros aprobados en esta edición.
              </p>
            ) : (
              <div className="divide-y divide-white/10 max-h-80 overflow-y-auto pr-1">
                {approvedRegs.map((reg) => {
                  const assigned = slots
                    .filter((s) => s.registrationId === reg.id)
                    .sort((a, b) => a.slotNumber - b.slotNumber);
                  const slotNumbers =
                    assigned.length > 0
                      ? assigned.map((s) => s.slotNumber)
                      : reg.assignedSlots || [];
                  const slotCodesText =
                    slotNumbers.length > 0
                      ? slotNumbers.map(formatSlotCode).join(', ')
                      : `${reg.totalSlots} ${reg.totalSlots === 1 ? 'espacio' : 'espacios'}`;
                  const mailSubject = encodeURIComponent(
                    `¡Boleto aprobado! ${slotCodesText} — NIMIA GIFT BOX`
                  );
                  const mailBody = encodeURIComponent(
                    `Hola ${reg.displayName},\n\nTu participación en el Gran Sorteo de NIMIA GIFT BOX ha sido aprobada.\n\nEspacios asignados en la barra dorada: ${slotCodesText}\nMonto confirmado: S/ ${reg.totalAmountSoles}\n\n¡Mucha suerte en la ruleta oficial!\nNIMIA GIFT BOX`
                  );
                  const mailtoHref = `mailto:${encodeURIComponent(reg.email)}?subject=${mailSubject}&body=${mailBody}`;

                  return (
                    <div
                      key={reg.id}
                      className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium text-[#F7F1E8] truncate">
                          {reg.displayName}{' '}
                          <span className="text-xs font-normal text-[#B2A69E]">
                            · {reg.email}
                          </span>
                        </p>
                        <p className="text-xs font-mono tabular-nums text-[#E8CE8E]">
                          {slotCodesText} · S/ {reg.totalAmountSoles}
                        </p>
                        {reg.giftMessage && (
                          <p className="text-xs italic text-[#F4DE9E]">
                            Dedicatoria: &ldquo;{reg.giftMessage}&rdquo;
                          </p>
                        )}
                        {reg.emailStatus && (
                          <p
                            className={`text-[11px] ${
                              reg.emailStatus === 'sent'
                                ? 'text-emerald-300'
                                : reg.emailStatus === 'failed'
                                  ? 'text-rose-300'
                                  : 'text-[#B2A69E]'
                            }`}
                          >
                            {reg.emailStatus === 'sent'
                              ? 'Correo de aprobación enviado'
                              : reg.emailStatus === 'failed'
                                ? 'Error en envío automático · usa Enviar aviso'
                                : 'Aviso en cola (Cloud Function)'}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={mailtoHref}
                          title="Enviar confirmación manual por correo"
                          className="px-3 py-1.5 rounded-lg text-xs text-[#E8CE8E] hover:text-[#F7F1E8] border border-[#D5B263]/35 hover:border-[#D5B263] transition-colors flex items-center gap-1 whitespace-nowrap"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Enviar aviso</span>
                        </a>
                        <button
                          type="button"
                          disabled={busyId === reg.id}
                          onClick={() => void handleRevokeApproved(reg)}
                          title="Liberar espacios"
                          className="px-3 py-1.5 rounded-lg text-xs text-[#B2A69E] hover:text-rose-300 border border-white/10 hover:border-rose-500/40 transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Liberar</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
          </div>
        )}

        {/* TAB 2: ARCHIVO HISTÓRICO DE SORTEOS PASADOS */}
        {activeTab === 'archive' && (
          <AdminPastRafflesTab
            raffle={raffle}
            pastRaffles={pastRaffles}
            onFeedback={setAdminMessage}
          />
        )}

        {/* TAB 3: CONFIGURACIÓN Y TESTIMONIOS */}
        {activeTab === 'settings' && (
          <div className="space-y-8">
        {/* Dynamic Payment & Support Contact Channels (Yape + WhatsApp) */}
        <form
          onSubmit={(e) => void handleSaveContactChannels(e)}
          className="bg-[#141115] border border-[#D5B263]/35 rounded-2xl p-6 space-y-5"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-bold tracking-[0.18em] text-[#D5B263] uppercase">
              Actualización instantánea en toda la página
            </p>
            <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
              Canales de pago y soporte (Yape y WhatsApp)
            </h3>
            <p className="text-xs text-[#B2A69E] leading-relaxed">
              Los números que guardes aquí se reflejan al instante en la tarjeta oficial de Yape
              (botón de copia rápida), en el botón de envío de comprobantes y en el soporte de
              WhatsApp del pie de página.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-yape-number"
                className="text-xs font-medium text-[#F7F1E8] flex items-center gap-1.5"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#00D1B2] shrink-0" />
                <span>Número de Yape oficial (pagos)</span>
              </label>
              <input
                id="admin-yape-number"
                type="tel"
                required
                maxLength={CONTACT_PHONE_MAX}
                value={yapeNumberInput}
                onChange={(e) => setYapeNumberInput(e.target.value)}
                placeholder="Ej. +51 981 217 501 o 981217501"
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm font-mono text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#00D1B2]"
              />
              <p className="text-[11px] text-[#B2A69E]">
                Se mostrará como{' '}
                <span className="font-mono text-[#F7F1E8]">
                  {resolveYapePhone(yapeNumberInput).display}
                </span>{' '}
                · Copia al portapapeles:{' '}
                <span className="font-mono text-[#00D1B2]">
                  {resolveYapePhone(yapeNumberInput).copyValue}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-whatsapp-number"
                className="text-xs font-medium text-[#F7F1E8] flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Número de WhatsApp (soporte y comprobantes)</span>
              </label>
              <input
                id="admin-whatsapp-number"
                type="tel"
                required
                maxLength={CONTACT_PHONE_MAX}
                value={whatsappNumberInput}
                onChange={(e) => setWhatsappNumberInput(e.target.value)}
                placeholder="Ej. +51 993 700 411 o 993700411"
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm font-mono text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-emerald-400"
              />
              <p className="text-[11px] text-[#B2A69E]">
                Enlace directo:{' '}
                <span className="font-mono text-emerald-300">
                  wa.me/{resolveWhatsAppPhone(whatsappNumberInput).e164}
                </span>{' '}
                ({resolveWhatsAppPhone(whatsappNumberInput).display})
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingChannels}
              className="champagne-cta px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span>
                {savingChannels
                  ? 'Actualizando canales...'
                  : 'Guardar números de Yape y WhatsApp'}
              </span>
            </button>
          </div>
        </form>

        {/* Editable Real Campaign Info: Countdown Date, Payment Note & Transparency Section */}
        <form
          onSubmit={(e) => void handleSaveCampaignInfo(e)}
          className="bg-[#141115] border border-white/10 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
                Información oficial editable (Cuenta regresiva y Transparencia)
              </h3>
              <p className="text-xs text-[#B2A69E]">
                Solo se muestra públicamente la información real que configures aquí. Al definir
                una fecha y hora exacta, la cuenta regresiva del Hero se activa automáticamente.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-draw-date"
                className="block text-xs font-medium text-[#F7F1E8]"
              >
                Fecha y hora real del sorteo (activa la cuenta regresiva)
              </label>
              <div className="flex gap-2">
                <input
                  id="admin-draw-date"
                  type="datetime-local"
                  value={drawDate}
                  onChange={(e) => setDrawDate(e.target.value)}
                  className="flex-1 rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] focus:outline-none focus:border-[#D5B263]"
                />
                {drawDate && (
                  <button
                    type="button"
                    onClick={() => setDrawDate('')}
                    className="px-3 rounded-xl text-xs border border-white/15 text-[#B2A69E] hover:text-[#F7F1E8] cursor-pointer whitespace-nowrap"
                  >
                    Quitar fecha
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-payment-note"
                className="block text-xs font-medium text-[#F7F1E8]"
              >
                Instrucciones de pago (Yape / Plin)
              </label>
              <input
                id="admin-payment-note"
                type="text"
                maxLength={PAYMENT_NOTES_MAX}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Ej. Yape / Plin al 999 000 111 a nombre de NIMIA GIFT BOX"
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-how-it-works"
                className="block text-xs font-medium text-[#F7F1E8]"
              >
                Cómo funciona el sorteo
              </label>
              <textarea
                id="admin-how-it-works"
                rows={2}
                maxLength={HOW_IT_WORKS_MAX}
                value={howItWorks}
                onChange={(e) => setHowItWorks(e.target.value)}
                placeholder="Explica con claridad cómo se realiza la selección del espacio ganador."
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-conditions"
                className="block text-xs font-medium text-[#F7F1E8]"
              >
                Condiciones de participación
              </label>
              <textarea
                id="admin-conditions"
                rows={2}
                maxLength={CONDITIONS_MAX}
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                placeholder="Ej. Máximo 15 espacios. Participación válida tras aprobación del pago."
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-announcement"
                className="block text-xs font-medium text-[#F7F1E8]"
              >
                Cómo se anunciará al ganador
              </label>
              <input
                id="admin-announcement"
                type="text"
                maxLength={WINNER_ANNOUNCEMENT_MAX}
                value={winnerAnnouncement}
                onChange={(e) => setWinnerAnnouncement(e.target.value)}
                placeholder="Ej. En esta misma página y por correo electrónico oficial."
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-delivery"
                className="block text-xs font-medium text-[#F7F1E8]"
              >
                Información sobre la entrega de premios
              </label>
              <input
                id="admin-delivery"
                type="text"
                maxLength={DELIVERY_INFO_MAX}
                value={deliveryInfo}
                onChange={(e) => setDeliveryInfo(e.target.value)}
                placeholder="Ej. Entrega coordinada directamente con el ganador en Lima o envío a provincia."
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="champagne-cta px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span>{savingSettings ? 'Guardando cambios...' : 'Guardar información oficial'}</span>
            </button>
          </div>
        </form>

        {/* VIP Testimonials Manager */}
        <div className="bg-[#141115] border border-white/10 rounded-2xl p-6 space-y-5">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
              Testimonios VIP (Carrusel Noir D&apos;Or)
            </h3>
            <p className="text-xs text-[#B2A69E]">
              Agrega comentarios reales de clientes satisfechos para mostrarlos en el carrusel VIP.
            </p>
          </div>

          <form
            onSubmit={(e) => void handleAddTestimonial(e)}
            className="grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="text"
              required
              minLength={TESTIMONIAL_AUTHOR_MIN}
              maxLength={TESTIMONIAL_AUTHOR_MAX}
              value={testiAuthor}
              onChange={(e) => setTestiAuthor(e.target.value)}
              placeholder="Nombre del cliente (Ej. Andrea Torres)"
              className="md:col-span-4 rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
            />
            <input
              type="text"
              required
              minLength={TESTIMONIAL_EDITION_MIN}
              maxLength={TESTIMONIAL_EDITION_MAX}
              value={testiEdition}
              onChange={(e) => setTestiEdition(e.target.value)}
              placeholder="Edición o ciudad (Ej. Caja Sweet Black · Lima)"
              className="md:col-span-5 rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
            />
            <select
              aria-label="Calificación en estrellas"
              value={testiRating}
              onChange={(e) => setTestiRating(Number(e.target.value))}
              className="md:col-span-3 rounded-xl bg-[#0B0A0C] border border-white/15 px-3 py-2.5 text-sm text-[#F7F1E8] focus:outline-none focus:border-[#D5B263]"
            >
              <option value={5}>5 estrellas</option>
              <option value={4}>4 estrellas</option>
              <option value={3}>3 estrellas</option>
            </select>
            <textarea
              required
              rows={2}
              minLength={TESTIMONIAL_QUOTE_MIN}
              maxLength={TESTIMONIAL_QUOTE_MAX}
              value={testiQuote}
              onChange={(e) => setTestiQuote(e.target.value)}
              placeholder="Escribe el comentario real del cliente..."
              className="md:col-span-9 rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
            />
            <button
              type="submit"
              disabled={savingTesti}
              className="md:col-span-3 champagne-cta px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap self-end min-h-[44px]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{savingTesti ? 'Publicando...' : 'Publicar testimonio'}</span>
            </button>
          </form>

          {testimonials.length > 0 && (
            <div className="divide-y divide-white/10 pt-2">
              {testimonials.map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-[#F7F1E8]">
                      {item.authorName}{' '}
                      <span className="text-xs font-normal text-[#B2A69E]">
                        · {item.editionLabel} · {item.rating}/5
                      </span>
                    </p>
                    <p className="text-xs text-[#C8BEB7] italic">&ldquo;{item.quote}&rdquo;</p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleDeleteTestimonial(item)}
                    className="px-3 py-1.5 rounded-lg text-xs text-[#B2A69E] hover:text-rose-300 border border-white/10 hover:border-rose-500/40 transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
          </div>
        )}
      </div>
    </section>
  );
}
