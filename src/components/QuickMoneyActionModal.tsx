import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, Plus, X } from 'lucide-react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { ExchangeRateSource, LiveRatesSnapshot } from '../types/budget';
import {
  convertChargedUsdToBaseUsd,
  formatBsRaw,
  formatMoney,
  formatRateEs,
  roundMoney,
} from '../utils/budget';
import {
  getRateForSource,
  RATE_SOURCE_SHORT_LABELS,
} from '../utils/exchangeRates';
import {
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  TAP_SUBTLE,
} from './MotionPrimitives';

export type QuickMoneyActionMode = 'income' | 'withdraw';

interface QuickMoneyActionModalProps {
  mode: QuickMoneyActionMode | null;
  totalSaved: number;
  baseRate?: number;
  baseRateSource?: ExchangeRateSource;
  liveRates?: LiveRatesSnapshot | null;
  onAddIncome: (amountUsd: number, savePercent: number, description?: string) => void;
  onWithdrawSavings: (amountUsd: number) => void;
  onClose: () => void;
}

const INCOME_QUICK_CHIPS = [20, 50, 100];
const INCOME_CONCEPT_CHIPS = ['Quincena', 'Bono', 'Venta', 'Freelance'];
const SAVE_PERCENT_CHIPS = [0, 10, 20, 30];

export const QuickMoneyActionModal: React.FC<QuickMoneyActionModalProps> = ({
  mode,
  totalSaved,
  baseRate = 0,
  baseRateSource = 'bcv',
  liveRates = null,
  onAddIncome,
  onWithdrawSavings,
  onClose,
}) => {
  const open = mode !== null;
  const isIncome = mode === 'income';
  const [amountDraft, setAmountDraft] = useState('');
  const [incomeNote, setIncomeNote] = useState('');
  const [savePercent, setSavePercent] = useState(20);
  const [incomeRateOpen, setIncomeRateOpen] = useState(false);
  const [incomeRateMode, setIncomeRateMode] = useState<'same' | ExchangeRateSource>('same');
  const [customIncomeRate, setCustomIncomeRate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    setAmountDraft('');
    setIncomeNote('');
    setSavePercent(20);
    setIncomeRateOpen(false);
    setIncomeRateMode('same');
    setCustomIncomeRate('');
    setError(null);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 140);
    return () => window.clearTimeout(timer);
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const parsedAmount = (() => {
    const cleaned = amountDraft.trim().replace(',', '.');
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? roundMoney(n) : 0;
  })();

  const effectiveIncomeRate = useMemo(() => {
    if (incomeRateMode === 'same') return baseRate;
    if (incomeRateMode === 'custom') {
      const n = Number(customIncomeRate.trim().replace(',', '.'));
      return Number.isFinite(n) && n > 0 ? roundMoney(n) : 0;
    }
    return getRateForSource(incomeRateMode, liveRates, 0);
  }, [incomeRateMode, customIncomeRate, liveRates, baseRate]);

  const isCrossIncome =
    isIncome && incomeRateMode !== 'same' && baseRate > 0 && effectiveIncomeRate > 0;

  const crossIncomeConversion = useMemo(() => {
    if (!isCrossIncome || parsedAmount <= 0) return null;
    return convertChargedUsdToBaseUsd(parsedAmount, effectiveIncomeRate, baseRate);
  }, [isCrossIncome, parsedAmount, effectiveIncomeRate, baseRate]);

  const effectiveIncomeUsdBase = crossIncomeConversion
    ? crossIncomeConversion.amountUsdBase
    : parsedAmount;

  const extraSavingsPreview = isIncome
    ? roundMoney((effectiveIncomeUsdBase * savePercent) / 100)
    : 0;
  const extraFreePreview = isIncome
    ? roundMoney(Math.max(0, effectiveIncomeUsdBase - extraSavingsPreview))
    : Math.min(totalSaved, parsedAmount);

  const baseSourceLabel = RATE_SOURCE_SHORT_LABELS[baseRateSource];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      setError('Escribe un monto mayor a cero.');
      return;
    }
    if (parsedAmount > 1_000_000_000) {
      setError('Ese monto parece demasiado alto. Revísalo antes de guardar.');
      return;
    }
    if (isIncome && incomeRateMode !== 'same' && effectiveIncomeRate <= 0) {
      setError('Elige o escribe la tasa en la que entró este ingreso.');
      return;
    }
    if (!isIncome && parsedAmount > totalSaved + 0.001) {
      setError(
        `Tienes ${formatMoney(totalSaved)} disponibles en ahorro para usar.`
      );
      return;
    }

    if (isIncome) {
      onAddIncome(effectiveIncomeUsdBase, savePercent, incomeNote.trim() || 'Ingreso extra');
    } else {
      onWithdrawSavings(parsedAmount);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="quick-money-action-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_FLUID }}
          className="fixed sm:absolute inset-0 z-50 flex items-end justify-center bg-[#230B24]/45 dark:bg-black/65 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-money-action-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key={`quick-money-action-sheet-${mode}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SPRING_SMOOTH}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 95 || info.velocity.y > 420) {
                onClose();
              }
            }}
            className="w-full max-w-[430px] bg-white dark:bg-[#221A26] rounded-t-[32px] px-6 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(35,11,36,0.18)] space-y-4"
          >
            {/* Drag Handle */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="py-1 -mt-1 cursor-grab active:cursor-grabbing touch-none flex justify-center"
              aria-hidden="true"
            >
              <div className="w-10 h-1.5 rounded-full bg-[#E6D6E5] dark:bg-[#3F3145]" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#FCEBF9] dark:bg-[#35213B] text-[#8E388B] dark:text-[#F5A8F1] inline-flex items-center justify-center shrink-0">
                  {isIncome ? (
                    <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    <ArrowDownLeft className="w-4 h-4 stroke-[2.4]" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <h2
                    id="quick-money-action-title"
                    className="font-display text-lg font-bold text-[#350D36] dark:text-[#F8F0F8] leading-tight"
                  >
                    {isIncome ? 'Sumar ingreso extra' : 'Usar parte del ahorro'}
                  </h2>
                  <p className="text-xs text-[#6B546C] dark:text-[#BBA7BC]">
                    {isIncome
                      ? 'Quincena, bono o venta. Se suma a tu mes.'
                      : 'Para eso está tu colchón. Sin culpas ni enredos.'}
                  </p>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={TAP_ICON}
                onClick={onClose}
                aria-label="Cerrar"
                className="w-9 h-9 rounded-full bg-[#FAF2FA] hover:bg-[#F3E2F2] dark:bg-[#2D2232] dark:hover:bg-[#3A2B41] text-[#5B3C5C] dark:text-[#E2CDE3] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Amount input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="quick-money-amount-input"
                    className="text-xs font-semibold text-[#6B546C] dark:text-[#BBA7BC]"
                  >
                    {isIncome ? '¿Cuánto entró?' : '¿Cuánto vas a usar?'}
                  </label>
                  {!isIncome && (
                    <span className="text-xs font-semibold tabular-nums text-[#8E388B] dark:text-[#F5A8F1]">
                      Disponible: {formatMoney(totalSaved)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 pb-2 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                  <span className="font-display text-2xl font-bold text-[#9C829D]">
                    $
                  </span>
                  <input
                    ref={inputRef}
                    id="quick-money-amount-input"
                    type="text"
                    inputMode="decimal"
                    value={amountDraft}
                    onChange={(e) => {
                      setAmountDraft(e.target.value);
                      setError(null);
                    }}
                    placeholder="0.00"
                    className="w-full min-h-[44px] bg-transparent font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] placeholder:text-[#C5B4C6] dark:placeholder:text-[#5B4960] focus:outline-none"
                  />
                </div>

                {/* Quick chips */}
                {isIncome ? (
                  <div className="flex items-center gap-2 pt-0.5">
                    {INCOME_QUICK_CHIPS.map((val) => (
                      <motion.button
                        key={val}
                        type="button"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          setAmountDraft(String(val));
                          setError(null);
                        }}
                        className="flex-1 min-h-[34px] rounded-full bg-[#FAF0FA] hover:bg-[#F4DFF4] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-xs font-bold tabular-nums text-[#59345A] dark:text-[#DFCAE0] cursor-pointer transition-colors"
                      >
                        +${val}
                      </motion.button>
                    ))}
                  </div>
                ) : (
                  totalSaved > 0 && (
                    <div className="flex items-center gap-2 pt-0.5">
                      {[25, 50, 100].map((pct) => {
                        const chipVal = roundMoney((totalSaved * pct) / 100);
                        if (chipVal <= 0) return null;
                        return (
                          <motion.button
                            key={pct}
                            type="button"
                            whileTap={TAP_SCALE}
                            transition={SPRING_SNAPPY}
                            onClick={() => {
                              setAmountDraft(String(chipVal));
                              setError(null);
                            }}
                            className="flex-1 min-h-[34px] rounded-full bg-[#FAF0FA] hover:bg-[#F4DFF4] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-xs font-bold tabular-nums text-[#59345A] dark:text-[#DFCAE0] cursor-pointer transition-colors"
                          >
                            {pct === 100 ? 'Todo' : `${pct}% (${formatMoney(chipVal)})`}
                          </motion.button>
                        );
                      })}
                    </div>
                  )
                )}
              </div>

              {/* Optional income concept so it reads cleanly in Resumen history */}
              {isIncome && (
                <div className="space-y-2">
                  <label
                    htmlFor="quick-income-note-input"
                    className="block text-xs font-semibold text-[#6B546C] dark:text-[#BBA7BC]"
                  >
                    Concepto{' '}
                    <span className="font-normal text-[#9B839C]">(opcional)</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {INCOME_CONCEPT_CHIPS.map((chip) => {
                      const active =
                        incomeNote.trim().toLowerCase() === chip.toLowerCase();
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setIncomeNote(chip)}
                          className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                              : 'bg-[#FAF0FA] hover:bg-[#F4DFF4] dark:bg-[#2E2233] text-[#59345A] dark:text-[#DFCAE0]'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    id="quick-income-note-input"
                    type="text"
                    maxLength={60}
                    value={incomeNote}
                    onChange={(e) => setIncomeNote(e.target.value)}
                    placeholder="Ej: Quincena, pago cliente, bono..."
                    className="w-full min-h-[40px] px-3.5 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus:border-[#E79CE4] text-sm text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#A491A5] focus:outline-none transition-colors"
                  />
                </div>
              )}

              {/* Optional income rate selector (if extra income arrived at a different rate than base) */}
              {isIncome && baseRate > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#6B546C] dark:text-[#BBA7BC]">
                      Tasa del ingreso:{' '}
                      <strong className="text-[#350D36] dark:text-[#F6EFF6]">
                        {incomeRateMode === 'same'
                          ? `Mi tasa (${baseSourceLabel})`
                          : RATE_SOURCE_SHORT_LABELS[incomeRateMode]}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIncomeRateOpen((o) => !o)}
                      className="inline-flex items-center gap-1 font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                      <span>{incomeRateOpen ? 'Listo' : '¿Otra tasa?'}</span>
                    </button>
                  </div>

                  <CollapsiblePanel open={incomeRateOpen}>
                    <div className="rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] p-2.5 space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIncomeRateMode('same')}
                          className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                            incomeRateMode === 'same'
                              ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                              : 'bg-white dark:bg-[#231B27] text-[#59345A] dark:text-[#DFCAE0]'
                          }`}
                        >
                          Mi tasa ({baseSourceLabel})
                        </button>
                        {(
                          [
                            { id: 'bcv', label: 'BCV', val: liveRates?.bcv ?? null },
                            { id: 'bcv_euro', label: 'Euro', val: liveRates?.bcvEuro ?? null },
                            { id: 'binance', label: 'Binance', val: liveRates?.binance ?? null },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!opt.val}
                            onClick={() => setIncomeRateMode(opt.id)}
                            className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold transition-colors ${
                              !opt.val
                                ? 'opacity-45 cursor-not-allowed bg-white/60 dark:bg-[#231B27] text-[#8C778D]'
                                : incomeRateMode === opt.id
                                  ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36] cursor-pointer'
                                  : 'bg-white dark:bg-[#231B27] text-[#59345A] dark:text-[#DFCAE0] cursor-pointer'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setIncomeRateMode('custom')}
                          className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                            incomeRateMode === 'custom'
                              ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                              : 'bg-white dark:bg-[#231B27] text-[#6B336A] dark:text-[#F2A8EE]'
                          }`}
                        >
                          Otra
                        </button>
                      </div>

                      <CollapsiblePanel open={incomeRateMode === 'custom'}>
                        <div className="flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-white dark:bg-[#231B27] border border-[#EDE2EC] dark:border-[#3A2E40]">
                          <span className="text-xs font-bold text-[#8E6F8F]">Bs.</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={customIncomeRate}
                            onChange={(e) => {
                              setCustomIncomeRate(e.target.value);
                              setError(null);
                            }}
                            placeholder="Ej: 130"
                            aria-label="Tasa personalizada del ingreso"
                            className="w-full bg-transparent text-xs font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] focus:outline-none"
                          />
                        </div>
                      </CollapsiblePanel>
                    </div>
                  </CollapsiblePanel>
                </div>
              )}

              {/* Savings split selector for Extra Income */}
              {isIncome && (
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[#6B546C] dark:text-[#BBA7BC]">
                    ¿Cuánto apartas al ahorro?
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {SAVE_PERCENT_CHIPS.map((pct) => {
                      const active = savePercent === pct;
                      return (
                        <motion.button
                          key={pct}
                          type="button"
                          whileTap={TAP_SCALE}
                          transition={SPRING_SNAPPY}
                          onClick={() => setSavePercent(pct)}
                          aria-pressed={active}
                          className={`relative min-h-[36px] rounded-full text-xs font-bold cursor-pointer transition-colors ${
                            active
                              ? 'text-[#350D36]'
                              : 'bg-[#FAF0FA] hover:bg-[#F5E2F5] text-[#59345A] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] dark:text-[#DFCAE0]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="extra-income-save-pill"
                              transition={SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-full bg-[#F5A8F1]"
                            />
                          )}
                          <span className="relative z-10">{pct}%</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Preview */}
              {parsedAmount > 0 && (
                <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] px-4 py-3 text-xs text-[#59345A] dark:text-[#DECADE] space-y-1 tabular-nums">
                  {crossIncomeConversion && (
                    <p className="text-[11px] text-[#7A617B] dark:text-[#C5B4C6]">
                      {formatMoney(parsedAmount)} a {RATE_SOURCE_SHORT_LABELS[incomeRateMode as ExchangeRateSource]} (Bs.{' '}
                      {formatRateEs(effectiveIncomeRate)}) = {formatBsRaw(crossIncomeConversion.amountBs)} →{' '}
                      <strong className="text-[#350D36] dark:text-white">
                        +{formatMoney(effectiveIncomeUsdBase)} ({baseSourceLabel})
                      </strong>
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    {isIncome ? (
                      <>
                        <span>
                          Libres{' '}
                          <strong className="text-[#350D36] dark:text-white">
                            +{formatMoney(extraFreePreview)}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Ahorro{' '}
                          <strong className="text-[#8E388B] dark:text-[#F5A8F1]">
                            +{formatMoney(extraSavingsPreview)}
                          </strong>
                        </span>
                      </>
                    ) : (
                      <span>
                        Pasa{' '}
                        <strong className="text-[#350D36] dark:text-white">
                          +{formatMoney(extraFreePreview)}
                        </strong>{' '}
                        a tu saldo libre. Tu ahorro queda en{' '}
                        <strong className="text-[#8E388B] dark:text-[#F5A8F1]">
                          {formatMoney(Math.max(0, roundMoney(totalSaved - extraFreePreview)))}
                        </strong>
                        .
                      </span>
                    )}
                  </div>
                </div>
              )}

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
                className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold cursor-pointer transition-colors"
              >
                {isIncome ? 'Sumar a mi mes' : 'Pasar a saldo libre'}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
