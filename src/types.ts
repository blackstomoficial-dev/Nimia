import type { Timestamp } from 'firebase/firestore';

export const RAFFLE_ID = 'main-raffle';
export const MAX_SLOTS = 15;
export const TICKET_PRICE_SOLES = 10;
export const ADMIN_EMAIL = 'blackstom.oficial@gmail.com';
export const YAPE_NUMBER_RAW = '981217501';
export const YAPE_NUMBER_DISPLAY = '981 217 501';
export const WHATSAPP_NUMBER_DISPLAY = '993 700 411';
export const WHATSAPP_PHONE_E164 = '51993700411';
export const TIKTOK_LIVE_URL = 'https://vt.tiktok.com/ZSsNVR8Yj/';

// Blueprint validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 80;
export const EMAIL_MIN = 5;
export const EMAIL_MAX = 120;
export const PHONE_REF_MAX = 60;
export const GIFT_MESSAGE_MAX = 240;
export const PAYMENT_NOTES_MAX = 240;
export const HOW_IT_WORKS_MAX = 400;
export const DRAW_DATE_MAX = 120;
export const CONDITIONS_MAX = 400;
export const WINNER_ANNOUNCEMENT_MAX = 300;
export const DELIVERY_INFO_MAX = 300;
export const TESTIMONIAL_AUTHOR_MIN = 2;
export const TESTIMONIAL_AUTHOR_MAX = 60;
export const TESTIMONIAL_EDITION_MIN = 2;
export const TESTIMONIAL_EDITION_MAX = 80;
export const TESTIMONIAL_QUOTE_MIN = 10;
export const TESTIMONIAL_QUOTE_MAX = 320;
export const PAST_EDITION_MIN = 1;
export const PAST_EDITION_MAX = 999;
export const PAST_TITLE_MIN = 2;
export const PAST_TITLE_MAX = 80;
export const PAST_WINNER_MIN = 2;
export const PAST_WINNER_MAX = 80;
export const PAST_PRIZE_MIN = 3;
export const PAST_PRIZE_MAX = 140;
export const PAST_DATE_MIN = 2;
export const PAST_DATE_MAX = 60;
export const PAST_NOTE_MAX = 220;
export const CONTACT_PHONE_MAX = 24;
export const CONTACT_PHONE_REGEX = /^[0-9 +\-\(\)]*$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RaffleStatus = 'open' | 'full' | 'drawn';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected';
export type EmailNotificationStatus = 'pending' | 'sent' | 'failed';
export type DedicationOption = 'Para mí' | 'Para alguien especial';
export type BoxEdition = 'mujer' | 'hombre' | 'duo';
export type AdminTabKey = 'current' | 'archive' | 'settings';

export interface RaffleDoc {
  id: string;
  title: string;
  prizeName: string;
  maxSlots: number;
  ticketPriceSoles: number;
  status: RaffleStatus;
  paymentInstructions: string;
  winnerSlotNumber: number;
  winnerDisplayName: string;
  howItWorks: string;
  drawDate: string;
  conditions: string;
  winnerAnnouncement: string;
  deliveryInfo: string;
  yapeNumber?: string;
  whatsappNumber?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RaffleRegistration {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  phoneOrRef: string;
  dedication: DedicationOption;
  giftMessage?: string;
  paidTickets: number;
  freeTickets: number;
  totalSlots: number;
  totalAmountSoles: number;
  status: RegistrationStatus;
  assignedSlots?: number[];
  emailStatus?: EmailNotificationStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface GoldenSlot {
  id: string;
  slotNumber: number;
  displayName: string;
  dedication: DedicationOption;
  registrationId: string;
  approvedAt?: Timestamp | null;
}

export interface VipTestimonial {
  id: string;
  authorName: string;
  editionLabel: string;
  quote: string;
  rating: number;
  createdAt?: Timestamp | null;
}

export interface PastRaffle {
  id: string;
  editionOrder: number;
  editionTitle: string;
  winnerDisplayName: string;
  winnerSlotNumber: number;
  prizeName: string;
  boxEdition: BoxEdition;
  drawDateLabel: string;
  highlightNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TicketPackCalculation {
  paidTickets: number;
  freeTickets: number;
  totalSlots: number;
  regularAmountSoles: number;
  totalAmountSoles: number;
  savingsSoles: number;
  pricePerSlot: number;
  promoLabel: string;
  winProbabilityPercent: number;
}

/**
 * Progressive volume pricing strategy optimized for a 15-slot raffle:
 * - 1 boleto  -> S/ 10 (precio individual)
 * - 2 boletos -> S/ 20 (ancla: por S/ 5 más llévate el 3.º)
 * - 3 boletos -> S/ 25 (3.º boleto a mitad de precio · ahorras S/ 5)
 * - 4 boletos -> S/ 32 (S/ 8 por boleto · ahorras S/ 8)
 * - 5 boletos -> S/ 40 (Pagas 4 y el 5.º es GRATIS · ahorras S/ 10)
 * - 6..15     -> S/ 8 cada boleto (20% de descuento por volumen)
 */
export function calculateTicketPack(ticketCount: number): TicketPackCalculation {
  const safeCount = Math.max(1, Math.min(MAX_SLOTS, Math.floor(ticketCount)));
  const regularAmountSoles = safeCount * TICKET_PRICE_SOLES;

  let totalAmountSoles: number;
  if (safeCount === 1) {
    totalAmountSoles = 10;
  } else if (safeCount === 2) {
    totalAmountSoles = 20;
  } else if (safeCount === 3) {
    totalAmountSoles = 25;
  } else {
    totalAmountSoles = safeCount * 8;
  }

  const paidTickets = safeCount === 5 ? 4 : safeCount;
  const freeTickets = safeCount === 5 ? 1 : 0;
  const savingsSoles = Math.max(0, regularAmountSoles - totalAmountSoles);
  const pricePerSlot = totalAmountSoles / safeCount;

  let promoLabel = 'Precio individual';
  if (safeCount === 2) {
    promoLabel = 'Doble oportunidad';
  } else if (safeCount === 3) {
    promoLabel = '3.º a solo S/ 5 · Ahorras S/ 5';
  } else if (safeCount === 4) {
    promoLabel = '20% dto. · Ahorras S/ 8';
  } else if (safeCount === 5) {
    promoLabel = 'Pagas 4, el 5.º GRATIS · Ahorras S/ 10';
  } else if (safeCount >= 6) {
    promoLabel = `S/ 8 c/u · Ahorras S/ ${savingsSoles}`;
  }

  const winProbabilityPercent = Math.min(100, (safeCount / MAX_SLOTS) * 100);

  return {
    paidTickets,
    freeTickets,
    totalSlots: safeCount,
    regularAmountSoles,
    totalAmountSoles,
    savingsSoles,
    pricePerSlot,
    promoLabel,
    winProbabilityPercent,
  };
}

export function getMaxPaidTicketsForRemaining(remainingSlots: number): number {
  return Math.max(0, Math.min(MAX_SLOTS, Math.floor(remainingSlots)));
}

export function formatSlotCode(slotNumber: number): string {
  return `#${String(slotNumber).padStart(2, '0')}`;
}

export function getSlotDocId(slotNumber: number): string {
  return `slot-${String(slotNumber).padStart(2, '0')}`;
}

function formatPeruvianNineDigits(digits: string): string {
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
}

export interface ResolvedYapePhone {
  copyValue: string;
  display: string;
  shortDisplay: string;
}

export function resolveYapePhone(rawValue?: string): ResolvedYapePhone {
  const digits = (rawValue || '').replace(/\D/g, '');
  if (!digits) {
    return {
      copyValue: YAPE_NUMBER_RAW,
      display: `+51 ${YAPE_NUMBER_DISPLAY}`,
      shortDisplay: YAPE_NUMBER_DISPLAY,
    };
  }

  if (digits.length === 9) {
    const formatted = formatPeruvianNineDigits(digits);
    return {
      copyValue: digits,
      display: `+51 ${formatted}`,
      shortDisplay: formatted,
    };
  }

  if (digits.length === 11 && digits.startsWith('51')) {
    const local = digits.slice(2);
    const formatted = formatPeruvianNineDigits(local);
    return {
      copyValue: local,
      display: `+51 ${formatted}`,
      shortDisplay: formatted,
    };
  }

  const trimmed = (rawValue || '').trim();
  return {
    copyValue: digits,
    display: trimmed.startsWith('+') ? trimmed : `+${digits}`,
    shortDisplay: trimmed || digits,
  };
}

export interface ResolvedWhatsAppPhone {
  e164: string;
  display: string;
}

export function resolveWhatsAppPhone(rawValue?: string): ResolvedWhatsAppPhone {
  const digits = (rawValue || '').replace(/\D/g, '');
  if (!digits) {
    return {
      e164: WHATSAPP_PHONE_E164,
      display: `+51 ${WHATSAPP_NUMBER_DISPLAY}`,
    };
  }

  if (digits.length === 9) {
    return {
      e164: `51${digits}`,
      display: `+51 ${formatPeruvianNineDigits(digits)}`,
    };
  }

  if (digits.length === 11 && digits.startsWith('51')) {
    return {
      e164: digits,
      display: `+51 ${formatPeruvianNineDigits(digits.slice(2))}`,
    };
  }

  const trimmed = (rawValue || '').trim();
  return {
    e164: digits,
    display: trimmed.startsWith('+') ? trimmed : `+${digits}`,
  };
}
