import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, SlidersHorizontal, X } from 'lucide-react';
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
  p2pEnabled?: boolean;
  editingExpense?: Expense | null;
  onOpenRateModal?: () => void;
  onClose: () => void;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
  onUpdateExpense?: (expense: Expense) => void;
}

type PaymentMode = 'usd' | 'bs' | 'usd_other_rate' | 'p2p';

const QUICK_AMOUNTS_USD = [2, 5, 10, 20];
const QUICK_AMOUNTS_P2P = [10, 20, 50, 100];
const QUICK_DESCRIPTIONS = ['Café', 'Comida', 'Pasaje', 'Mercado', 'Gusto', 'Servicio'];
const QUICK_P2P_REASONS = ['Víveres', 'Casa', 'Servicios', 'Salud', 'Pagos', 'Familia'];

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

function getDefaultOtherSource(
  baseSource: ExchangeRateSource,
  liveRates: LiveRatesSnapshot | null
): ExchangeRateSource {
  if (baseSource !== 'bcv_euro' && liveRates?.bcvEuro) return 'bcv_euro';
  if (baseSource !== 'binance' && liveRates?.binance) return 'binance';
  if (baseSource !== 'bcv' && liveRates?.bcv) return 'bcv';
  return 'custom';
}

export const AddExpenseSheet: React.FC<AddExpenseSheetProps> = ({
  open,
  todayDate,
  exchangeRate = 0,
  exchangeRateSource = 'custom',
  liveRates = null,
  defaultCurrency = 'usd',
  p2pEnabled = false,
  editingExpense = null,
  onOpenRateModal,
  onClose,
  onAddExpense,
  onUpdateExpense,
}) => {
  const isEditing = Boolean(editingExpense);
  const prefersReduced = useReducedMotion();
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('usd');
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [p2pRateInput, setP2pRateInput] = useState('');
  const [dateMode, setDateMode] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [customDate, setCustomDate] = useState(todayDate);

  // Variable rate for THIS expense only (never changes the user's fixed base/savings rate)
  const [chargeSource, setChargeSource] = useState<ExchangeRateSource>('bcv_euro');
  const [customChargeRateDraft, setCustomChargeRateDraft] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [scribbleTick, setScribbleTick] = useState(0);
  const prevOpenRef = useRef(false);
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

  // User's fixed base rate (for income & savings)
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

  // Reset/hydrate form ONLY on closed -> open transition (never reset when user updates rate while open!)
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;

    setError(null);
    setCustomChargeRateDraft('');
    setChargeSource(getDefaultOtherSource(baseSource, liveRates));

    if (editingExpense) {
      if (editingExpense.isP2P) {
        setPaymentMode('p2p');
        setAmountInput(String(editingExpense.amount));
        setDescription(
          editingExpense.p2pReason ||
            editingExpense.description.replace(/^Cambio P2P\s*·\s*/i, '')
        );
        setP2pRateInput(
          editingExpense.rateUsed
            ? String(editingExpense.rateUsed)
            : liveRates?.binance
              ? String(liveRates.binance)
              : ''
        );
      } else if (editingExpense.amountBs && editingExpense.amountBs > 0 && baseRate > 0) {
        setPaymentMode('bs');
        setAmountInput(String(editingExpense.amountBs));
        setDescription(editingExpense.description);
        setP2pRateInput(liveRates?.binance ? String(liveRates.binance) : '');
      } else {
        setPaymentMode('usd');
        setAmountInput(String(editingExpense.amount));
        setDescription(editingExpense.description);
        setP2pRateInput(liveRates?.binance ? String(liveRates.binance) : '');
      }

      if (editingExpense.date === todayDate) {
        setDateMode('today');
        setCustomDate(todayDate);
        setDatePickerOpen(false);
      } else if (editingExpense.date === yesterdayDate) {
        setDateMode('yesterday');
        setCustomDate(yesterdayDate);
        setDatePickerOpen(true);
      } else {
        setDateMode('custom');
        setCustomDate(editingExpense.date);
        setDatePickerOpen(true);
      }
      return;
    }

    setAmountInput('');
    setDescription('');
    setP2pRateInput(liveRates?.binance ? String(liveRates.binance) : '');
    setDateMode('today');
    setDatePickerOpen(false);
    setCustomDate(todayDate);
    setPaymentMode(defaultCurrency === 'bs' && baseRate > 0 ? 'bs' : 'usd');
  }, [
    open,
    editingExpense,
    defaultCurrency,
    baseRate,
    baseSource,
    liveRates,
    todayDate,
    yesterdayDate,
  ]);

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
    if (chargeSource === 'custom') {
      const n = Number(customChargeRateDraft.trim().replace(',', '.'));
      return Number.isFinite(n) && n > 0 ? roundMoney(n) : 0;
    }
    return getRateForSource(chargeSource, liveRates, 0);
  }, [chargeSource, customChargeRateDraft, liveRates]);

  const typed = Number(amountInput.trim().replace(',', '.'));
  const validTyped = Number.isFinite(typed) && typed > 0 ? typed : 0;

  const parsedP2pRate = (() => {
    const cleaned = p2pRateInput.trim().replace(',', '.');
    if (!cleaned) return liveRates?.binance ?? 0;
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? roundMoney(n) : 0;
  })();

  const p2pBsPreview =
    paymentMode === 'p2p' && validTyped > 0 && parsedP2pRate > 0
      ? roundMoney(validTyped * parsedP2pRate)
      : 0;

  const crossRatePreview = useMemo(() => {
    if (
      paymentMode !== 'usd_other_rate' ||
      validTyped <= 0 ||
      baseRate <= 0 ||
      effectiveChargeRate <= 0
    ) {
      return null;
    }
    return convertChargedUsdToBaseUsd(validTyped, effectiveChargeRate, baseRate);
  }, [paymentMode, validTyped, effectiveChargeRate, baseRate]);

  const usdToBsPreview =
    paymentMode === 'usd' && validTyped > 0 && baseRate > 0
      ? formatBs(validTyped, baseRate)
      : null;

  const bsToUsdPreview =
    paymentMode === 'bs' && validTyped > 0 && baseRate > 0
      ? convertBsToUsd(validTyped, baseRate)
      : null;

  const handleSelectPaymentMode = (next: PaymentMode) => {
    if (next === paymentMode) return;
    const switchingBetweenBsAndUsd =
      paymentMode === 'bs' || next === 'bs';
    if (switchingBetweenBsAndUsd) {
      setAmountInput('');
    }
    if (next === 'usd_other_rate') {
      // Ensure a valid default merchant rate is picked
      const currentVal =
        chargeSource === 'custom'
          ? effectiveChargeRate
          : getRateForSource(chargeSource, liveRates, 0);
      if (currentVal <= 0) {
        setChargeSource(getDefaultOtherSource(baseSource, liveRates));
      }
    }
    setPaymentMode(next);
    setError(null);
  };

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
    const expenseTime =
      editingExpense && editingExpense.date === selectedDate
        ? editingExpense.time
        : selectedDate === todayDate
          ? `${hh}:${mm}`
          : '12:00';

    const commitExpense = (payload: Omit<Expense, 'id'>) => {
      if (editingExpense && onUpdateExpense) {
        onUpdateExpense({ ...payload, id: editingExpense.id });
      } else {
        onAddExpense(payload);
      }
      onClose();
    };

    if (paymentMode === 'bs') {
      if (baseRate <= 0) {
        setError('Define primero tu tasa fija para descontar gastos en Bs.');
        return;
      }
      const usdConverted = convertBsToUsd(numeric, baseRate);
      if (usdConverted < 0.01) {
        setError('Ese monto en bolívares es demasiado pequeño al convertirlo a dólares.');
        return;
      }

      commitExpense({
        date: selectedDate,
        time: expenseTime,
        description: description.trim(),
        amount: usdConverted,
        amountBs: numeric,
        rateUsed: baseRate,
        rateSource: baseSource,
      });
      return;
    }

    if (paymentMode === 'usd_other_rate') {
      if (baseRate <= 0) {
        setError('Define primero tu tasa fija para calcular la diferencia de tasa.');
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
      commitExpense({
        date: selectedDate,
        time: expenseTime,
        description: description.trim(),
        amount: amountUsdBase,
        amountBs,
        rateUsed: effectiveChargeRate,
        rateSource: chargeSource,
      });
      return;
    }

    if (paymentMode === 'p2p') {
      const cleanReason = description.trim();
      const p2pAmountBs =
        parsedP2pRate > 0 ? roundMoney(numeric * parsedP2pRate) : undefined;
      commitExpense({
        date: selectedDate,
        time: expenseTime,
        description: `Cambio P2P · ${cleanReason}`,
        amount: numeric,
        amountBs: p2pAmountBs,
        rateUsed: parsedP2pRate > 0 ? parsedP2pRate : undefined,
        rateSource: parsedP2pRate > 0 ? 'binance' : undefined,
        isP2P: true,
        p2pReason: cleanReason,
      });
      return;
    }

    commitExpense({
      date: selectedDate,
      time: expenseTime,
      description: description.trim(),
      amount: numeric,
    });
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
  const chargeSourceLabel = RATE_SOURCE_SHORT_LABELS[chargeSource];

  const ctaLabel = (() => {
    const actionPrefix = isEditing ? 'Guardar cambios' : 'Guardar gasto';
    if (paymentMode === 'bs' && bsToUsdPreview && bsToUsdPreview > 0) {
      return `${actionPrefix} (-${formatMoney(bsToUsdPreview)})`;
    }
    if (crossRatePreview && crossRatePreview.amountUsdBase > 0) {
      return `${actionPrefix} (-${formatMoney(crossRatePreview.amountUsdBase)})`;
    }
    if (paymentMode === 'p2p' && validTyped > 0) {
      return `${isEditing ? 'Guardar cambios' : 'Registrar P2P'} (-${formatMoney(validTyped)})`;
    }
    if (paymentMode === 'usd' && validTyped > 0) {
      return `${actionPrefix} (-${formatMoney(validTyped)})`;
    }
    if (isEditing) return 'Guardar cambios';
    return paymentMode === 'p2p' ? 'Registrar cambio P2P' : 'Guardar gasto';
  })();

  const showP2pTab = p2pEnabled || Boolean(editingExpense?.isP2P);
  const modeTabs: Array<{ id: PaymentMode; label: string }> = showP2pTab
    ? [
        { id: 'usd', label: 'En $' },
        { id: 'bs', label: 'En Bs.' },
        { id: 'usd_other_rate', label: 'Otra tasa' },
        { id: 'p2p', label: 'P2P' },
      ]
    : [
        { id: 'usd', label: 'En $' },
        { id: 'bs', label: 'En Bs.' },
        { id: 'usd_other_rate', label: '$ a otra tasa' },
      ];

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
                    {isEditing ? 'Editar gasto' : 'Anotar gasto'}
                  </h2>
                  <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC]">
                    Tu saldo está en $ ({baseRate > 0 ? baseSourceLabel : 'sin tasa'})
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
              {/* Step 1: Crystal-clear payment mode selector (3 modes default; +P2P when enabled) */}
              <div className="space-y-3">
                <div
                  role="group"
                  aria-label="Cómo pagaste este gasto"
                  className={`grid gap-1 p-1 rounded-full bg-[#FAF0FA] dark:bg-[#2D2232] ${
                    showP2pTab ? 'grid-cols-4' : 'grid-cols-3'
                  }`}
                >
                  {modeTabs.map((tab) => {
                    const active = paymentMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleSelectPaymentMode(tab.id)}
                        aria-pressed={active}
                        className={`relative min-h-[34px] px-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'text-white dark:text-[#350D36]'
                            : 'text-[#6B546C] dark:text-[#C5B4C6]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sheet-payment-mode-pill"
                            transition={SPRING_SNAPPY}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Amount label + Quick Amount Chips */}
                <div className="space-y-2">
                  <label
                    htmlFor="sheet-amount-input"
                    className="block text-sm font-medium text-[#6B546C] dark:text-[#C5B4C6]"
                  >
                    {paymentMode === 'bs'
                      ? '¿Cuántos bolívares pagaste?'
                      : paymentMode === 'usd_other_rate'
                        ? '¿Cuánto cuesta en dólares?'
                        : paymentMode === 'p2p'
                          ? '¿Cuántos dólares cambiaste por P2P?'
                          : '¿Cuánto gastaste?'}
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    {(paymentMode === 'bs'
                      ? quickBsAmounts
                      : paymentMode === 'p2p'
                        ? QUICK_AMOUNTS_P2P
                        : QUICK_AMOUNTS_USD
                    ).map((amt) => {
                      const active = Number(amountInput.replace(',', '.')) === amt;
                      return (
                        <motion.button
                          key={`${paymentMode}-${amt}`}
                          type="button"
                          whileHover={{ scale: 1.04 }}
                          whileTap={TAP_SCALE}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            setAmountInput(String(amt));
                            setError(null);
                            triggerScribble();
                          }}
                          className={`relative min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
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
                            {paymentMode === 'bs'
                              ? `Bs. ${amt.toLocaleString('es-VE')}`
                              : `$${amt}`}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus-within:border-[#E79CE4] dark:focus-within:border-[#B66AB4] transition-colors">
                    <span className="font-display text-2xl font-bold text-[#8E6F8F] dark:text-[#9F88A0]">
                      {paymentMode === 'bs' ? 'Bs.' : '$'}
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
                </div>

                {/* MODE 1: Simple USD preview */}
                {paymentMode === 'usd' && usdToBsPreview && (
                  <p
                    data-testid="sheet-bs-preview"
                    className="text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6] px-1"
                  >
                    ≈ {usdToBsPreview} a tu tasa {baseSourceLabel} ({formatRateEs(baseRate)})
                  </p>
                )}

                {/* MODE 2: Direct Bs. payment breakdown */}
                <CollapsiblePanel open={paymentMode === 'bs'}>
                  <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#59345A] dark:text-[#DECADE]">
                        Se calcula con tu tasa fija ({baseSourceLabel})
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
                            {baseRate > 0 ? 'Cambiar' : 'Elegir'}
                          </button>
                        )}
                      </div>
                    </div>

                    {bsToUsdPreview !== null && bsToUsdPreview > 0 ? (
                      <div
                        data-testid="sheet-usd-preview"
                        className="pt-1.5 border-t border-[#EED8ED] dark:border-[#3E2C44] space-y-1 tabular-nums"
                      >
                        <div className="flex items-center justify-between gap-2 text-[#6B546C] dark:text-[#C5B4C6]">
                          <span>Pagaste en bolívares</span>
                          <strong className="text-[#350D36] dark:text-white">
                            {formatBsRaw(validTyped)}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[#350D36] dark:text-[#FDF7FD] font-bold">
                          <span>Sale de tu saldo ($)</span>
                          <span className="text-[#8E388B] dark:text-[#F5A8F1]">
                            -{formatMoney(bsToUsdPreview)}
                          </span>
                        </div>
                      </div>
                    ) : baseRate <= 0 ? (
                      <p className="font-medium text-[#8C4D16] dark:text-[#F0C086]">
                        Elige primero tu tasa fija para saber cuántos $ descontar.
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC]">
                        Escribe el monto del Pago Móvil o punto y Mía descuenta el equivalente exacto de tu saldo.
                      </p>
                    )}
                  </div>
                </CollapsiblePanel>

                {/* MODE 3: USD billed at a different merchant rate (Euro / Binance / BCV / Custom) */}
                <CollapsiblePanel open={paymentMode === 'usd_other_rate'}>
                  <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#59345A] dark:text-[#DECADE]">
                        ¿A qué tasa te cobraron este gasto?
                      </span>
                      {effectiveChargeRate > 0 && (
                        <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                          Bs. {formatRateEs(effectiveChargeRate)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {merchantRatePills.map((pill) => {
                        const isSelected =
                          chargeSource === pill.source && Boolean(pill.value);
                        return (
                          <motion.button
                            key={pill.source}
                            type="button"
                            disabled={!pill.value}
                            whileTap={pill.value ? TAP_SCALE : undefined}
                            transition={SPRING_SNAPPY}
                            onClick={() => {
                              setChargeSource(pill.source);
                              setError(null);
                            }}
                            className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-bold transition-colors ${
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
                          setChargeSource('custom');
                          setError(null);
                        }}
                        className={`inline-flex items-center gap-1 min-h-[32px] px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                          chargeSource === 'custom'
                            ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                            : 'bg-white hover:bg-[#FAF0FA] dark:bg-[#1E1622] text-[#6B336A] dark:text-[#F2A8EE]'
                        }`}
                      >
                        <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                        <span>Otra</span>
                      </motion.button>
                    </div>

                    <CollapsiblePanel open={chargeSource === 'custom'}>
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

                    {crossRatePreview ? (
                      <div
                        data-testid="sheet-cross-rate-preview"
                        className="pt-2 border-t border-[#EED8ED] dark:border-[#3E2C44] space-y-1 tabular-nums"
                      >
                        <div className="flex items-center justify-between gap-2 text-[#6B546C] dark:text-[#C5B4C6]">
                          <span>
                            1. Pagaste ({chargeSourceLabel} {formatRateEs(effectiveChargeRate)})
                          </span>
                          <strong className="text-[#350D36] dark:text-white">
                            {formatBsRaw(crossRatePreview.amountBs)}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[#350D36] dark:text-[#FDF7FD] font-bold">
                          <span>
                            2. De tu saldo ({baseSourceLabel} {formatRateEs(baseRate)})
                          </span>
                          <span className="text-[#8E388B] dark:text-[#F5A8F1]">
                            -{formatMoney(crossRatePreview.amountUsdBase)}
                          </span>
                        </div>
                      </div>
                    ) : baseRate <= 0 ? (
                      <div className="flex items-center justify-between gap-2 text-[#8C4D16] dark:text-[#F0C086]">
                        <span>Primero elige tu tasa fija para comparar.</span>
                        {onOpenRateModal && (
                          <button
                            type="button"
                            onClick={onOpenRateModal}
                            className="font-bold underline cursor-pointer shrink-0"
                          >
                            Elegir
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC]">
                        Solo aplica a este gasto. Tu tasa fija ({baseSourceLabel}) y tus ahorros no cambian.
                      </p>
                    )}
                  </div>
                </CollapsiblePanel>

                {/* MODE 4 (Optional): P2P Exchange with Reason */}
                <CollapsiblePanel open={paymentMode === 'p2p'}>
                  <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="sheet-p2p-rate-input"
                        className="font-semibold text-[#59345A] dark:text-[#DECADE]"
                      >
                        Tasa del cambio P2P (opcional)
                      </label>
                      {liveRates?.binance && (
                        <button
                          type="button"
                          onClick={() => setP2pRateInput(String(liveRates.binance))}
                          className="text-[11px] font-bold text-[#8E388B] dark:text-[#F5A8F1] hover:underline cursor-pointer tabular-nums"
                        >
                          Binance: {formatRateEs(liveRates.binance)}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#EE9AF0]">
                      <span className="text-xs font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                        Bs.
                      </span>
                      <input
                        id="sheet-p2p-rate-input"
                        type="text"
                        inputMode="decimal"
                        value={p2pRateInput}
                        onChange={(e) => setP2pRateInput(e.target.value)}
                        placeholder={
                          liveRates?.binance
                            ? `Binance (${formatRateEs(liveRates.binance)})`
                            : 'Ej: 130.00'
                        }
                        className="w-full bg-transparent text-xs font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:font-normal placeholder:text-[#A491A5] focus:outline-none"
                      />
                    </div>

                    {p2pBsPreview > 0 ? (
                      <p className="text-xs font-semibold tabular-nums text-[#350D36] dark:text-[#FDF7FD]">
                        Recibiste en banco:{' '}
                        <span className="text-[#8E388B] dark:text-[#F5A8F1]">
                          {formatBsRaw(p2pBsPreview)}
                        </span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC]">
                        Quedará etiquetado como <strong>Cambio P2P</strong> con el motivo para que nunca olvides en qué lo usaste.
                      </p>
                    )}
                  </div>
                </CollapsiblePanel>
              </div>

              {/* Step 2: Expense Name OR P2P Reason with 1-tap quick chips */}
              <div className="space-y-2.5">
                <label
                  htmlFor="sheet-desc-input"
                  className="block text-sm font-medium text-[#6B546C] dark:text-[#C5B4C6]"
                >
                  {paymentMode === 'p2p' ? 'Motivo del cambio' : '¿En qué gastaste?'}
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {(paymentMode === 'p2p' ? QUICK_P2P_REASONS : QUICK_DESCRIPTIONS).map(
                    (item) => {
                      const active =
                        description.trim().toLowerCase() === item.toLowerCase();
                      return (
                        <motion.button
                          key={`${paymentMode === 'p2p' ? 'p2p' : 'std'}-${item}`}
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
                    }
                  )}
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
                  placeholder={
                    paymentMode === 'p2p'
                      ? 'Ej: Víveres, compra de la casa, pago BNC...'
                      : 'O escribe otro (ej: panadería, farmacia)'
                  }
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
