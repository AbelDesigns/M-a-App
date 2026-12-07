import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Calendar, SlidersHorizontal, X } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from 'motion/react';
import miaWritingImg from '../illustrations/mia-writing.png';
import {
  DisplayCurrency,
  ExchangeRateSource,
  Expense,
  LiveRatesSnapshot,
} from '../types/budget';
import {
  convertBsToUsd,
  convertChargedUsdToBaseUsd,
  formatBs,
  formatBsRaw,
  formatDateShortEs,
  formatMoney,
  formatRateEs,
  isValidDateKey,
  roundMoney,
  shiftDateKey,
  validateExpenseInput,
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

interface AddExpenseSheetProps {
  open: boolean;
  todayDate: string;
  exchangeRate?: number;
  exchangeRateSource?: ExchangeRateSource;
  liveRates?: LiveRatesSnapshot | null;
  defaultCurrency?: DisplayCurrency;
  onOpenRateModal?: () => void;
  onClose: () => void;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
}

type ChargeRateMode = 'same' | ExchangeRateSource;

const QUICK_AMOUNTS_USD = [2, 5, 10, 20];
const QUICK_DESCRIPTIONS = ['Café', 'Comida', 'Pasaje', 'Mercado', 'Gusto', 'Servicio'];

function getQuickBsAmounts(rate: number): number[] {
  if (!Number.isFinite(rate) || rate <= 0) {
    return [500, 1000, 2000, 5000];
  }
  const step = rate >= 400 ? 500 : rate >= 100 ? 100 : 50;
  const multipliers = [1, 2, 5, 10];
  const values = multipliers.map((m) =>
    Math.max(step, Math.round((rate * m) / step) * step)
  );
  return Array.from(new Set(values));
}

export const AddExpenseSheet: React.FC<AddExpenseSheetProps> = ({
  open,
  todayDate,
  exchangeRate = 0,
  exchangeRateSource = 'custom',
  liveRates = null,
  defaultCurrency = 'usd',
  onOpenRateModal,
  onClose,
  onAddExpense,
}) => {
  const prefersReduced = useReducedMotion();
  const [currency, setCurrency] = useState<DisplayCurrency>('usd');
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [dateMode, setDateMode] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [customDate, setCustomDate] = useState(todayDate);

  // Per-expense charge rate (NEVER mutates the user's global base/savings rate)
  const [chargeRateOpen, setChargeRateOpen] = useState(false);
  const [chargeRateMode, setChargeRateMode] = useState<ChargeRateMode>('same');
  const [customChargeRateDraft, setCustomChargeRateDraft] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [scribbleTick, setScribbleTick] = useState(0);
  const dragControls = useDragControls();

  const yesterdayDate = useMemo(() => shiftDateKey(todayDate, -1), [todayDate]);
  const selectedDate =
    dateMode === 'today'
      ? todayDate
      : dateMode === 'yesterday'
        ? yesterdayDate
        : isValidDateKey(customDate)
          ? customDate
          : todayDate;

  const triggerScribble = () => {
    setScribbleTick((t) => t + 1);
  };

  // The user's own base rate (used to keep their Bs. balance & savings persistent)
  const baseSource: ExchangeRateSource = useMemo(() => {
    if (exchangeRate > 0) return exchangeRateSource;
    if (liveRates?.bcv) return 'bcv';
    if (liveRates?.binance) return 'binance';
    return 'custom';
  }, [exchangeRate, exchangeRateSource, liveRates]);

  const baseRate = useMemo(() => {
    if (exchangeRate > 0) return exchangeRate;
    return liveRates?.bcv ?? liveRates?.binance ?? 0;
  }, [exchangeRate, liveRates]);

  useEffect(() => {
    if (open) {
      setAmountInput('');
      setDescription('');
      setDateMode('today');
      setDatePickerOpen(false);
      setCustomDate(todayDate);
      setChargeRateOpen(false);
      setChargeRateMode('same');
      setCustomChargeRateDraft('');
      setError(null);
      setCurrency(defaultCurrency === 'bs' && baseRate > 0 ? 'bs' : 'usd');
    }
  }, [open, defaultCurrency, baseRate, todayDate]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const quickBsAmounts = useMemo(
    () => getQuickBsAmounts(baseRate),
    [baseRate]
  );

  const effectiveChargeRate = useMemo(() => {
    if (chargeRateMode === 'same') return baseRate;
    if (chargeRateMode === 'custom') {
      const n = Number(customChargeRateDraft.trim().replace(',', '.'));
      return Number.isFinite(n) && n > 0 ? roundMoney(n) : 0;
    }
    return getRateForSource(chargeRateMode, liveRates, 0);
  }, [chargeRateMode, customChargeRateDraft, liveRates, baseRate]);

  const isCrossRateActive =
    currency === 'usd' &&
    chargeRateMode !== 'same' &&
    baseRate > 0 &&
    effectiveChargeRate > 0;

  const typed = Number(amountInput.trim().replace(',', '.'));
  const validTyped = Number.isFinite(typed) && typed > 0 ? typed : 0;

  const crossRatePreview = useMemo(() => {
    if (!isCrossRateActive || validTyped <= 0) return null;
    return convertChargedUsdToBaseUsd(validTyped, effectiveChargeRate, baseRate);
  }, [isCrossRateActive, validTyped, effectiveChargeRate, baseRate]);

  const usdToBsPreview =
    currency === 'usd' && !isCrossRateActive && validTyped > 0 && baseRate > 0
      ? formatBs(validTyped, baseRate)
      : null;

  const bsToUsdPreview =
    currency === 'bs' && validTyped > 0 && baseRate > 0
      ? convertBsToUsd(validTyped, baseRate)
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateExpenseInput(description, amountInput);
    if (!check.valid) {
      setError(check.error || 'Revisa los datos para guardar.');
      return;
    }

    const numeric = roundMoney(Number(amountInput.trim().replace(',', '.')));
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const expenseTime = selectedDate === todayDate ? `${hh}:${mm}` : '12:00';

    if (currency === 'bs') {
      if (baseRate <= 0) {
        setError('Define primero la tasa de tu dinero para descontar gastos en Bs.');
        return;
      }
      const usdConverted = convertBsToUsd(numeric, baseRate);
      if (usdConverted < 0.01) {
        setError('Ese monto en bolívares es demasiado pequeño al convertirlo a dólares.');
        return;
      }

      onAddExpense({
        date: selectedDate,
        time: expenseTime,
        description: description.trim(),
        amount: usdConverted,
        amountBs: numeric,
        rateUsed: baseRate,
        rateSource: baseSource,
      });
      onClose();
      return;
    }

    // USD expense billed at a different merchant rate (e.g. user earns BCV, billed at Euro or Binance)
    if (chargeRateMode !== 'same') {
      if (baseRate <= 0) {
        setError('Define primero tu tasa base para calcular la diferencia de tasa.');
        return;
      }
      if (effectiveChargeRate <= 0) {
        setError('Elige o escribe la tasa a la que te cobraron este gasto.');
        return;
      }
      const { amountUsdBase, amountBs } = convertChargedUsdToBaseUsd(
        numeric,
        effectiveChargeRate,
        baseRate
      );
      if (amountUsdBase < 0.01) {
        setError('El monto convertido es demasiado pequeño para registrarse.');
        return;
      }
      onAddExpense({
        date: selectedDate,
        time: expenseTime,
        description: description.trim(),
        amount: amountUsdBase,
        amountBs,
        rateUsed: effectiveChargeRate,
        rateSource: chargeRateMode,
      });
      onClose();
      return;
    }

    onAddExpense({
      date: selectedDate,
      time: expenseTime,
      description: description.trim(),
      amount: numeric,
    });
    onClose();
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 480) {
      onClose();
    }
  };

  const merchantRatePills: Array<{
    source: Exclude<ExchangeRateSource, 'custom'>;
    label: string;
    value: number | null;
  }> = [
    { source: 'bcv', label: 'BCV', value: liveRates?.bcv ?? null },
    { source: 'bcv_euro', label: 'Euro', value: liveRates?.bcvEuro ?? null },
    { source: 'binance', label: 'Binance', value: liveRates?.binance ?? null },
  ];

  const baseSourceLabel = RATE_SOURCE_SHORT_LABELS[baseSource];
  const chargeSourceLabel =
    chargeRateMode === 'same'
      ? baseSourceLabel
      : RATE_SOURCE_SHORT_LABELS[chargeRateMode];

  const ctaLabel = (() => {
    if (currency === 'bs' && bsToUsdPreview && bsToUsdPreview > 0) {
      return `Guardar gasto (-${formatMoney(bsToUsdPreview)})`;
    }
    if (crossRatePreview && crossRatePreview.amountUsdBase > 0) {
      return `Guardar gasto (-${formatMoney(crossRatePreview.amountUsdBase)})`;
    }
    return 'Guardar gasto';
  })();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="add-expense-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_FLUID }}
          onClick={onClose}
          className="fixed sm:absolute inset-0 z-50 flex items-end justify-center bg-[#230E24]/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-expense-sheet-title"
        >
          <motion.div
            key="add-expense-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.22, ease: EASE_FLUID } }}
            transition={SPRING_SMOOTH}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.5 }}
            onDragEnd={handleDragEnd}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto bg-white dark:bg-[#211A24] rounded-t-[32px] px-5 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] space-y-5 border-t border-[#EFE4EE] dark:border-[#362B3C] shadow-2xl"
          >
            {/* Android Bottom Sheet Drag Handle */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="py-1 -mt-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div
                aria-hidden="true"
                className="w-10 h-1.5 rounded-full bg-[#E3D6E2] dark:bg-[#43354A] mx-auto"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <motion.img
                  key={`mia-writing-${scribbleTick}`}
                  src={miaWritingImg}
                  alt=""
                  aria-hidden="true"
                  onClick={triggerScribble}
                  initial={
                    prefersReduced
                      ? false
                      : scribbleTick === 0
                        ? { opacity: 0, scale: 0.85, rotate: -6 }
                        : { rotate: 0, scale: 1 }
                  }
                  animate={
                    prefersReduced
                      ? { opacity: 1 }
                      : {
                          opacity: 1,
                          scale: 1,
                          rotate: [0, -7, 4, -2, 0],
                          x: [0, 1.5, -1, 0],
                        }
                  }
                  whileTap={prefersReduced ? undefined : { scale: 0.9, rotate: -10 }}
                  transition={{
                    opacity: { duration: 0.2, ease: EASE_FLUID },
                    scale: SPRING_SNAPPY,
                    rotate: { duration: 0.45, ease: 'easeInOut' },
                    x: { duration: 0.45, ease: 'easeInOut' },
                  }}
                  className="w-14 h-14 object-contain shrink-0 select-none cursor-pointer"
                />
                <div className="min-w-0">
                  <h2
                    id="add-expense-sheet-title"
                    className="font-display text-xl font-bold leading-tight text-[#350D36] dark:text-[#F6EFF6]"
                  >
                    Anotar gasto
                  </h2>
                  <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC]">
                    En dólares o bolívares, en segundos
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                onClick={onClose}
                whileHover={{ scale: 1.06 }}
                whileTap={TAP_ICON}
                transition={SPRING_SNAPPY}
                aria-label="Cerrar ventana de anotar gasto"
                className="w-10 h-10 rounded-full bg-[#F7F1F6] hover:bg-[#EFE4EE] dark:bg-[#2D2432] dark:hover:bg-[#382D3F] text-[#6B546C] dark:text-[#C5B4C6] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* Step 1: Amount with $ | Bs. Currency Toggle */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="sheet-amount-input"
                    className="block text-sm font-medium text-[#6B546C] dark:text-[#C5B4C6]"
                  >
                    ¿Cuánto gastaste?
                  </label>

                  <div
                    role="group"
                    aria-label="Moneda del gasto"
                    className="inline-flex items-center p-0.5 rounded-full bg-[#FAF0FA] dark:bg-[#2D2232]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCurrency('usd');
                        setAmountInput('');
                        setError(null);
                      }}
                      aria-pressed={currency === 'usd'}
                      className={`relative min-h-[30px] px-3 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                        currency === 'usd'
                          ? 'text-white dark:text-[#350D36]'
                          : 'text-[#6B546C] dark:text-[#C5B4C6]'
                      }`}
                    >
                      {currency === 'usd' && (
                        <motion.span
                          layoutId="sheet-currency-pill"
                          transition={SPRING_SNAPPY}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                        />
                      )}
                      <span className="relative z-10">$</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrency('bs');
                        setAmountInput('');
                        setChargeRateOpen(false);
                        setChargeRateMode('same');
                        setError(null);
                      }}
                      aria-pressed={currency === 'bs'}
                      className={`relative min-h-[30px] px-3 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                        currency === 'bs'
                          ? 'text-white dark:text-[#350D36]'
                          : 'text-[#6B546C] dark:text-[#C5B4C6]'
                      }`}
                    >
                      {currency === 'bs' && (
                        <motion.span
                          layoutId="sheet-currency-pill"
                          transition={SPRING_SNAPPY}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                        />
                      )}
                      <span className="relative z-10">Bs.</span>
                    </button>
                  </div>
                </div>

                {/* Quick Amount Chips */}
                <div className="flex flex-wrap items-center gap-2">
                  {(currency === 'usd' ? QUICK_AMOUNTS_USD : quickBsAmounts).map(
                    (amt) => {
                      const active = Number(amountInput.replace(',', '.')) === amt;
                      return (
                        <motion.button
                          key={`${currency}-${amt}`}
                          type="button"
                          whileHover={{ scale: 1.04 }}
                          whileTap={TAP_SCALE}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            setAmountInput(String(amt));
                            setError(null);
                            triggerScribble();
                          }}
                          className={`relative min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                            active
                              ? 'text-[#350D36]'
                              : 'bg-[#FBEFFA] text-[#59345A] hover:bg-[#F7DDF6] dark:bg-[#2E2233] dark:text-[#DFCAE0] dark:hover:bg-[#392A40]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="sheet-quick-amount-pill"
                              transition={SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-full bg-[#F5A8F1]"
                            />
                          )}
                          <span className="relative z-10">
                            {currency === 'usd'
                              ? `$${amt}`
                              : `Bs. ${amt.toLocaleString('es-VE')}`}
                          </span>
                        </motion.button>
                      );
                    }
                  )}
                </div>

                <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus-within:border-[#E79CE4] dark:focus-within:border-[#B66AB4] transition-colors">
                  <span className="font-display text-2xl font-bold text-[#8E6F8F] dark:text-[#9F88A0]">
                    {currency === 'usd' ? '$' : 'Bs.'}
                  </span>
                  <input
                    id="sheet-amount-input"
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setError(null);
                    }}
                    placeholder="0.00"
                    autoFocus
                    className="w-full min-h-[44px] bg-transparent font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#C8B8C8] dark:placeholder:text-[#564559] focus:outline-none"
                  />
                </div>

                {/* Bs. mode: Always deducts strictly against user's base rate so Bs. balance stays exact */}
                <CollapsiblePanel open={currency === 'bs'}>
                  <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#59345A] dark:text-[#DECADE]">
                        Tu tasa base ({baseSourceLabel})
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {baseRate > 0 && (
                          <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                            Bs. {formatRateEs(baseRate)}
                          </span>
                        )}
                        {onOpenRateModal && (
                          <button
                            type="button"
                            onClick={onOpenRateModal}
                            className="text-[11px] font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline cursor-pointer"
                          >
                            {baseRate > 0 ? 'Cambiar' : 'Elegir tasa'}
                          </button>
                        )}
                      </div>
                    </div>

                    {bsToUsdPreview !== null && bsToUsdPreview > 0 ? (
                      <p
                        data-testid="sheet-usd-preview"
                        className="text-xs font-bold tabular-nums text-[#350D36] dark:text-[#FDF7FD]"
                      >
                        Se descontarán{' '}
                        <span className="text-[#8E388B] dark:text-[#F5A8F1]">
                          {formatMoney(bsToUsdPreview)}
                        </span>{' '}
                        de tu saldo (sin cambiar la tasa de tu ahorro).
                      </p>
                    ) : baseRate <= 0 ? (
                      <p className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]">
                        Elige primero tu tasa base para calcular el descuento en $.
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC]">
                        Tus bolívares siempre se descuentan exactos usando tu tasa {baseSourceLabel}.
                      </p>
                    )}
                  </div>
                </CollapsiblePanel>

                {/* USD mode: Optional per-expense charge rate (e.g. earn BCV, charged at Euro or Binance) */}
                {currency === 'usd' && baseRate > 0 && (
                  <div className="space-y-2 pt-0.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      {usdToBsPreview ? (
                        <p
                          data-testid="sheet-bs-preview"
                          className="text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6]"
                        >
                          ≈ {usdToBsPreview} ({baseSourceLabel})
                        </p>
                      ) : chargeRateMode !== 'same' && effectiveChargeRate > 0 ? (
                        <p className="text-xs font-semibold tabular-nums text-[#8E388B] dark:text-[#F5A8F1]">
                          Cobrado a {chargeSourceLabel} (Bs. {formatRateEs(effectiveChargeRate)})
                        </p>
                      ) : (
                        <span className="text-[11px] text-[#836A84] dark:text-[#A38FA4]">
                          A tu tasa {baseSourceLabel} o en $ efectivo
                        </span>
                      )}

                      <motion.button
                        type="button"
                        whileTap={TAP_SCALE}
                        onClick={() => setChargeRateOpen((o) => !o)}
                        aria-expanded={chargeRateOpen}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline whitespace-nowrap cursor-pointer shrink-0"
                      >
                        <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {chargeRateOpen
                            ? 'Listo'
                            : chargeRateMode !== 'same'
                              ? 'Cambiar tasa'
                              : '¿Otra tasa?'}
                        </span>
                      </motion.button>
                    </div>

                    <CollapsiblePanel open={chargeRateOpen || chargeRateMode !== 'same'}>
                      <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3 space-y-2.5">
                        {chargeRateOpen && (
                          <>
                            <p className="text-[11px] font-medium text-[#59345A] dark:text-[#DECADE]">
                              ¿A qué tasa te cobró el comercio este gasto? (solo aplica a este gasto, no cambia tu ahorro)
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <motion.button
                                type="button"
                                whileTap={TAP_SCALE}
                                transition={SPRING_SNAPPY}
                                onClick={() => {
                                  setChargeRateMode('same');
                                  setError(null);
                                }}
                                className={`min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                                  chargeRateMode === 'same'
                                    ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                                    : 'bg-white hover:bg-[#FAF0FA] dark:bg-[#1E1622] text-[#59345A] dark:text-[#DFCAE0]'
                                }`}
                              >
                                Mi tasa ({baseSourceLabel})
                              </motion.button>

                              {merchantRatePills.map((pill) => {
                                const isSelected =
                                  chargeRateMode === pill.source && Boolean(pill.value);
                                return (
                                  <motion.button
                                    key={pill.source}
                                    type="button"
                                    disabled={!pill.value}
                                    whileTap={pill.value ? TAP_SCALE : undefined}
                                    transition={SPRING_SNAPPY}
                                    onClick={() => {
                                      setChargeRateMode(pill.source);
                                      setError(null);
                                    }}
                                    className={`min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                                      !pill.value
                                        ? 'opacity-45 cursor-not-allowed bg-white/60 dark:bg-[#1E1622] text-[#8C778D]'
                                        : isSelected
                                          ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36] cursor-pointer'
                                          : 'bg-white hover:bg-[#FAF0FA] dark:bg-[#1E1622] dark:hover:bg-[#34263A] text-[#59345A] dark:text-[#DFCAE0] cursor-pointer'
                                    }`}
                                  >
                                    {pill.label}
                                  </motion.button>
                                );
                              })}

                              <motion.button
                                type="button"
                                whileTap={TAP_SCALE}
                                transition={SPRING_SNAPPY}
                                onClick={() => {
                                  setChargeRateMode('custom');
                                  setError(null);
                                }}
                                className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                                  chargeRateMode === 'custom'
                                    ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                                    : 'bg-white hover:bg-[#FAF0FA] dark:bg-[#1E1622] text-[#6B336A] dark:text-[#F2A8EE]'
                                }`}
                              >
                                <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                                <span>Otra</span>
                              </motion.button>
                            </div>

                            <CollapsiblePanel open={chargeRateMode === 'custom'}>
                              <div className="flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#EE9AF0]">
                                <span className="text-xs font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                                  Bs.
                                </span>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={customChargeRateDraft}
                                  onChange={(e) => {
                                    setCustomChargeRateDraft(e.target.value);
                                    setError(null);
                                  }}
                                  placeholder="Tasa de este cobro (ej: 115)"
                                  aria-label="Tasa personalizada de este gasto"
                                  className="w-full bg-transparent text-xs font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:font-normal placeholder:text-[#A491A5] focus:outline-none"
                                />
                              </div>
                            </CollapsiblePanel>
                          </>
                        )}

                        {crossRatePreview && (
                          <div
                            data-testid="sheet-cross-rate-preview"
                            className="text-xs tabular-nums space-y-0.5 text-[#350D36] dark:text-[#FDF7FD]"
                          >
                            <p className="text-[11px] text-[#6B546C] dark:text-[#C5B4C6]">
                              {formatMoney(validTyped)} a tasa {chargeSourceLabel} (Bs.{' '}
                              {formatRateEs(effectiveChargeRate)}) ={' '}
                              <strong className="text-[#350D36] dark:text-white">
                                {formatBsRaw(crossRatePreview.amountBs)}
                              </strong>
                            </p>
                            <p className="font-bold">
                              Se descuentan{' '}
                              <span className="text-[#8E388B] dark:text-[#F5A8F1]">
                                {formatMoney(crossRatePreview.amountUsdBase)}
                              </span>{' '}
                              de tu saldo ({baseSourceLabel})
                            </p>
                          </div>
                        )}
                      </div>
                    </CollapsiblePanel>
                  </div>
                )}
              </div>

              {/* Step 2: Expense Name with 1-tap quick chips */}
              <div className="space-y-2.5">
                <label
                  htmlFor="sheet-desc-input"
                  className="block text-sm font-medium text-[#6B546C] dark:text-[#C5B4C6]"
                >
                  ¿En qué gastaste?
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_DESCRIPTIONS.map((item) => {
                    const active =
                      description.trim().toLowerCase() === item.toLowerCase();
                    return (
                      <motion.button
                        key={item}
                        type="button"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          setDescription(item);
                          setError(null);
                          triggerScribble();
                        }}
                        className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                            : 'bg-[#FAF0FA] text-[#59345A] hover:bg-[#F5E0F5] dark:bg-[#2E2233] dark:text-[#DFCAE0] dark:hover:bg-[#3A2B41]'
                        }`}
                      >
                        {item}
                      </motion.button>
                    );
                  })}
                </div>

                <input
                  id="sheet-desc-input"
                  type="text"
                  enterKeyHint="done"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setError(null);
                  }}
                  placeholder="O escribe otro (ej: panadería, farmacia)"
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus:border-[#E79CE4] dark:focus:border-[#B66AB4] text-base text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5] transition-colors"
                />
              </div>

              {/* Step 3: Discreet optional date toggle (defaults silently to Today) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A617B] dark:text-[#BBA7BC]">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Fecha:{' '}
                      <strong className="font-semibold text-[#350D36] dark:text-[#F6EFF6]">
                        {dateMode === 'today'
                          ? 'Hoy'
                          : dateMode === 'yesterday'
                            ? 'Ayer'
                            : formatDateShortEs(selectedDate)}
                      </strong>
                    </span>
                  </span>
                  <motion.button
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => setDatePickerOpen((o) => !o)}
                    aria-expanded={datePickerOpen}
                    className="text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline cursor-pointer"
                  >
                    {datePickerOpen ? 'Listo' : 'Cambiar fecha'}
                  </motion.button>
                </div>

                <CollapsiblePanel open={datePickerOpen}>
                  <div className="space-y-2 pt-0.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'today', label: 'Hoy' },
                          { id: 'yesterday', label: 'Ayer' },
                          { id: 'custom', label: 'Otra fecha' },
                        ] as const
                      ).map((opt) => {
                        const active = dateMode === opt.id;
                        return (
                          <motion.button
                            key={opt.id}
                            type="button"
                            whileTap={TAP_SCALE}
                            transition={SPRING_SNAPPY}
                            onClick={() => {
                              setDateMode(opt.id);
                              if (opt.id === 'custom' && customDate === todayDate) {
                                setCustomDate(yesterdayDate);
                              }
                            }}
                            className={`min-h-[34px] px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                                : 'bg-[#FAF0FA] hover:bg-[#F5E0F5] text-[#59345A] dark:bg-[#2E2233] dark:text-[#DFCAE0]'
                            }`}
                          >
                            {opt.label}
                          </motion.button>
                        );
                      })}
                    </div>

                    <CollapsiblePanel open={dateMode === 'custom'}>
                      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] px-3.5 py-2">
                        <label
                          htmlFor="sheet-custom-date"
                          className="text-xs font-medium text-[#7A617B] dark:text-[#BBA7BC]"
                        >
                          Elige el día ({formatDateShortEs(selectedDate)})
                        </label>
                        <input
                          id="sheet-custom-date"
                          type="date"
                          max={todayDate}
                          value={customDate}
                          onChange={(e) => {
                            if (e.target.value) setCustomDate(e.target.value);
                          }}
                          className="bg-transparent text-xs font-bold text-[#350D36] dark:text-[#F6EFF6] focus:outline-none"
                        />
                      </div>
                    </CollapsiblePanel>
                  </div>
                </CollapsiblePanel>
              </div>

              <FeedbackBanner
                message={error}
                role="alert"
                className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
              />

              <motion.button
                type="submit"
                whileHover={{ scale: 1.01 }}
                whileTap={TAP_SUBTLE}
                transition={SPRING_SNAPPY}
                className="w-full min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-base font-bold transition-colors cursor-pointer"
              >
                {ctaLabel}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
