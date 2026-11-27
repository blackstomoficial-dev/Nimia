import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  Archive,
  Crown,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ImageWithFallback } from './ImageWithFallback';
import {
  formatSlotCode,
  MAX_SLOTS,
  PAST_DATE_MAX,
  PAST_DATE_MIN,
  PAST_EDITION_MAX,
  PAST_EDITION_MIN,
  PAST_NOTE_MAX,
  PAST_PRIZE_MAX,
  PAST_PRIZE_MIN,
  PAST_TITLE_MAX,
  PAST_TITLE_MIN,
  PAST_WINNER_MAX,
  PAST_WINNER_MIN,
  RAFFLE_ID,
  type BoxEdition,
  type PastRaffle,
  type RaffleDoc,
} from '../types';

const BOX_HOMBRE_ABIERTA = '/assets/box-hombre-abierta.png';
const BOX_MUJER_ABIERTA = '/assets/box-mujer-abierta.png';

const BOX_EDITION_OPTIONS: { value: BoxEdition; label: string; defaultPrize: string }[] = [
  {
    value: 'mujer',
    label: "Edición Mujer (Miss L'BEL)",
    defaultPrize: "Caja Miss L'BEL Parfum (Edición Mujer)",
  },
  {
    value: 'hombre',
    label: 'Edición Hombre (Sweet Black)',
    defaultPrize: 'Caja Sweet Black Exclusive (Edición Hombre)',
  },
  {
    value: 'duo',
    label: 'Edición Dúo (Ambas cajas)',
    defaultPrize: 'Cajas NIMIA GIFT BOX (Edición Hombre y Mujer)',
  },
];

function getTodaySpanishDateLabel(): string {
  return new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

interface AdminPastRafflesTabProps {
  raffle: RaffleDoc | null;
  pastRaffles: PastRaffle[];
  onFeedback: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

export function AdminPastRafflesTab({
  raffle,
  pastRaffles,
  onFeedback,
}: AdminPastRafflesTabProps) {
  const nextEditionNumber = useMemo(() => {
    if (pastRaffles.length === 0) return 1;
    const highest = Math.max(...pastRaffles.map((p) => p.editionOrder));
    return Math.min(PAST_EDITION_MAX, highest + 1);
  }, [pastRaffles]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editionOrder, setEditionOrder] = useState<number>(nextEditionNumber);
  const [editionTitle, setEditionTitle] = useState<string>(
    `Edición #${String(nextEditionNumber).padStart(2, '0')}`
  );
  const [drawDateLabel, setDrawDateLabel] = useState<string>(getTodaySpanishDateLabel());
  const [winnerDisplayName, setWinnerDisplayName] = useState<string>('');
  const [winnerSlotNumber, setWinnerSlotNumber] = useState<number>(1);
  const [boxEdition, setBoxEdition] = useState<BoxEdition>('mujer');
  const [prizeName, setPrizeName] = useState<string>(BOX_EDITION_OPTIONS[0].defaultPrize);
  const [highlightNote, setHighlightNote] = useState<string>('');

  const [saving, setSaving] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const hasCurrentDrawnWinner = Boolean(
    raffle &&
      raffle.status === 'drawn' &&
      raffle.winnerSlotNumber >= 1 &&
      raffle.winnerSlotNumber <= MAX_SLOTS &&
      raffle.winnerDisplayName.trim().length >= PAST_WINNER_MIN
  );

  function resetFormToNew(targetEditionNum: number) {
    setEditingId(null);
    setEditionOrder(targetEditionNum);
    setEditionTitle(`Edición #${String(targetEditionNum).padStart(2, '0')}`);
    setDrawDateLabel(getTodaySpanishDateLabel());
    setWinnerDisplayName('');
    setWinnerSlotNumber(1);
    setBoxEdition('mujer');
    setPrizeName(BOX_EDITION_OPTIONS[0].defaultPrize);
    setHighlightNote('');
  }

  function handleLoadCurrentWinner() {
    if (!raffle || !hasCurrentDrawnWinner) return;
    onFeedback(null);
    setEditingId(null);
    setEditionOrder(nextEditionNumber);
    setEditionTitle(`Edición #${String(nextEditionNumber).padStart(2, '0')} · Sorteo Oficial`);
    setDrawDateLabel(getTodaySpanishDateLabel());
    setWinnerDisplayName(raffle.winnerDisplayName.trim().slice(0, PAST_WINNER_MAX));
    setWinnerSlotNumber(raffle.winnerSlotNumber);
    const lowerPrize = (raffle.prizeName || '').toLowerCase();
    const detectedEdition: BoxEdition =
      lowerPrize.includes('hombre') && lowerPrize.includes('mujer')
        ? 'duo'
        : lowerPrize.includes('hombre') || lowerPrize.includes('sweet black')
          ? 'hombre'
          : 'mujer';
    setBoxEdition(detectedEdition);
    setPrizeName(
      (raffle.prizeName || BOX_EDITION_OPTIONS[2].defaultPrize).trim().slice(0, PAST_PRIZE_MAX)
    );
    setHighlightNote('Ganador oficial elegido en la ruleta de los 15 espacios.');
  }

  function handleStartEdit(item: PastRaffle) {
    onFeedback(null);
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setEditionOrder(item.editionOrder);
    setEditionTitle(item.editionTitle);
    setDrawDateLabel(item.drawDateLabel);
    setWinnerDisplayName(item.winnerDisplayName);
    setWinnerSlotNumber(item.winnerSlotNumber);
    setBoxEdition(item.boxEdition);
    setPrizeName(item.prizeName);
    setHighlightNote(item.highlightNote);
  }

  function handleBoxEditionChange(nextEdition: BoxEdition) {
    const previousDefault = BOX_EDITION_OPTIONS.find((o) => o.value === boxEdition)?.defaultPrize;
    const nextDefault = BOX_EDITION_OPTIONS.find((o) => o.value === nextEdition)?.defaultPrize;
    setBoxEdition(nextEdition);
    if (!prizeName.trim() || prizeName === previousDefault) {
      if (nextDefault) {
        setPrizeName(nextDefault);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onFeedback(null);

    const safeOrder = Math.max(
      PAST_EDITION_MIN,
      Math.min(PAST_EDITION_MAX, Math.floor(Number(editionOrder) || 1))
    );
    const cleanTitle = editionTitle.trim().slice(0, PAST_TITLE_MAX);
    const cleanWinner = winnerDisplayName.trim().slice(0, PAST_WINNER_MAX);
    const safeSlot = Math.max(1, Math.min(MAX_SLOTS, Math.floor(Number(winnerSlotNumber) || 1)));
    const cleanPrize = prizeName.trim().slice(0, PAST_PRIZE_MAX);
    const cleanDate = drawDateLabel.trim().slice(0, PAST_DATE_MAX);
    const cleanNote = highlightNote.trim().slice(0, PAST_NOTE_MAX);

    if (cleanTitle.length < PAST_TITLE_MIN) {
      onFeedback({
        type: 'error',
        text: 'Ingresa un título para la edición (mínimo 2 caracteres).',
      });
      return;
    }
    if (cleanWinner.length < PAST_WINNER_MIN) {
      onFeedback({
        type: 'error',
        text: 'Ingresa el nombre público del ganador (mínimo 2 caracteres).',
      });
      return;
    }
    if (cleanPrize.length < PAST_PRIZE_MIN) {
      onFeedback({
        type: 'error',
        text: 'Describe el premio sorteado (mínimo 3 caracteres).',
      });
      return;
    }
    if (cleanDate.length < PAST_DATE_MIN) {
      onFeedback({
        type: 'error',
        text: 'Ingresa la fecha del sorteo (mínimo 2 caracteres).',
      });
      return;
    }

    setSaving(true);
    const collectionPath = `raffles/${RAFFLE_ID}/pastRaffles`;

    try {
      if (editingId) {
        const docPath = `${collectionPath}/${editingId}`;
        await updateDoc(doc(db, 'raffles', RAFFLE_ID, 'pastRaffles', editingId), {
          editionOrder: safeOrder,
          editionTitle: cleanTitle,
          winnerDisplayName: cleanWinner,
          winnerSlotNumber: safeSlot,
          prizeName: cleanPrize,
          boxEdition,
          drawDateLabel: cleanDate,
          highlightNote: cleanNote,
          updatedAt: serverTimestamp(),
        });
        onFeedback({
          type: 'success',
          text: `Edición #${String(safeOrder).padStart(2, '0')} (${cleanWinner}) actualizada en el archivo histórico.`,
        });
        resetFormToNew(nextEditionNumber);
      } else {
        await addDoc(collection(db, 'raffles', RAFFLE_ID, 'pastRaffles'), {
          editionOrder: safeOrder,
          editionTitle: cleanTitle,
          winnerDisplayName: cleanWinner,
          winnerSlotNumber: safeSlot,
          prizeName: cleanPrize,
          boxEdition,
          drawDateLabel: cleanDate,
          highlightNote: cleanNote,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onFeedback({
          type: 'success',
          text: `Edición #${String(safeOrder).padStart(2, '0')} (${cleanWinner}) publicada en Sorteos Pasados.`,
        });
        resetFormToNew(Math.min(PAST_EDITION_MAX, Math.max(nextEditionNumber, safeOrder) + 1));
      }
    } catch (error) {
      onFeedback({
        type: 'error',
        text: editingId
          ? 'No se pudo actualizar el registro histórico.'
          : 'No se pudo guardar el sorteo pasado.',
      });
      handleFirestoreError(
        error,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `${collectionPath}/${editingId}` : collectionPath
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: PastRaffle) {
    setDeletingId(item.id);
    onFeedback(null);
    const docPath = `raffles/${RAFFLE_ID}/pastRaffles/${item.id}`;
    try {
      await deleteDoc(doc(db, 'raffles', RAFFLE_ID, 'pastRaffles', item.id));
      if (editingId === item.id) {
        resetFormToNew(nextEditionNumber);
      }
      setConfirmDeleteId(null);
      onFeedback({
        type: 'success',
        text: `Se eliminó la edición #${String(item.editionOrder).padStart(2, '0')} del archivo histórico.`,
      });
    } catch (error) {
      onFeedback({
        type: 'error',
        text: 'No se pudo eliminar el registro histórico.',
      });
      handleFirestoreError(error, OperationType.DELETE, docPath);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1-Click Quick-Archive Banner when current live raffle already has a drawn winner */}
      {hasCurrentDrawnWinner && raffle && (
        <div className="rounded-2xl bg-[#1A1513] border border-[#D5B263]/45 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-[0.14em] text-[#E8CE8E] flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>GANADOR ACTUAL LISTO PARA ARCHIVAR</span>
            </p>
            <p className="text-sm text-[#F7F1E8]">
              <strong>{raffle.winnerDisplayName}</strong> ganó con el espacio{' '}
              <span className="font-mono tabular-nums text-[#E8CE8E]">
                {formatSlotCode(raffle.winnerSlotNumber)}
              </span>{' '}
              ({raffle.prizeName}). Guárdalo en el archivo antes de iniciar una nueva edición.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadCurrentWinner}
            className="champagne-cta px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Archive className="w-4 h-4 shrink-0" />
            <span>Cargar ganador actual</span>
          </button>
        </div>
      )}

      {/* Split Layout: Form (Left) + Historical Archive List (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-5 bg-[#141115] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
                {editingId ? 'Editar sorteo archivado' : 'Registrar sorteo pasado'}
              </h3>
              <p className="text-xs text-[#B2A69E]">
                Publica únicamente datos públicos (sin correos ni teléfonos). Aparecerá al instante
                en la sección Sorteos Pasados.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => resetFormToNew(nextEditionNumber)}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-white/15 text-[#B2A69E] hover:text-[#F7F1E8] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancelar</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="past-edition-order"
                  className="block text-[11px] font-medium text-[#C8BEB7]"
                >
                  N.º Edición
                </label>
                <input
                  id="past-edition-order"
                  type="number"
                  required
                  min={PAST_EDITION_MIN}
                  max={PAST_EDITION_MAX}
                  value={editionOrder}
                  onChange={(e) => setEditionOrder(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3 py-2.5 text-sm font-mono tabular-nums text-[#F7F1E8] focus:outline-none focus:border-[#D5B263]"
                />
              </div>

              <div className="col-span-2 space-y-1">
                <label
                  htmlFor="past-edition-title"
                  className="block text-[11px] font-medium text-[#C8BEB7]"
                >
                  Título de la edición
                </label>
                <input
                  id="past-edition-title"
                  type="text"
                  required
                  minLength={PAST_TITLE_MIN}
                  maxLength={PAST_TITLE_MAX}
                  value={editionTitle}
                  onChange={(e) => setEditionTitle(e.target.value)}
                  placeholder="Ej. Edición #01 · Especial Noviembre"
                  className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="past-winner-name"
                  className="block text-[11px] font-medium text-[#C8BEB7]"
                >
                  Ganador oficial
                </label>
                <input
                  id="past-winner-name"
                  type="text"
                  required
                  minLength={PAST_WINNER_MIN}
                  maxLength={PAST_WINNER_MAX}
                  value={winnerDisplayName}
                  onChange={(e) => setWinnerDisplayName(e.target.value)}
                  placeholder="Ej. Lucía Fernández"
                  className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="past-winner-slot"
                  className="block text-[11px] font-medium text-[#C8BEB7]"
                >
                  Espacio ganador
                </label>
                <select
                  id="past-winner-slot"
                  value={winnerSlotNumber}
                  onChange={(e) => setWinnerSlotNumber(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3 py-2.5 text-sm font-mono tabular-nums text-[#F7F1E8] focus:outline-none focus:border-[#D5B263]"
                >
                  {Array.from({ length: MAX_SLOTS }, (_, idx) => idx + 1).map((slotNum) => (
                    <option key={slotNum} value={slotNum}>
                      Espacio {formatSlotCode(slotNum)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="past-box-edition"
                  className="block text-[11px] font-medium text-[#C8BEB7]"
                >
                  Caja exhibida
                </label>
                <select
                  id="past-box-edition"
                  value={boxEdition}
                  onChange={(e) => handleBoxEditionChange(e.target.value as BoxEdition)}
                  className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3 py-2.5 text-sm text-[#F7F1E8] focus:outline-none focus:border-[#D5B263]"
                >
                  {BOX_EDITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="past-draw-date"
                  className="block text-[11px] font-medium text-[#C8BEB7]"
                >
                  Fecha del sorteo
                </label>
                <input
                  id="past-draw-date"
                  type="text"
                  required
                  minLength={PAST_DATE_MIN}
                  maxLength={PAST_DATE_MAX}
                  value={drawDateLabel}
                  onChange={(e) => setDrawDateLabel(e.target.value)}
                  placeholder="Ej. 14 de noviembre de 2026"
                  className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="past-prize-name"
                className="block text-[11px] font-medium text-[#C8BEB7]"
              >
                Premio sorteado
              </label>
              <input
                id="past-prize-name"
                type="text"
                required
                minLength={PAST_PRIZE_MIN}
                maxLength={PAST_PRIZE_MAX}
                value={prizeName}
                onChange={(e) => setPrizeName(e.target.value)}
                placeholder="Ej. Caja Miss L'BEL Parfum (Edición Mujer)"
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="past-highlight-note"
                className="block text-[11px] font-medium text-[#C8BEB7]"
              >
                Nota de entrega o dedicatoria (opcional)
              </label>
              <textarea
                id="past-highlight-note"
                rows={2}
                maxLength={PAST_NOTE_MAX}
                value={highlightNote}
                onChange={(e) => setHighlightNote(e.target.value)}
                placeholder="Ej. Entregada en Miraflores, Lima · Regalo sorpresa de aniversario."
                className="w-full rounded-xl bg-[#0B0A0C] border border-white/15 px-3.5 py-2.5 text-sm text-[#F7F1E8] placeholder:text-[#B2A69E]/50 focus:outline-none focus:border-[#D5B263]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full champagne-cta px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer whitespace-nowrap min-h-[44px]"
          >
            {editingId ? (
              <>
                <Save className="w-4 h-4 shrink-0" />
                <span>{saving ? 'Guardando cambios...' : 'Actualizar edición archivada'}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 shrink-0" />
                <span>{saving ? 'Archivando...' : 'Publicar en Sorteos Pasados'}</span>
              </>
            )}
          </button>
        </form>

        {/* Archived Editions List */}
        <div className="lg:col-span-7 bg-[#141115] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#F7F1E8]">
                Archivo histórico de NIMIA GIFT BOX ({pastRaffles.length})
              </h3>
              <p className="text-xs text-[#B2A69E]">
                Ordenado de la edición más reciente a la más antigua. Reiniciar una edición activa
                nunca borra este archivo.
              </p>
            </div>
          </div>

          {pastRaffles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 px-5 py-8 text-center space-y-2">
              <p className="text-sm font-medium text-[#F7F1E8]">
                Aún no hay ediciones registradas en el archivo histórico
              </p>
              <p className="text-xs text-[#B2A69E] max-w-md mx-auto">
                Usa el formulario de la izquierda para registrar ganadores anteriores o archiva
                automáticamente el ganador cuando concluya la ruleta en vivo.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-[540px] overflow-y-auto pr-1">
              {pastRaffles.map((item) => {
                const isConfirmingDelete = confirmDeleteId === item.id;
                const isBeingEdited = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`py-4 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isBeingEdited ? 'bg-[#1D171B] -mx-3 px-3 rounded-xl' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-16 h-16 rounded-xl bg-[#0B0A0C] border border-[#D5B263]/25 p-1.5 flex items-center justify-center shrink-0">
                        <ImageWithFallback
                          src={
                            item.boxEdition === 'hombre' ? BOX_HOMBRE_ABIERTA : BOX_MUJER_ABIERTA
                          }
                          alt={item.prizeName}
                          fallbackTitle={item.editionTitle}
                          className="w-full h-full object-contain"
                        />
                      </div>

                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-mono tabular-nums text-[#E8CE8E]">
                          Edición #{String(item.editionOrder).padStart(2, '0')} · Espacio{' '}
                          {formatSlotCode(item.winnerSlotNumber)} · {item.drawDateLabel}
                        </p>
                        <p className="text-sm font-semibold text-[#F7F1E8] truncate">
                          {item.winnerDisplayName}{' '}
                          <span className="text-xs font-normal text-[#B2A69E]">
                            · {item.editionTitle}
                          </span>
                        </p>
                        <p className="text-xs text-[#D8CFC8]">{item.prizeName}</p>
                        {item.highlightNote && (
                          <p className="text-xs text-[#B2A69E] leading-relaxed">
                            {item.highlightNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {!isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            className="px-3 py-1.5 rounded-lg text-xs text-[#E8CE8E] hover:text-[#F7F1E8] border border-[#D5B263]/35 hover:border-[#D5B263] transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="px-3 py-1.5 rounded-lg text-xs text-[#B2A69E] hover:text-rose-300 border border-white/10 hover:border-rose-500/40 transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </>
                      ) : (
                        <div className="flex items-center gap-1.5 bg-[#231216] border border-rose-500/40 rounded-lg px-2.5 py-1">
                          <span className="text-[11px] text-rose-200 whitespace-nowrap">
                            ¿Eliminar?
                          </span>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDelete(item)}
                            className="px-2 py-0.5 rounded bg-rose-700 text-white text-[11px] font-semibold hover:bg-rose-600 cursor-pointer whitespace-nowrap"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 text-[11px] text-[#B2A69E] hover:text-[#F7F1E8] cursor-pointer whitespace-nowrap"
                          >
                            No
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
