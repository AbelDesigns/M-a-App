import React, { useEffect, useState } from 'react';
import { Calendar, Check, Pencil, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MonthRolloverSummary } from '../types/budget';
import { formatMoney, roundMoney } from '../utils/budget';
import { MiaMascot } from './MiaMascot';
import {
  AnimatedMoney,
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TAP_SCALE,
  TAP_SUBTLE,
} from './MotionPrimitives';

interface NewMonthModalProps {
  open: boolean;
  userName: string;
  summary: MonthRolloverSummary | null;
  currentTotalMoney: number;
  currentSavingsTarget: number;
  onConfirm: (options: {
    rollLeftoverToSavings: boolean;
    nextTotalMoney: number;
    nextSavingsTarget: number;
  }) => void;
}

export const NewMonthModal: React.FC<NewMonthModalProps> = ({
  open,
  userName,
  summary,
  currentTotalMoney,
  currentSavingsTarget,
  onConfirm,
}) => {
  const [rollLeftover, setRollLeftover] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [moneyDraft, setMoneyDraft] = useState(String(currentTotalMoney));
  const [savingsDraft, setSavingsDraft] = useState(String(currentSavingsTarget));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRollLeftover(false);
      setEditingBudget(false);
      setMoneyDraft(String(currentTotalMoney));
      setSavingsDraft(String(currentSavingsTarget));
      setError(null);
    }
  }, [open, currentTotalMoney, currentSavingsTarget]);

  const parsedTotal = Number(moneyDraft.trim().replace(',', '.'));
  const parsedSavings = Number(savingsDraft.trim().replace(',', '.'));
  const previewTotal =
    Number.isFinite(parsedTotal) && parsedTotal > 0
      ? roundMoney(parsedTotal)
      : currentTotalMoney;
  const previewSavings =
    Number.isFinite(parsedSavings) && parsedSavings >= 0
      ? roundMoney(Math.min(parsedSavings, previewTotal))
      : currentSavingsTarget;

  const cleanName = userName.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setError('Escribe un ingreso mayor a cero.');
      return;
    }
    if (
      !Number.isFinite(parsedSavings) ||
      parsedSavings < 0 ||
      parsedSavings > parsedTotal
    ) {
      setError('Tu ahorro debe estar entre $0 y tus ingresos del mes.');
      return;
    }
    setError(null);
    onConfirm({
      rollLeftoverToSavings: rollLeftover,
      nextTotalMoney: roundMoney(parsedTotal),
      nextSavingsTarget: roundMoney(parsedSavings),
    });
  };

  return (
    <AnimatePresence>
      {open && summary && (
        <motion.div
          key="new-month-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-month-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_FLUID }}
          className="fixed sm:absolute inset-0 z-[55] flex items-end sm:items-center justify-center bg-[#230E24]/50 backdrop-blur-[2px] p-3 sm:p-5"
        >
          <motion.form
            key="new-month-card"
            onSubmit={handleSubmit}
            noValidate
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 24,
              scale: 0.97,
              transition: { duration: 0.18, ease: EASE_FLUID },
            }}
            transition={SPRING_SMOOTH}
            className="w-full max-w-[398px] max-h-[88vh] overflow-y-auto bg-white dark:bg-[#211A24] rounded-[30px] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] border border-[#EFE4EE] dark:border-[#3A2E42] shadow-2xl space-y-4"
          >
            {/* Header badge + Mascot */}
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FCE8FB] dark:bg-[#342038] text-[11px] font-bold text-[#8E388B] dark:text-[#F5A8F1]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Nuevo mes · {summary.nextMonthLabel}</span>
                </div>
                <h2
                  id="new-month-title"
                  className="font-display text-xl font-bold leading-snug tracking-tight text-[#350D36] dark:text-[#FDF7FD] text-balance"
                >
                  {cleanName
                    ? `¡Hola ${summary.nextMonthName}, ${cleanName}!`
                    : `¡Bienvenido ${summary.nextMonthName}!`}
                </h2>
                <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC]">
                  Tu historial de {summary.previousMonthName} queda guardado en Resumen.
                </p>
              </div>
              <MiaMascot
                variant="celebrating"
                className="w-20 h-20 shrink-0"
              />
            </div>

            {/* Previous Month Recap */}
            <div className="rounded-[22px] bg-[#FCF2FB] dark:bg-[#2B1F2E] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#59345A] dark:text-[#DECADE]">
                <span>Ahorro apartado en {summary.previousMonthName}</span>
                <strong className="font-display text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                  +{formatMoney(summary.previousSavingsTarget)}
                </strong>
              </div>
              <div className="flex items-center justify-between text-xs text-[#59345A] dark:text-[#DECADE]">
                <span>Gastado en {summary.previousMonthName}</span>
                <strong className="tabular-nums text-[#350D36] dark:text-white">
                  {formatMoney(summary.previousSpent)}
                </strong>
              </div>

              {summary.previousLeftover > 0 && (
                <div className="pt-2 border-t border-[#EED3EC] dark:border-[#3E2D43] space-y-2">
                  <motion.button
                    type="button"
                    whileTap={TAP_SCALE}
                    transition={SPRING_SNAPPY}
                    onClick={() => setRollLeftover((v) => !v)}
                    aria-pressed={rollLeftover}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer transition-colors ${
                      rollLeftover
                        ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                        : 'bg-white/90 hover:bg-white dark:bg-[#1E1622] text-[#59345A] dark:text-[#DFCAE0]'
                    }`}
                  >
                    <span className="text-left">
                      Sumar el sobrante ({formatMoney(summary.previousLeftover)}) a mi ahorro
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 border ${
                        rollLeftover
                          ? 'bg-[#F5A8F1] border-[#F5A8F1] text-[#350D36] dark:bg-[#350D36] dark:border-[#350D36] dark:text-[#F5A8F1]'
                          : 'border-[#CDB7CE] dark:border-[#4D3B52]'
                      }`}
                    >
                      {rollLeftover && (
                        <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                      )}
                    </span>
                  </motion.button>
                </div>
              )}

              <div className="pt-2 border-t border-[#EED3EC] dark:border-[#3E2D43] flex items-center justify-between text-xs">
                <span className="font-semibold text-[#59345A] dark:text-[#DECADE]">
                  Ahorro acumulado guardado
                </span>
                <strong className="font-display text-base font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                  <AnimatedMoney
                    value={
                      rollLeftover
                        ? summary.newPreviousSavingsWithLeftover
                        : summary.newPreviousSavingsBase
                    }
                  />
                </strong>
              </div>
            </div>

            {/* New Month Budget Confirmation */}
            <div className="rounded-[22px] bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EFE6EE] dark:border-[#322737] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#350D36] dark:text-[#F8F0F8]">
                  <Calendar
                    className="w-3.5 h-3.5 text-[#8E388B] dark:text-[#F5A8F1]"
                    aria-hidden="true"
                  />
                  <span>Presupuesto de {summary.nextMonthName}</span>
                </div>
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => setEditingBudget((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#8E388B] dark:text-[#F5A8F1] hover:underline cursor-pointer"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                  <span>{editingBudget ? 'Listo' : 'Cambiar'}</span>
                </motion.button>
              </div>

              <div className="flex items-center justify-between text-xs text-[#6B546C] dark:text-[#BBA7BC] tabular-nums">
                <span>
                  Ingresos:{' '}
                  <strong className="text-[#350D36] dark:text-white">
                    {formatMoney(previewTotal)}
                  </strong>
                </span>
                <span>
                  Ahorro:{' '}
                  <strong className="text-[#350D36] dark:text-[#F5A8F1]">
                    {formatMoney(previewSavings)}
                  </strong>
                </span>
              </div>

              <CollapsiblePanel open={editingBudget}>
                <div className="pt-2 grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="rollover-money-input"
                      className="block text-[11px] font-medium text-[#7A617B] dark:text-[#B9A4BA]"
                    >
                      Ingresos ($)
                    </label>
                    <input
                      id="rollover-money-input"
                      type="text"
                      inputMode="decimal"
                      value={moneyDraft}
                      onChange={(e) => {
                        setMoneyDraft(e.target.value);
                        setError(null);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#211A24] border border-[#EDE2EC] dark:border-[#3A2E40] text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="rollover-savings-input"
                      className="block text-[11px] font-medium text-[#7A617B] dark:text-[#B9A4BA]"
                    >
                      Ahorro ($)
                    </label>
                    <input
                      id="rollover-savings-input"
                      type="text"
                      inputMode="decimal"
                      value={savingsDraft}
                      onChange={(e) => {
                        setSavingsDraft(e.target.value);
                        setError(null);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#211A24] border border-[#EDE2EC] dark:border-[#3A2E40] text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6]"
                    />
                  </div>
                </div>
              </CollapsiblePanel>
            </div>

            <FeedbackBanner
              message={error}
              role="alert"
              className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-3.5 py-2.5"
            />

            <motion.button
              type="submit"
              whileHover={{ scale: 1.01 }}
              whileTap={TAP_SUBTLE}
              transition={SPRING_SNAPPY}
              className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>Empezar {summary.nextMonthName}</span>
            </motion.button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
