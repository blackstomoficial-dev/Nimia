import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAIL = 'blackstom.oficial@gmail.com';
const DEFAULT_EXPECTED_RECIPIENT = 'Selene Cort';
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB decoded limit

// Read Firebase projectId from firebase-applet-config.json strictly for ID token verification (requires zero IAM)
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = '';
try {
  const rawConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
    projectId?: string;
  };
  if (rawConfig.projectId && rawConfig.projectId !== 'remixed-project-id') {
    firebaseProjectId = rawConfig.projectId;
  }
} catch {
  firebaseProjectId = '';
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function recipientMatchesExpected(detected: string, expected: string): boolean {
  const normDetected = normalizeText(detected);
  const normExpected = normalizeText(expected);
  if (!normDetected || !normExpected) return false;
  if (normDetected.includes(normExpected)) return true;
  const tokens = normExpected.split(' ').filter((t) => t.length >= 3);
  return tokens.length > 0 && tokens.every((tok) => normDetected.includes(tok));
}

function suggestTicketsFromAmount(amountSoles: number | null): number | null {
  if (amountSoles === null || !Number.isFinite(amountSoles) || amountSoles < 10) {
    return null;
  }
  const rounded = Math.round(amountSoles);
  const exactMap: Record<number, number> = {
    10: 1,
    20: 2,
    25: 3,
    32: 4,
    40: 5,
    48: 6,
    56: 7,
    64: 8,
    72: 9,
    80: 10,
  };
  if (exactMap[rounded]) return exactMap[rounded];
  if (rounded >= 40) return Math.min(15, Math.floor(rounded / 8));
  if (rounded >= 32) return 4;
  if (rounded >= 25) return 3;
  if (rounded >= 20) return 2;
  return 1;
}

interface RawVoucherExtraction {
  isYapeReceipt?: boolean;
  detectedKeywords?: string[];
  recipientName?: string;
  payerName?: string;
  amountSoles?: number | null;
  operationCode?: string;
  dateTimeText?: string;
  confidence?: 'alta' | 'media' | 'baja';
  summary?: string;
}

async function verifyAdminRequest(req: Request): Promise<{ ok: true; email: string } | { ok: false; status: number; error: string }> {
  if (!adminApp) {
    return {
      ok: false,
      status: 500,
      error: 'Configuración de autenticación del servidor no disponible.',
    };
  }
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Se requiere sesión de administrador verificada.',
    };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    return { ok: false, status: 401, error: 'Token de sesión inválido.' };
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || email !== ADMIN_EMAIL.toLowerCase()) {
      return {
        ok: false,
        status: 403,
        error: 'Solo el administrador autorizado puede usar la validación automática.',
      };
    }
    return { ok: true, email };
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.',
    };
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '6mb' }));

  app.post('/api/validate-yape-voucher', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminRequest(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Falta configurar GEMINI_API_KEY en el servidor (Settings > Secrets) para analizar capturas.',
      });
      return;
    }

    const body = req.body as {
      imageBase64?: unknown;
      mimeType?: unknown;
      expectedRecipient?: unknown;
      expectedAmountSoles?: unknown;
    };

    if (typeof body.imageBase64 !== 'string' || typeof body.mimeType !== 'string') {
      res.status(400).json({ error: 'Adjunta una imagen válida del comprobante Yape.' });
      return;
    }

    const mimeType = body.mimeType.trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({ error: 'Formato no soportado. Usa PNG, JPG o WEBP.' });
      return;
    }

    // Strip optional data URL prefix safely and validate base64 size
    const cleanedBase64 = body.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
    if (!cleanedBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanedBase64)) {
      res.status(400).json({ error: 'La imagen enviada no es válida.' });
      return;
    }

    const estimatedBytes = Math.floor((cleanedBase64.length * 3) / 4);
    if (estimatedBytes > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: 'La captura excede el tamaño máximo permitido (4 MB).' });
      return;
    }

    const expectedRecipient =
      typeof body.expectedRecipient === 'string' && body.expectedRecipient.trim().length >= 2
        ? body.expectedRecipient.trim().slice(0, 80)
        : DEFAULT_EXPECTED_RECIPIENT;

    const expectedAmountSoles =
      typeof body.expectedAmountSoles === 'number' &&
      Number.isFinite(body.expectedAmountSoles) &&
      body.expectedAmountSoles > 0
        ? Math.round(body.expectedAmountSoles * 100) / 100
        : null;

    const promptText = [
      'Analiza esta captura de pantalla de un comprobante de pago de Yape (Perú).',
      'Extrae únicamente lo que realmente aparece visible en la imagen, sin inventar datos:',
      '1) Indica si corresponde a un comprobante real de Yape (isYapeReceipt).',
      '2) Lista en detectedKeywords las palabras clave visibles como "Yape", "¡Yapeaste!", "Te yapeó", "Operación", "Nro. de operación", "Código de seguridad", "BCP", "Plin".',
      '3) Extrae recipientName: el nombre exacto de la persona que RECIBE el yapeo (ej. "Selene Cort...", "Selene Cortez", etc.). Si no aparece, devuelve cadena vacía.',
      '4) Extrae payerName: el nombre de quien ENVÍA el dinero solo si es visible (por ejemplo en pantalla de "Te yapeó"); si es pantalla de "¡Yapeaste!" y no se ve el remitente, devuelve cadena vacía.',
      '5) Extrae amountSoles: el monto numérico exacto en soles peruanos (ejemplo: 10, 20, 25, 32, 40). Si no es legible, devuelve null.',
      '6) Extrae operationCode: número de operación o código de seguridad visible (si no existe, cadena vacía).',
      '7) Extrae dateTimeText: fecha y hora visibles en la captura (si no existe, cadena vacía).',
      '8) Evalúa confidence ("alta", "media" o "baja") y escribe un summary breve (1 oración en español) resumiendo lo encontrado.',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanedBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isYapeReceipt: { type: Type.BOOLEAN },
              detectedKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recipientName: { type: Type.STRING },
              payerName: { type: Type.STRING },
              amountSoles: { type: Type.NUMBER, nullable: true },
              operationCode: { type: Type.STRING },
              dateTimeText: { type: Type.STRING },
              confidence: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
            required: [
              'isYapeReceipt',
              'detectedKeywords',
              'recipientName',
              'payerName',
              'operationCode',
              'dateTimeText',
              'confidence',
              'summary',
            ],
          },
        },
      });

      const rawJsonText = (response.text ?? '{}').trim();
      let parsed: RawVoucherExtraction;
      try {
        parsed = JSON.parse(rawJsonText) as RawVoucherExtraction;
      } catch {
        res.status(502).json({
          error: 'No se pudo interpretar la respuesta del lector de comprobantes. Intenta de nuevo.',
        });
        return;
      }

      const keywords = Array.isArray(parsed.detectedKeywords)
        ? parsed.detectedKeywords
            .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
            .map((k) => k.trim().slice(0, 40))
            .slice(0, 12)
        : [];

      const hasYapeOrOperacion =
        Boolean(parsed.isYapeReceipt) ||
        keywords.some((k) => {
          const n = normalizeText(k);
          return n.includes('yape') || n.includes('operacion') || n.includes('yapeaste');
        });

      const recipientName = typeof parsed.recipientName === 'string' ? parsed.recipientName.trim().slice(0, 100) : '';
      const payerName = typeof parsed.payerName === 'string' ? parsed.payerName.trim().slice(0, 80) : '';
      const operationCode = typeof parsed.operationCode === 'string' ? parsed.operationCode.trim().slice(0, 60) : '';
      const dateTimeText = typeof parsed.dateTimeText === 'string' ? parsed.dateTimeText.trim().slice(0, 80) : '';
      const amountSoles =
        typeof parsed.amountSoles === 'number' && Number.isFinite(parsed.amountSoles) && parsed.amountSoles > 0
          ? Math.round(parsed.amountSoles * 100) / 100
          : null;

      const matchesRecipient = recipientMatchesExpected(recipientName, expectedRecipient);
      const matchesExpectedAmount =
        expectedAmountSoles !== null && amountSoles !== null
          ? Math.abs(amountSoles - expectedAmountSoles) < 0.01
          : null;

      const suggestedTickets = suggestTicketsFromAmount(amountSoles);
      const confidence =
        parsed.confidence === 'alta' || parsed.confidence === 'media' || parsed.confidence === 'baja'
          ? parsed.confidence
          : 'media';

      const summary =
        typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
          ? parsed.summary.trim().slice(0, 260)
          : 'Lectura completada.';

      const passedAllChecks =
        hasYapeOrOperacion &&
        matchesRecipient &&
        amountSoles !== null &&
        (matchesExpectedAmount === null ? true : matchesExpectedAmount);

      res.json({
        ok: true,
        result: {
          isYapeReceipt: Boolean(parsed.isYapeReceipt),
          hasYapeOrOperacion,
          detectedKeywords: keywords,
          recipientName,
          expectedRecipient,
          matchesRecipient,
          payerName,
          amountSoles,
          expectedAmountSoles,
          matchesExpectedAmount,
          suggestedTickets,
          operationCode,
          dateTimeText,
          confidence,
          summary,
          passedAllChecks,
        },
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      if (errMsg.includes('403') || errMsg.includes('API_KEY_INVALID')) {
        res.status(502).json({
          error: 'Verifica tu clave GEMINI_API_KEY en Settings > Secrets.',
        });
        return;
      }
      if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Límite temporal de lectura alcanzado. Intenta nuevamente en unos segundos.',
        });
        return;
      }
      res.status(502).json({
        error: 'No se pudo analizar la captura de Yape en este momento. Intenta de nuevo.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NIMIA GIFT BOX server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
