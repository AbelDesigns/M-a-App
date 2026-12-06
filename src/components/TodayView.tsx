import React, { useState } from 'react';
import {
  Bus,
  Check,
  Heart,
  ShoppingBag,
  Trash2,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import miaCalmImg from '../illustrations/mia-calm.png';
import miaOopsImg from '../illustrations/mia-oops.png';
import { BudgetOverview, BudgetState } from '../types/budget';
import {
  formatBs,
  formatDateLongEs,
  formatMoney,
  formatRateEs,
  getFriendlyGreeting,
  roundMoney,
} from '../utils/budget';
import { MiaMascot } from './MiaMascot';
import {
  AnimatedMoney,
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_GENTLE,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';

interface TodayViewProps {
  state: BudgetState;
  overview: BudgetOverview;
  onOpenAddExpense: () => void;
  onDeleteExpense: (expenseId: string) => void;
  onToggleZeroSpendToday: () => void;
  onGoToAllocate: () => void;
  onUpdateExchangeRate: (rate: number) => void;
  onUpdatePreviousSavings: (amount: number) => void;
}

function getSegmentIcon(description: string): React.ComponentType<{ className?: string }> {
  const lower = description.toLowerCase();
  if (
    lower.includes('comida') ||
    lower.includes('mercado') ||
    lower.includes('pan') ||
    lower.includes('fruta') ||
    lower.includes('almuerzo') ||
    lower.includes('café') ||
    lower.includes('cafe')
  ) {
    return Utensils;
  }
  if (
    lower.includes('transporte') ||
    lower.includes('pasaje') ||
    lower.includes('bus') ||
    lower.includes('taxi') ||
    lower.includes('uber')
  ) {
    return Bus;
  }
  if (
    lower.includes('servicio') ||
    lower.includes('saldo') ||
    lower.includes('recarga') ||
    lower.includes('internet') ||
    lower.includes('luz')
  ) {
    return Zap;
  }
  if (
    lower.includes('gusto') ||
    lower.includes('salida') ||
    lower.includes('helado') ||
    lower.includes('cine')
  ) {
    return ShoppingBag;
  }
  if (
    lower.includes('salud') ||
    lower.includes('farmacia') ||
    lower.includes('medicina')
  ) {
    return Heart;
  }
  return Wallet;
}

export const TodayView: React.FC<TodayViewProps> = ({
  state,
  overview,
  onOpenAddExpense,
  onDeleteExpense,
  onToggleZeroSpendToday,
  onGoToAllocate,
  onUpdateExchangeRate,
  onUpdatePreviousSavings,
}) => {
  const prefersReduced = useReducedMotion();
  const [rateEditorOpen, setRateEditorOpen] = useState(false);
  const [rateDraft, setRateDraft] = useState(
    state.exchangeRate > 0 ? String(state.exchangeRate) : ''
  );
  const [rateError, setRateError] = useState<string | null>(null);
  const [prevEditorOpen, setPrevEditorOpen] = useState(false);
  const [prevDraft, setPrevDraft] = useState(
    state.previousSavings > 0 ? String(state.previousSavings) : ''
  );
  const [prevError, setPrevError] = useState<string | null>(null);

  const todayExpenses = state.expenses
    .filter((exp) => exp.date === overview.todayDate)
    .slice()
    .reverse();

  const isZeroConfirmedToday =
    todayExpenses.length === 0 &&
    state.zeroSpendDates.includes(overview.todayDate);

  const savingsPercent =
    overview.totalMoney > 0
      ? Math.min(
          100,
          Math.round((overview.savingsTarget / overview.totalMoney) * 100)
        )
      : 0;

  const totalSavingsPool = overview.previousSavings + overview.totalMoney;
  const progressWidthPct =
    overview.previousSavings > 0
      ? totalSavingsPool > 0
        ? Math.min(
            100,
            Math.max(15, Math.round((overview.totalSaved / totalSavingsPool) * 100))
          )
        : 0
      : savingsPercent;

  const isNegativeFree = overview.freeRemaining < -0.005;
  const greeting = getFriendlyGreeting(state.userName, new Date().getHours());
  const freeBsText = formatBs(Math.max(0, overview.freeRemaining), state.exchangeRate);
  const savedBsText = formatBs(overview.totalSaved, state.exchangeRate);
  const spentTodayBsText = formatBs(overview.spentToday, state.exchangeRate);

  const handleOpenRateEditor = () => {
    setRateDraft(state.exchangeRate > 0 ? String(state.exchangeRate) : '');
    setRateError(null);
    setRateEditorOpen((prev) => !prev);
  };

  const handleSaveRate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rateDraft.trim().replace(',', '.');
    if (cleaned === '' || cleaned === '0') {
      onUpdateExchangeRate(0);
      setRateEditorOpen(false);
      setRateError(null);
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setRateError('Escribe una tasa válida (ej: 54.50).');
      return;
    }
    onUpdateExchangeRate(roundMoney(parsed));
    setRateEditorOpen(false);
    setRateError(null);
  };

  const handleOpenPrevEditor = () => {
    setPrevDraft(state.previousSavings > 0 ? String(state.previousSavings) : '');
    setPrevError(null);
    setPrevEditorOpen((prev) => !prev);
  };

  const handleSavePrevSavings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prevDraft.trim().replace(',', '.');
    if (cleaned === '' || cleaned === '0') {
      onUpdatePreviousSavings(0);
      setPrevEditorOpen(false);
      setPrevError(null);
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setPrevError('Escribe un monto de $0 o mayor (ej: 300).');
      return;
    }
    onUpdatePreviousSavings(roundMoney(parsed));
    setPrevEditorOpen(false);
    setPrevError(null);
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* TOP META BAR + HERO CARD */}
      <div className="space-y-2.5">
        <motion.div variants={staggerItemVariants} className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs font-semibold text-[#704E71] dark:text-[#CBB0CE]">
              {formatDateLongEs(overview.todayDate)}
            </p>

            <motion.button
              type="button"
              onClick={handleOpenRateEditor}
              whileHover={{ scale: 1.03 }}
              whileTap={TAP_SCALE}
              transition={SPRING_SNAPPY}
              aria-expanded={rateEditorOpen}
              className="min-h-[32px] px-3 py-1 rounded-full bg-white hover:bg-[#FCF2FB] dark:bg-[#231B27] dark:hover:bg-[#2D2332] border border-[#EFE4EE] dark:border-[#362B3C] text-xs font-semibold text-[#350D36] dark:text-[#F5CCF3] whitespace-nowrap cursor-pointer shrink-0 tabular-nums transition-colors"
            >
              {state.exchangeRate > 0
                ? `Tasa: ${formatRateEs(state.exchangeRate)}`
                : 'Tasa Bs.'}
            </motion.button>
          </div>

          {/* Quiet 1-line inline Tasa del día editor */}
          <CollapsiblePanel open={rateEditorOpen}>
            <form
              onSubmit={handleSaveRate}
              className="rounded-2xl bg-white dark:bg-[#211A24] p-3.5 border border-[#EFE4EE] dark:border-[#362B3C] space-y-2"
              noValidate
            >
              <label
                htmlFor="home-rate-input"
                className="block text-xs font-semibold text-[#59345A] dark:text-[#DECADE]"
              >
                Tasa del día (Bs. por $1)
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#E79CE4] dark:focus-within:border-[#B66AB4] transition-colors">
                  <span className="text-xs font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                    Bs.
                  </span>
                  <input
                    id="home-rate-input"
                    type="text"
                    inputMode="decimal"
                    value={rateDraft}
                    onChange={(e) => {
                      setRateDraft(e.target.value);
                      setRateError(null);
                    }}
                    placeholder="Ej: 54.50"
                    className="w-full bg-transparent text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] focus:outline-none"
                  />
                </div>
                <motion.button
                  type="submit"
                  whileTap={TAP_SCALE}
                  transition={SPRING_SNAPPY}
                  className="min-h-[40px] px-3.5 rounded-full bg-[#350D36] hover:bg-[#49144A] text-white dark:bg-[#F5A8F1] dark:hover:bg-[#EE94EA] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  Guardar
                </motion.button>
                {state.exchangeRate > 0 && (
                  <motion.button
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => {
                      onUpdateExchangeRate(0);
                      setRateDraft('');
                      setRateEditorOpen(false);
                    }}
                    className="min-h-[40px] px-2.5 text-xs font-semibold text-[#7A617B] dark:text-[#C5B4C6] cursor-pointer"
                  >
                    Quitar
                  </motion.button>
                )}
              </div>
              <FeedbackBanner
                message={rateError}
                role="alert"
                className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
              />
            </form>
          </CollapsiblePanel>
        </motion.div>

        {/* HERO CARD: Warm full-width personal greeting + One crystal-clear number */}
        <motion.section
          variants={staggerItemVariants}
          aria-label="Dinero libre"
          className="rounded-[28px] p-5 bg-gradient-to-br from-[#FFF9FE] via-[#FDECFB] to-[#F8D6F6] dark:from-[#261B29] dark:via-[#2E1E33] dark:to-[#3A2240] border border-[#F3D7F1] dark:border-[#462E4E] space-y-4 transition-colors duration-300"
        >
          <h1
            data-testid="home-greeting"
            className="font-display text-xl font-bold leading-snug tracking-tight text-[#350D36] dark:text-[#FDF7FD] text-balance break-words"
          >
            {greeting}
          </h1>

          <div>
            <p className="text-sm font-medium text-[#684469] dark:text-[#CFAFCE]">
              {isNegativeFree ? 'Saldo libre superado' : 'Libre para gastar'}
            </p>
            <p
              data-testid="free-remaining-amount"
              className={`mt-1 font-display text-[42px] leading-none font-bold tabular-nums tracking-tight transition-colors duration-300 ${
                isNegativeFree
                  ? 'text-[#8C4D16] dark:text-[#F0C086]'
                  : 'text-[#350D36] dark:text-[#FDF7FD]'
              }`}
            >
              <AnimatedMoney value={Math.max(0, overview.freeRemaining)} />
            </p>
            <CollapsiblePanel open={Boolean(freeBsText)}>
              {freeBsText && (
                <p
                  data-testid="free-remaining-bs"
                  className="mt-1.5 text-sm font-semibold tabular-nums text-[#7A447B] dark:text-[#E7BCE8]"
                >
                  ≈ {freeBsText}
                </p>
              )}
            </CollapsiblePanel>
            <CollapsiblePanel open={isNegativeFree}>
              <div className="mt-2.5 flex items-center gap-2.5 rounded-2xl bg-[#FCF4EA]/90 dark:bg-[#2F2316]/90 px-3 py-2">
                <img
                  src={miaOopsImg}
                  alt=""
                  aria-hidden="true"
                  className="w-11 h-11 object-contain shrink-0 select-none pointer-events-none"
                />
                <p className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086] leading-snug">
                  Te pasaste por {formatMoney(Math.abs(overview.freeRemaining))}. Puedes ajustarlo en Dinero cuando quieras.
                </p>
              </div>
            </CollapsiblePanel>
          </div>

          <div className="pt-3 border-t border-[#EBCBE9]/80 dark:border-[#4D3456] flex items-center justify-between gap-2 text-xs text-[#5F3C60] dark:text-[#D5BCD7]">
            <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
              <span>
                Ahorro:{' '}
                <strong
                  data-testid="protected-savings-amount"
                  className="tabular-nums text-[#350D36] dark:text-white"
                >
                  <AnimatedMoney value={overview.savingsTarget} />
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Gastado:{' '}
                <strong className="tabular-nums text-[#350D36] dark:text-white">
                  <AnimatedMoney value={overview.totalSpent} />
                </strong>
              </span>
            </div>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={onGoToAllocate}
              className="font-semibold text-[#8E388B] dark:text-[#F5A8F1] hover:underline whitespace-nowrap cursor-pointer shrink-0"
            >
              Editar dinero
            </motion.button>
          </div>
        </motion.section>
      </div>

      {/* SAVING GOAL PROGRESS (Accumulated Total Saved) */}
      <motion.section
        variants={staggerItemVariants}
        aria-label="Tu ahorro"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[26px] p-5 space-y-2.5 transition-colors duration-300"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]">
            {overview.previousSavings > 0
              ? 'Total guardado en ahorro'
              : 'Ahorro apartado'}
          </h2>
          <div className="text-right">
            <span
              data-testid="home-total-saved"
              className="text-base font-display font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]"
            >
              <AnimatedMoney value={overview.totalSaved} />
            </span>
            {savedBsText && (
              <p
                data-testid="home-total-saved-bs"
                className="text-[11px] font-semibold tabular-nums text-[#836A84] dark:text-[#C5B4C6]"
              >
                ≈ {savedBsText}
              </p>
            )}
          </div>
        </div>

        <div className="h-3 w-full rounded-full bg-[#F3ECF3] dark:bg-[#2F2434] overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#F0A4EE] to-[#E688E3]"
            initial={{ width: 0 }}
            animate={{ width: `${progressWidthPct}%` }}
            transition={{ duration: 0.55, ease: EASE_FLUID }}
          />
        </div>

        {overview.previousSavings > 0 ? (
          <div className="text-xs text-[#755B76] dark:text-[#BBA7BC] flex items-center justify-between gap-2 tabular-nums">
            <span>
              {formatMoney(overview.previousSavings)} previo +{' '}
              {formatMoney(overview.savingsTarget)} de este mes
            </span>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={handleOpenPrevEditor}
              aria-expanded={prevEditorOpen}
              className="font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline whitespace-nowrap cursor-pointer"
            >
              Editar previo
            </motion.button>
          </div>
        ) : (
          <div className="text-xs text-[#755B76] dark:text-[#BBA7BC] flex items-center justify-between gap-2">
            <span>Protegido ({savingsPercent}% de este mes)</span>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={handleOpenPrevEditor}
              aria-expanded={prevEditorOpen}
              className="font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline whitespace-nowrap cursor-pointer"
            >
              + Sumar ahorro previo
            </motion.button>
          </div>
        )}

        <CollapsiblePanel open={prevEditorOpen}>
          <form
            onSubmit={handleSavePrevSavings}
            className="pt-2 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2"
            noValidate
          >
            <label
              htmlFor="home-prev-savings-input"
              className="block text-xs font-semibold text-[#59345A] dark:text-[#DECADE]"
            >
              Ahorro previo (antes de los ingresos de este mes)
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#E79CE4] dark:focus-within:border-[#B66AB4] transition-colors">
                <span className="text-sm font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                  $
                </span>
                <input
                  id="home-prev-savings-input"
                  type="text"
                  inputMode="decimal"
                  value={prevDraft}
                  onChange={(e) => {
                    setPrevDraft(e.target.value);
                    setPrevError(null);
                  }}
                  placeholder="Ej: 300"
                  className="w-full bg-transparent text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] focus:outline-none"
                />
              </div>
              <motion.button
                type="submit"
                whileTap={TAP_SCALE}
                transition={SPRING_SNAPPY}
                className="min-h-[40px] px-3.5 rounded-full bg-[#350D36] hover:bg-[#49144A] text-white dark:bg-[#F5A8F1] dark:hover:bg-[#EE94EA] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
              >
                Guardar
              </motion.button>
              {state.previousSavings > 0 && (
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => {
                    onUpdatePreviousSavings(0);
                    setPrevDraft('');
                    setPrevEditorOpen(false);
                  }}
                  className="min-h-[40px] px-2.5 text-xs font-semibold text-[#7A617B] dark:text-[#C5B4C6] cursor-pointer"
                >
                  Quitar
                </motion.button>
              )}
            </div>
            <FeedbackBanner
              message={prevError}
              role="alert"
              className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
            />
          </form>
        </CollapsiblePanel>
      </motion.section>

      {/* TODAY'S EXPENSES (Calm evening check-in) */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="today-expenses-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[26px] p-5 space-y-3 transition-colors duration-300"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="today-expenses-heading"
            className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]"
          >
            Gastos de hoy
          </h2>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <span
                data-testid="spent-today-amount"
                className="text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6]"
              >
                <AnimatedMoney value={overview.spentToday} />
              </span>
              {spentTodayBsText && overview.spentToday > 0 && (
                <p className="text-[11px] font-medium tabular-nums text-[#836A84] dark:text-[#B9A4BA]">
                  ≈ {spentTodayBsText}
                </p>
              )}
            </div>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => onOpenAddExpense()}
              className="text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline whitespace-nowrap cursor-pointer"
            >
              + Anotar
            </motion.button>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {todayExpenses.length === 0 ? (
            <motion.div
              key="today-empty"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_FLUID }}
              className="py-3 text-center space-y-3"
            >
              <div className="min-h-[80px] flex items-center justify-center">
                <AnimatePresence mode="wait" initial={false}>
                  {isZeroConfirmedToday ? (
                    <motion.div
                      key="mascot-celebrating"
                      initial={{ opacity: 0, scale: 0.82, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.88 }}
                      transition={SPRING_GENTLE}
                    >
                      <MiaMascot variant="celebrating" className="w-20 h-20 mx-auto" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="mascot-calm"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.22, ease: EASE_FLUID }}
                    >
                      <motion.img
                        src={miaCalmImg}
                        alt="Mía tranquila tomando un café"
                        animate={prefersReduced ? undefined : { y: [0, -2.5, 0] }}
                        transition={
                          prefersReduced
                            ? undefined
                            : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
                        }
                        className="w-20 h-20 object-contain mx-auto select-none pointer-events-none"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC]">
                {isZeroConfirmedToday
                  ? 'Día cerrado sin gastos. ¡Muy bien! Todo tu dinero sigue libre.'
                  : 'Hoy no has anotado gastos todavía.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {!isZeroConfirmedToday && (
                  <motion.button
                    type="button"
                    onClick={onOpenAddExpense}
                    whileHover={{ scale: 1.02 }}
                    whileTap={TAP_SCALE}
                    transition={SPRING_SNAPPY}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold cursor-pointer transition-colors"
                  >
                    <span>+ Anotar gasto</span>
                  </motion.button>
                )}
                <motion.button
                  type="button"
                  onClick={onToggleZeroSpendToday}
                  whileHover={{ scale: 1.02 }}
                  whileTap={TAP_SCALE}
                  transition={SPRING_SNAPPY}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full text-sm font-semibold cursor-pointer transition-colors duration-200 ${
                    isZeroConfirmedToday
                      ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                      : 'bg-[#FBEFFA] text-[#59345A] hover:bg-[#F7DDF6] dark:bg-[#2E2233] dark:text-[#DFCAE0] dark:hover:bg-[#3A2B41]'
                  }`}
                >
                  <AnimatePresence initial={false}>
                    {isZeroConfirmedToday && (
                      <motion.span
                        key="zero-check"
                        initial={{ scale: 0, width: 0, opacity: 0 }}
                        animate={{ scale: 1, width: 'auto', opacity: 1 }}
                        exit={{ scale: 0, width: 0, opacity: 0 }}
                        transition={SPRING_SNAPPY}
                        className="inline-flex overflow-hidden"
                      >
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <span>
                    {isZeroConfirmedToday
                      ? 'Hoy no gasté nada (confirmado)'
                      : 'Hoy no gasté nada'}
                  </span>
                </motion.button>
              </div>
            </motion.div>
          ) : (
            <motion.ul
              key="today-list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              data-testid="today-expense-list"
              className="divide-y divide-[#F3EAF2] dark:divide-[#2E2434]"
            >
              <AnimatePresence initial={false}>
                {todayExpenses.map((exp) => {
                  const Icon = getSegmentIcon(exp.description);
                  return (
                    <motion.li
                      key={exp.id}
                      layout="position"
                      initial={{ opacity: 0, y: -10, scale: 0.98 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        transition: { duration: 0.24, ease: EASE_FLUID },
                      }}
                      exit={{
                        opacity: 0,
                        x: 20,
                        height: 0,
                        paddingTop: 0,
                        paddingBottom: 0,
                        transition: { duration: 0.2, ease: EASE_FLUID },
                      }}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 overflow-hidden group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-[#FCF0FB] dark:bg-[#2E2233] text-[#6B336A] dark:text-[#F2A8EE] inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                            {exp.description}
                          </p>
                          <p className="text-xs text-[#836A84] dark:text-[#A38FA4]">
                            {exp.time}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6]">
                          -{formatMoney(exp.amount)}
                        </span>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.08 }}
                          whileTap={TAP_ICON}
                          transition={SPRING_SNAPPY}
                          onClick={() => onDeleteExpense(exp.id)}
                          aria-label={`Eliminar gasto ${exp.description}`}
                          className="w-9 h-9 rounded-full text-[#9B839C] hover:text-[#8C4D16] hover:bg-[#FAF1F9] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </motion.button>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </motion.ul>
          )}
        </AnimatePresence>
      </motion.section>
    </motion.div>
  );
};
