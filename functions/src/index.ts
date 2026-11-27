import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { formatSlotCode, isValidEmail, sendApprovalEmail } from './emailService';

const FIRESTORE_DATABASE_ID = 'ai-studio-2d7fa97f-e181-4540-b83a-8542edab069f';

const app = getApps().length > 0 ? getApp() : initializeApp();
const db = getFirestore(app, FIRESTORE_DATABASE_ID);

// Non-sensitive parameters with safe defaults (can be overridden in functions/.env)
const smtpHostParam = defineString('SMTP_HOST', { default: 'smtp.gmail.com' });
const smtpPortParam = defineString('SMTP_PORT', { default: '465' });
const mailFromParam = defineString('MAIL_FROM', { default: '' });
const appPublicUrlParam = defineString('APP_PUBLIC_URL', {
  default: 'https://ais-pre-r7665ipbzaggizaarevvbg-907287214975.us-east1.run.app',
});

// Sensitive SMTP credentials stored strictly in Firebase Secret Manager
const smtpUserSecret = defineSecret('SMTP_USER');
const smtpPassSecret = defineSecret('SMTP_PASS');

interface RegistrationPayload {
  displayName?: string;
  email?: string;
  dedication?: string;
  paidTickets?: number;
  freeTickets?: number;
  totalSlots?: number;
  totalAmountSoles?: number;
  status?: 'pending' | 'approved' | 'rejected';
  assignedSlots?: number[];
  emailStatus?: 'pending' | 'sent' | 'failed';
}

interface RaffleMetadata {
  prizeName?: string;
  drawDate?: string;
}

function formatDrawDateLabel(rawDate?: string): string | undefined {
  if (!rawDate) return undefined;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return rawDate.trim() || undefined;
  }
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(parsed);
}

/**
 * Resolves assigned slot codes (#01–#15) from the registration document,
 * falling back to querying the public slots subcollection if needed.
 */
async function resolveSlotCodes(
  raffleId: string,
  registrationId: string,
  assignedSlots?: number[]
): Promise<string[]> {
  if (Array.isArray(assignedSlots) && assignedSlots.length > 0) {
    return assignedSlots
      .filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 15)
      .sort((a, b) => a - b)
      .map(formatSlotCode);
  }

  const slotsSnap = await db
    .collection('raffles')
    .doc(raffleId)
    .collection('slots')
    .where('registrationId', '==', registrationId)
    .get();

  return slotsSnap.docs
    .map((d) => Number(d.data().slotNumber))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 15)
    .sort((a, b) => a - b)
    .map(formatSlotCode);
}

/**
 * Firestore v2 trigger on raffles/{raffleId}/registrations/{registrationId}.
 * Automatically sends a confirmation email whenever a registration transitions
 * to status === 'approved' (both admin approval and direct manual sale).
 */
export const onTicketApprovedSendEmail = onDocumentWritten(
  {
    document: 'raffles/{raffleId}/registrations/{registrationId}',
    database: FIRESTORE_DATABASE_ID,
    region: 'us-east1',
    secrets: [smtpUserSecret, smtpPassSecret],
  },
  async (event) => {
    const beforeSnap = event.data?.before;
    const afterSnap = event.data?.after;

    if (!afterSnap || !afterSnap.exists) {
      return;
    }

    const beforeData = beforeSnap?.exists
      ? (beforeSnap.data() as RegistrationPayload)
      : null;
    const afterData = afterSnap.data() as RegistrationPayload;

    const transitionedToApproved =
      beforeData?.status !== 'approved' && afterData.status === 'approved';
    const alreadySent = afterData.emailStatus === 'sent';

    if (!transitionedToApproved || alreadySent) {
      return;
    }

    const { raffleId, registrationId } = event.params;
    const recipientEmail = (afterData.email || '').trim().toLowerCase();

    if (!isValidEmail(recipientEmail)) {
      logger.warn('Registration approved with invalid or missing email', {
        raffleId,
        registrationId,
      });
      await afterSnap.ref.update({
        emailStatus: 'failed',
        updatedAt: FieldValue.serverTimestamp(),
      });
      return;
    }

    const displayName = (afterData.displayName || 'Participante').trim();
    const paidTickets = Number(afterData.paidTickets ?? 1);
    const freeTickets = Number(afterData.freeTickets ?? 0);
    const totalSlots = Number(afterData.totalSlots ?? paidTickets + freeTickets);
    const totalAmountSoles = Number(afterData.totalAmountSoles ?? paidTickets * 10);

    const smtpUser = smtpUserSecret.value().trim();
    const smtpPass = smtpPassSecret.value().trim();
    const smtpHost = smtpHostParam.value().trim() || 'smtp.gmail.com';
    const smtpPort = Number(smtpPortParam.value().trim() || '465');
    const mailFrom = mailFromParam.value().trim() || `NIMIA GIFT BOX <${smtpUser}>`;
    const appUrl = appPublicUrlParam.value().trim();

    try {
      const [slotCodes, raffleSnap] = await Promise.all([
        resolveSlotCodes(raffleId, registrationId, afterData.assignedSlots),
        db.collection('raffles').doc(raffleId).get(),
      ]);

      const raffleData = raffleSnap.exists
        ? (raffleSnap.data() as RaffleMetadata)
        : undefined;

      await sendApprovalEmail(
        {
          host: smtpHost,
          port: Number.isFinite(smtpPort) ? smtpPort : 465,
          user: smtpUser,
          pass: smtpPass,
          from: mailFrom,
        },
        {
          recipientEmail,
          displayName,
          slotCodes,
          paidTickets,
          freeTickets,
          totalSlots,
          totalAmountSoles,
          prizeName: raffleData?.prizeName,
          drawDateLabel: formatDrawDateLabel(raffleData?.drawDate),
          appUrl,
        }
      );

      await afterSnap.ref.update({
        emailStatus: 'sent',
        updatedAt: FieldValue.serverTimestamp(),
      });

      logger.info('Approval email sent successfully', {
        raffleId,
        registrationId,
        slotCodes,
      });
    } catch (error) {
      logger.error('Failed to send approval email', {
        raffleId,
        registrationId,
        error: error instanceof Error ? error.message : String(error),
      });

      await afterSnap.ref.update({
        emailStatus: 'failed',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }
);
