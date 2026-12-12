import React, { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import miaCoinsImg from '../illustrations/mia-coins.png';
import { BudgetState, ExchangeRateSource, LiveRatesSnapshot } from '../types/budget';
import { formatBs, formatMoney, formatRateEs, resolveFeatures, roundMoney } from '../utils/budget';
import { getRateForSource } from '../utils/exchangeRates';
import {
  AnimatedMoney,
  CollapsiblePanel,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_SCALE,
  TAP_SUBTLE,
  maskAmountText,
  staggerContainerVariants,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';

interface SalaryViewProps {
  state: BudgetState;
  liveRates?: LiveRatesSnapshot | null;
  onUpdateMoneyConfig: (updates: {
    totalMoney: number;
    savingsTarget: number;
    previousSavings: number;
    exchangeRate: number;
    exchangeRateSource: ExchangeRateSource;
  }) => void;
}

const SAVINGS_PRESETS = [10, 15, 20, 25];

export const SalaryView: React.FC<SalaryViewProps> = React.memo(({
  state,
  liveRates = null,
  onUpdateMoneyConfig,
}) => {
  const prefersReduced = useReducedMotion();
  const isPrivate = usePrivacyMode();
  const [coinBounceTick, setCoinBounceTick] = useState(0);
  const [moneyDraft, setMoneyDraft] = useState(String(state.totalMoney));
  const [savingsDraft, setSavingsDraft] = useState(String(state.savingsTarget));
  const [previousSavingsDraft, setPreviousSavingsDraft] = useState(
    String(state.previousSavings || 0)
  );
  const [rateSource, setRateSource] = useState<ExchangeRateSource>(
    state.exchangeRateSource || 'bcv'
  );
  const [exchangeRateDraft, setExchangeRateDraft] = useState(
    state.exchangeRateSource === 'custom' && state.exchangeRate > 0
      ? String(state.exchangeRate)
      : ''
  );
  const [configError, setConfigError] = useState<string | null>(null);
  const [configSaved, setConfigSaved] = useState<string | null>(null);
  const [extrasOpen, setExtrasOpen] = useState<boolean>(
    state.previousSavings > 0
  );

  const liveTotal = (() => {
    const n = Number(moneyDraft.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? roundMoney(n) : state.totalMoney;
  })();

  const liveSavings = (() => {
    const n = Number(savingsDraft.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? roundMoney(n) : state.savingsTarget;
  })();

  const livePreviousSavings = (() => {
    const cleaned = previousSavingsDraft.trim().replace(',', '.');
    if (cleaned === '') return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? roundMoney(n) : state.previousSavings;
  })();

  const liveExchangeRate = (() => {
    if (rateSource === 'custom') {
      const cleaned = exchangeRateDraft.trim().replace(',', '.');
      if (cleaned === '') return 0;
      const n = Number(cleaned);
      return Number.isFinite(n) && n >= 0 ? roundMoney(n) : state.exchangeRate;
    }
    return getRateForSource(rateSource, liveRates, state.exchangeRate);
  })();

  const features = resolveFeatures(state);
  const recurringTotal =
    features.recurringExpenses && Array.isArray(state.recurringExpenses)
      ? roundMoney(
          state.recurringExpenses.reduce((sum, r) => sum + Math.max(0, r.amount), 0)
        )
      : 0;
  const liveAfterRecurring = roundMoney(Math.max(0, liveTotal - recurringTotal));
  const liveTotalSaved = roundMoney(livePreviousSavings + liveSavings);
  const liveSpendable = roundMoney(liveTotal - recurringTotal - liveSavings);
  const liveTotalBs = formatBs(liveTotal, liveExchangeRate);
  const liveSpendableBs = formatBs(liveSpendable, liveExchangeRate);

  const handleSaveMoney = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(moneyDraft.replace(',', '.'));
    const sav = Number(savingsDraft.replace(',', '.'));
    const prevRaw = previousSavingsDraft.trim().replace(',', '.');
    const prevSav = prevRaw === '' ? 0 : Number(prevRaw);
    const rateRaw = exchangeRateDraft.trim().replace(',', '.');
    const customRateNum = rateRaw === '' ? 0 : Number(rateRaw);

    if (!Number.isFinite(total) || total <= 0) {
      setConfigError('Escribe un monto mayor a cero.');
      return;
    }
    if (!Number.isFinite(sav) || sav < 0 || sav > total) {
      setConfigError('Tu ahorro debe estar entre $0 y tu dinero total.');
      return;
    }
    if (!Number.isFinite(prevSav) || prevSav < 0) {
      setConfigError('Tu ahorro previo debe ser $0 o mayor.');
      return;
    }
    if (
      rateSource === 'custom' &&
      (!Number.isFinite(customRateNum) || customRateNum < 0)
    ) {
      setConfigError('La tasa personalizada debe ser 0 o mayor.');
      return;
    }

    const finalRate =
      rateSource === 'custom'
        ? roundMoney(customRateNum)
        : liveExchangeRate;

    setConfigError(null);
    onUpdateMoneyConfig({
      totalMoney: roundMoney(total),
      savingsTarget: roundMoney(sav),
      previousSavings: roundMoney(prevSav),
      exchangeRate: finalRate,
      exchangeRateSource: rateSource,
    });
    setConfigSaved('Dinero, ahorro y tasa fija actualizados.');
    setCoinBounceTick((t) => t + 1);
    window.setTimeout(() => setConfigSaved(null), 2500);
  };

  const applyPreset = (pct: number) => {
    const val = roundMoney((liveAfterRecurring * pct) / 100);
    setSavingsDraft(String(val));
    setCoinBounceTick((t) => t + 1);
    onUpdateMoneyConfig({
      totalMoney: liveTotal > 0 ? liveTotal : state.totalMoney,
      savingsTarget: val,
      previousSavings: livePreviousSavings,
      exchangeRate: liveExchangeRate,
      exchangeRateSource: rateSource,
    });
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* CARD 1: Total money + Savings + Accumulated Previous Savings */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="money-setup-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-5 transition-colors duration-300"
      >
        <div className="flex items-center gap-3">
          <motion.img
            key={`mia-coins-${coinBounceTick}`}
            src={miaCoinsImg}
            alt=""
            aria-hidden="true"
            onClick={() => setCoinBounceTick((t) => t + 1)}
            initial={
              prefersReduced || coinBounceTick === 0
                ? false
                : { y: 0, scale: 1, rotate: 0 }
            }
            animate={
              prefersReduced
                ? undefined
                : coinBounceTick > 0
                  ? { y: [0, -7, 0], scale: [1, 1.09, 1], rotate: [0, -5, 4, 0] }
                  : { y: [0, -2.5, 0] }
            }
            whileTap={prefersReduced ? undefined : { scale: 0.9, rotate: 6 }}
            transition={
              prefersReduced
                ? undefined
                : coinBounceTick > 0
                  ? { duration: 0.45, ease: 'easeOut' }
                  : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
            }
            className="w-16 h-16 object-contain shrink-0 select-none cursor-pointer"
          />
          <div className="min-w-0 space-y-0.5">
            <h1
              id="money-setup-heading"
              className="font-display text-lg font-bold leading-tight text-[#350D36] dark:text-[#F6EFF6]"
            >
              Tu dinero y tu ahorro
            </h1>
            <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC]">
              Aparta tu ahorro primero y define tu monto libre.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveMoney} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="total-money-input"
              className="block text-xs font-medium text-[#6B546C] dark:text-[#BBA9BC]"
            >
              ¿Cuánto dinero tienes?
            </label>
            <div className="flex items-center gap-2 pb-2 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
              <span className="font-display text-2xl font-bold text-[#9C829D]">
                $
              </span>
              <input
                id="total-money-input"
                type="text"
                inputMode="decimal"
                value={moneyDraft}
                onChange={(e) => {
                  setMoneyDraft(e.target.value);
                  setConfigError(null);
                }}
                className="w-full min-h-[42px] bg-transparent font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] focus:outline-none"
              />
            </div>
          </div>

          {/* Fixed rate for user's dollars (BCV, Euro, Binance, or Custom) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6B546C] dark:text-[#BBA9BC]">
                ¿A qué tasa están tus dólares? (fija)
              </span>
              {liveExchangeRate > 0 && (
                <span className="text-xs font-bold tabular-nums text-[#8E388B] dark:text-[#F5A8F1]">
                  Bs. {formatRateEs(liveExchangeRate)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'bcv', label: 'BCV', available: true },
                  { id: 'bcv_euro', label: 'Euro', available: Boolean(liveRates?.bcvEuro) || rateSource === 'bcv_euro' },
                  { id: 'binance', label: 'Binance', available: Boolean(liveRates?.binance) || rateSource === 'binance' },
                  { id: 'custom', label: 'Otra', available: true },
                ] as const
              ).map((opt) => {
                const active = rateSource === opt.id;
                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    disabled={!opt.available}
                    whileTap={opt.available ? TAP_SCALE : undefined}
                    transition={SPRING_SNAPPY}
                    onClick={() => {
                      setRateSource(opt.id);
                      setConfigError(null);
                    }}
                    aria-pressed={active}
                    className={`min-h-[36px] rounded-full text-xs font-bold transition-colors ${
                      !opt.available
                        ? 'opacity-45 cursor-not-allowed bg-[#FAF0FA] dark:bg-[#2E2233] text-[#8C778D]'
                        : active
                          ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36] cursor-pointer'
                          : 'bg-[#FAF0FA] hover:bg-[#F5E2F5] text-[#59345A] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] dark:text-[#DFCAE0] cursor-pointer'
                    }`}
                  >
                    {opt.label}
                  </motion.button>
                );
              })}
            </div>

            <CollapsiblePanel open={rateSource === 'custom'}>
              <div className="flex items-center gap-2 pb-1.5 pt-1 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                <span className="font-display text-base font-bold text-[#9C829D]">
                  Bs.
                </span>
                <input
                  id="exchange-rate-input"
                  type="text"
                  inputMode="decimal"
                  value={exchangeRateDraft}
                  onChange={(e) => {
                    setExchangeRateDraft(e.target.value);
                    setConfigError(null);
                  }}
                  placeholder="Vacío para ver solo $"
                  aria-label="Tasa personalizada en bolívares"
                  className="w-full min-h-[38px] bg-transparent font-display text-xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-[#A491A5] focus:outline-none"
                />
              </div>
            </CollapsiblePanel>

            <CollapsiblePanel open={Boolean(liveTotalBs)}>
              {liveTotalBs && (
                <p className="text-[11px] font-medium tabular-nums text-[#7A447B] dark:text-[#E5B8E6]">
                  Tu dinero equivale a ≈ {maskAmountText(liveTotalBs, isPrivate)}
                </p>
              )}
            </CollapsiblePanel>
          </div>

          <div className="space-y-2.5 pt-1">
            <label
              htmlFor="savings-money-input"
              className="block text-xs font-medium text-[#6B546C] dark:text-[#BBA9BC]"
            >
              ¿Cuánto apartas de ahorro ahora?
            </label>

            <div className="grid grid-cols-4 gap-2">
              {SAVINGS_PRESETS.map((pct) => {
                const presetVal = roundMoney((liveAfterRecurring * pct) / 100);
                const active = Math.abs(liveSavings - presetVal) < 0.05;
                return (
                  <motion.button
                    key={pct}
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={TAP_SCALE}
                    transition={SPRING_SNAPPY}
                    onClick={() => applyPreset(pct)}
                    aria-pressed={active}
                    className={`relative min-h-[38px] rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'text-[#350D36]'
                        : 'bg-[#FAF0FA] hover:bg-[#F5E2F5] text-[#59345A] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] dark:text-[#DFCAE0]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="salary-savings-preset-pill"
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

            <div className="flex items-center gap-2 pb-2 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
              <span className="font-display text-xl font-bold text-[#9C829D]">
                $
              </span>
              <input
                id="savings-money-input"
                type="text"
                inputMode="decimal"
                value={savingsDraft}
                onChange={(e) => {
                  setSavingsDraft(e.target.value);
                  setConfigError(null);
                }}
                className="w-full min-h-[40px] bg-transparent font-display text-2xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] focus:outline-none"
              />
            </div>
          </div>

          {/* Progressive disclosure: Optional Previous Savings */}
          <div className="pt-1 border-t border-[#F3EAF2] dark:border-[#2E2434]">
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => setExtrasOpen((open) => !open)}
              aria-expanded={extrasOpen}
              className="w-full py-2 flex items-center justify-between gap-2 text-xs font-semibold text-[#6B336A] dark:text-[#F2A8EE] cursor-pointer"
            >
              <span>Ahorro previo de meses anteriores (opcional)</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  extrasOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </motion.button>

            <CollapsiblePanel open={extrasOpen}>
              <div className="space-y-2 pt-2 pb-1">
                <label
                  htmlFor="previous-savings-input"
                  className="block text-xs font-medium text-[#6B546C] dark:text-[#BBA9BC]"
                >
                  Ahorro previo (antes de este mes)
                </label>
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                  <span className="font-display text-xl font-bold text-[#9C829D]">
                    $
                  </span>
                  <input
                    id="previous-savings-input"
                    type="text"
                    inputMode="decimal"
                    value={previousSavingsDraft}
                    onChange={(e) => {
                      setPreviousSavingsDraft(e.target.value);
                      setConfigError(null);
                    }}
                    placeholder="0"
                    className="w-full min-h-[40px] bg-transparent font-display text-2xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] focus:outline-none"
                  />
                </div>
                <p className="text-xs text-[#6B546C] dark:text-[#C5B4C6] bg-[#FCF2FB] dark:bg-[#2B1F2E] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span>Total guardado acumulado</span>
                  <strong
                    data-testid="salary-total-saved"
                    className="font-display text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]"
                  >
                    <AnimatedMoney value={liveTotalSaved} />
                  </strong>
                </p>
              </div>
            </CollapsiblePanel>
          </div>

          <FeedbackBanner
            message={configError}
            role="alert"
            className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-2.5"
          />

          <FeedbackBanner
            message={configSaved}
            role="status"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8E388B] dark:text-[#F2A8EE]"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{configSaved}</span>
          </FeedbackBanner>

          <motion.button
            type="submit"
            whileHover={{ scale: 1.01 }}
            whileTap={TAP_SUBTLE}
            transition={SPRING_SNAPPY}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold cursor-pointer transition-colors"
          >
            Guardar monto
          </motion.button>
        </form>
      </motion.section>

      {/* CARD 2: Calm Spendable Summary (No manual blocks needed) */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="money-summary-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3 transition-colors duration-300"
      >
        <h2
          id="money-summary-heading"
          className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]"
        >
          Resumen de tu dinero
        </h2>

        <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] px-4 py-3.5 space-y-1">
          {recurringTotal > 0 && (
            <p className="text-[11px] font-medium tabular-nums text-[#7A617B] dark:text-[#C5B4C6]">
              {maskAmountText(formatMoney(liveTotal), isPrivate)} ingresos −{' '}
              {maskAmountText(formatMoney(recurringTotal), isPrivate)} fijos −{' '}
              {maskAmountText(formatMoney(liveSavings), isPrivate)} ahorro
            </p>
          )}
          <p className="text-xs font-medium text-[#6B546C] dark:text-[#BBA7BC]">
            Libres para tus gastos de este mes
          </p>
          <p
            className={`font-display text-2xl font-bold tabular-nums ${
              liveSpendable < -0.005
                ? 'text-[#8C4D16] dark:text-[#F0C086]'
                : 'text-[#350D36] dark:text-[#F8F0F8]'
            }`}
          >
            <AnimatedMoney value={liveSpendable} />
          </p>
          {liveSpendableBs && (
            <p className="text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6]">
              ≈ {maskAmountText(liveSpendableBs, isPrivate)}
            </p>
          )}
        </div>

        <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC] leading-relaxed">
          Anota lo que gastas con el botón rosa + y Mía organiza tus porcentajes automáticamente en Resumen.
        </p>
      </motion.section>
    </motion.div>
  );
});
