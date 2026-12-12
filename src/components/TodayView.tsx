import React, { useMemo } from 'react';
import {
  ArrowLeftRight,
  Bus,
  Check,
  ChevronDown,
  Heart,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import miaCalmImg from '../illustrations/mia-calm.png';
import miaOopsImg from '../illustrations/mia-oops.png';
import { BudgetOverview, BudgetState, DebtDirection, DisplayCurrency, Expense } from '../types/budget';
import {
  convertUsdToBs,
  formatBs,
  formatBsRaw,
  formatDateLongEs,
  formatMoney,
  formatRateEs,
  getFriendlyGreeting,
  resolveFeatures,
} from '../utils/budget';
import { BudgetDataIndex } from '../utils/budgetIndex';
import { RATE_SOURCE_SHORT_LABELS } from '../utils/exchangeRates';
import { DebtsCard } from './DebtsCard';
import { MiaMascot } from './MiaMascot';
import {
  AnimatedMoney,
  CollapsiblePanel,
  EASE_FLUID,
  SPRING_GENTLE,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  maskAmountText,
  staggerContainerVariants,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';
import { RecurringExpensesCard } from './RecurringExpensesCard';
import { SavingsGoalCard } from './SavingsGoalCard';

interface TodayViewProps {
  state: BudgetState;
  overview: BudgetOverview;
  dataIndex: BudgetDataIndex;
  onOpenAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  onToggleZeroSpendToday: () => void;
  onOpenRateModal: () => void;
  onChangeDisplayCurrency: (currency: DisplayCurrency) => void;
  onUpdatePreviousSavings: (amount: number) => void;
  onOpenExtraIncome: () => void;
  onOpenWithdrawSavings: () => void;
  onUpdateSavingsGoal: (name: string, amount: number) => void;
  onAddRecurringExpense: (name: string, amountUsd: number) => void;
  onToggleRecurringPaid: (id: string) => void;
  onDeleteRecurringExpense: (id: string) => void;
  onAddDebt: (debt: {
    person: string;
    note?: string;
    direction: DebtDirection;
    totalAmount: number;
  }) => void;
  onPayDebt: (debtId: string, paymentUsd: number, reflectInBalance: boolean) => void;
  onDeleteDebt: (debtId: string) => void;
}

type IconComponent = React.ComponentType<{ className?: string }>;
const segmentIconCache = new Map<string, IconComponent>();

function getSegmentIcon(description: string): IconComponent {
  const lower = description.toLowerCase();
  const cached = segmentIconCache.get(lower);
  if (cached) return cached;

  let icon: IconComponent = Wallet;
  if (
    lower.includes('comida') ||
    lower.includes('mercado') ||
    lower.includes('pan') ||
    lower.includes('fruta') ||
    lower.includes('almuerzo') ||
    lower.includes('café') ||
    lower.includes('cafe')
  ) {
    icon = Utensils;
  } else if (
    lower.includes('transporte') ||
    lower.includes('pasaje') ||
    lower.includes('bus') ||
    lower.includes('taxi') ||
    lower.includes('uber')
  ) {
    icon = Bus;
  } else if (
    lower.includes('servicio') ||
    lower.includes('saldo') ||
    lower.includes('recarga') ||
    lower.includes('internet') ||
    lower.includes('luz')
  ) {
    icon = Zap;
  } else if (
    lower.includes('gusto') ||
    lower.includes('salida') ||
    lower.includes('helado') ||
    lower.includes('cine')
  ) {
    icon = ShoppingBag;
  } else if (
    lower.includes('salud') ||
    lower.includes('farmacia') ||
    lower.includes('medicina')
  ) {
    icon = Heart;
  }

  if (segmentIconCache.size >= 200) {
    segmentIconCache.clear();
  }
  segmentIconCache.set(lower, icon);
  return icon;
}

export const TodayView: React.FC<TodayViewProps> = React.memo(({
  state,
  overview,
  dataIndex,
  onOpenAddExpense,
  onEditExpense,
  onDeleteExpense,
  onToggleZeroSpendToday,
  onOpenRateModal,
  onChangeDisplayCurrency,
  onUpdatePreviousSavings,
  onOpenExtraIncome,
  onOpenWithdrawSavings,
  onUpdateSavingsGoal,
  onAddRecurringExpense,
  onToggleRecurringPaid,
  onDeleteRecurringExpense,
  onAddDebt,
  onPayDebt,
  onDeleteDebt,
}) => {
  const prefersReduced = useReducedMotion();
  const isPrivate = usePrivacyMode();
  const features = useMemo(
    () => resolveFeatures(state),
    [state.features, state.recurringExpenses, state.savingsGoalAmount, state.debts]
  );

  const todayExpenses = useMemo(() => {
    const list = dataIndex.expensesByDate.get(overview.todayDate);
    return list ? [...list].reverse() : [];
  }, [dataIndex, overview.todayDate]);

  const isZeroConfirmedToday =
    todayExpenses.length === 0 &&
    state.zeroSpendDates.includes(overview.todayDate);

  const hasRate = state.exchangeRate > 0;
  const showInBs = hasRate && state.displayCurrency === 'bs';
  const rateSource = state.exchangeRateSource || 'custom';
  const rateLabel = RATE_SOURCE_SHORT_LABELS[rateSource];

  const isNegativeFree = overview.freeRemaining < -0.005;
  const greeting = useMemo(
    () => getFriendlyGreeting(state.userName, new Date().getHours()),
    [state.userName, overview.todayDate]
  );
  const freeUsdSigned = overview.freeRemaining;
  const freeBsAmount = convertUsdToBs(freeUsdSigned, state.exchangeRate);
  const freeBsText = formatBs(freeUsdSigned, state.exchangeRate);
  const spentTodayBsAmount = convertUsdToBs(overview.spentToday, state.exchangeRate);
  const spentTodayBsText = formatBs(overview.spentToday, state.exchangeRate);

  const handleSwitchCurrency = (next: DisplayCurrency) => {
    if (next === 'bs' && !hasRate) {
      onOpenRateModal();
      return;
    }
    onChangeDisplayCurrency(next);
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      <div className="space-y-2.5">
        <motion.div
          variants={staggerItemVariants}
          className="flex items-center justify-between gap-2 px-1"
        >
          <p className="text-xs font-semibold text-[#704E71] dark:text-[#CBB0CE]">
            {formatDateLongEs(overview.todayDate)}
          </p>

          <motion.button
            type="button"
            onClick={onOpenRateModal}
            whileHover={{ scale: 1.03 }}
            whileTap={TAP_SCALE}
            transition={SPRING_SNAPPY}
            className="inline-flex items-center gap-1 min-h-[32px] px-3 py-1 rounded-full bg-white hover:bg-[#FCF2FB] dark:bg-[#231B27] dark:hover:bg-[#2D2332] border border-[#EFE4EE] dark:border-[#362B3C] text-xs font-semibold text-[#350D36] dark:text-[#F5CCF3] whitespace-nowrap cursor-pointer shrink-0 tabular-nums transition-colors"
          >
            <span>
              {hasRate
                ? `${rateLabel}: ${formatRateEs(state.exchangeRate)}`
                : 'Tasa Bs.'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
          </motion.button>
        </motion.div>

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
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-[#684469] dark:text-[#CFAFCE]">
                {isNegativeFree ? 'Saldo libre superado' : 'Libre para gastar'}
              </p>

              <div
                role="group"
                aria-label="Moneda de visualización"
                className="inline-flex items-center p-0.5 rounded-full bg-white/75 dark:bg-[#1B131E]/75 border border-[#EED3EC] dark:border-[#462E4E] shrink-0"
              >
                <button
                  type="button"
                  onClick={() => handleSwitchCurrency('usd')}
                  aria-pressed={!showInBs}
                  className={`relative min-h-[26px] px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    !showInBs
                      ? 'text-white dark:text-[#350D36]'
                      : 'text-[#6B546C] dark:text-[#C5B4C6]'
                  }`}
                >
                  {!showInBs && (
                    <motion.span
                      layoutId="home-currency-pill"
                      transition={SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                    />
                  )}
                  <span className="relative z-10">$</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchCurrency('bs')}
                  aria-pressed={showInBs}
                  className={`relative min-h-[26px] px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    showInBs
                      ? 'text-white dark:text-[#350D36]'
                      : 'text-[#6B546C] dark:text-[#C5B4C6]'
                  }`}
                >
                  {showInBs && (
                    <motion.span
                      layoutId="home-currency-pill"
                      transition={SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                    />
                  )}
                  <span className="relative z-10">Bs.</span>
                </button>
              </div>
            </div>

            <p
              data-testid="free-remaining-amount"
              className={`mt-1.5 font-display leading-none font-bold tabular-nums tracking-tight transition-colors duration-300 ${
                showInBs ? 'text-[34px]' : 'text-[42px]'
              } ${
                isNegativeFree
                  ? 'text-[#8C4D16] dark:text-[#F0C086]'
                  : 'text-[#350D36] dark:text-[#FDF7FD]'
              }`}
            >
              {showInBs ? (
                <AnimatedMoney value={freeBsAmount} formatter={formatBsRaw} />
              ) : (
                <AnimatedMoney value={freeUsdSigned} />
              )}
            </p>

            <CollapsiblePanel open={Boolean(freeBsText)}>
              {freeBsText && (
                <p
                  data-testid="free-remaining-bs"
                  className={`mt-1.5 text-sm font-semibold tabular-nums ${
                    isNegativeFree
                      ? 'text-[#8C4D16]/85 dark:text-[#F0C086]/85'
                      : 'text-[#7A447B] dark:text-[#E7BCE8]'
                  }`}
                >
                  {showInBs
                    ? `≈ ${maskAmountText(formatMoney(freeUsdSigned), isPrivate)}`
                    : `≈ ${maskAmountText(freeBsText, isPrivate)}`}
                </p>
              )}
            </CollapsiblePanel>

            <CollapsiblePanel open={isNegativeFree}>
              <div className="mt-2.5 rounded-2xl bg-[#FCF4EA]/90 dark:bg-[#2F2316]/90 px-3.5 py-2.5 space-y-2">
                <div className="flex items-center gap-2.5">
                  <motion.img
                    src={miaOopsImg}
                    alt=""
                    aria-hidden="true"
                    initial={prefersReduced ? false : { opacity: 0, scale: 0.86, rotate: -6 }}
                    animate={
                      prefersReduced
                        ? { opacity: 1 }
                        : { opacity: 1, scale: 1, rotate: [0, -5, 4, -2, 0] }
                    }
                    transition={{
                      opacity: { duration: 0.2 },
                      scale: SPRING_SNAPPY,
                      rotate: { duration: 0.65, ease: 'easeInOut' },
                    }}
                    className="w-10 h-10 object-contain shrink-0 select-none pointer-events-none"
                  />
                  <p className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086] leading-snug">
                    Saldo en negativo por {maskAmountText(formatMoney(Math.abs(overview.freeRemaining)), isPrivate)}. Puedes cubrirlo o dejarlo así:
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={onOpenExtraIncome}
                    className="inline-flex items-center gap-1 min-h-[30px] px-3 rounded-full bg-white dark:bg-[#231910] border border-[#EAD4BC] dark:border-[#513C24] text-[11px] font-bold text-[#8C4D16] dark:text-[#F0C086] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3 stroke-[2.6]" aria-hidden="true" />
                    <span>Sumar ingreso</span>
                  </motion.button>
                  {overview.totalSaved > 0 && (
                    <motion.button
                      type="button"
                      whileTap={TAP_SCALE}
                      onClick={onOpenWithdrawSavings}
                      className="min-h-[30px] px-3 rounded-full bg-[#8C4D16] hover:bg-[#7A4212] text-white text-[11px] font-bold cursor-pointer transition-colors"
                    >
                      Usar ahorro
                    </motion.button>
                  )}
                </div>
              </div>
            </CollapsiblePanel>
          </div>

          <div className="pt-3 border-t border-[#EBCBE9]/80 dark:border-[#4D3456] flex items-center justify-between gap-2 text-xs text-[#5F3C60] dark:text-[#D5BCD7]">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              {features.recurringExpenses && overview.recurringTotal > 0 && (
                <>
                  <span>
                    Fijos:{' '}
                    <strong className="tabular-nums text-[#350D36] dark:text-white">
                      {showInBs ? (
                        <AnimatedMoney
                          value={convertUsdToBs(overview.recurringTotal, state.exchangeRate)}
                          formatter={formatBsRaw}
                        />
                      ) : (
                        <AnimatedMoney value={overview.recurringTotal} />
                      )}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>
                Ahorro:{' '}
                <strong
                  data-testid="protected-savings-amount"
                  className="tabular-nums text-[#350D36] dark:text-white"
                >
                  {showInBs ? (
                    <AnimatedMoney
                      value={convertUsdToBs(overview.savingsTarget, state.exchangeRate)}
                      formatter={formatBsRaw}
                    />
                  ) : (
                    <AnimatedMoney value={overview.savingsTarget} />
                  )}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Gastado:{' '}
                <strong className="tabular-nums text-[#350D36] dark:text-white">
                  {showInBs ? (
                    <AnimatedMoney
                      value={convertUsdToBs(overview.totalSpent, state.exchangeRate)}
                      formatter={formatBsRaw}
                    />
                  ) : (
                    <AnimatedMoney value={overview.totalSpent} />
                  )}
                </strong>
              </span>
            </div>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={onOpenExtraIncome}
              className="inline-flex items-center gap-1 px-3 min-h-[28px] rounded-full bg-white/80 hover:bg-white dark:bg-[#1B131E]/80 dark:hover:bg-[#1B131E] border border-[#EED3EC] dark:border-[#462E4E] font-bold text-[#350D36] dark:text-[#F5A8F1] whitespace-nowrap cursor-pointer transition-colors shrink-0"
            >
              <Plus className="w-3 h-3 stroke-[2.6]" aria-hidden="true" />
              <span>Ingreso</span>
            </motion.button>
          </div>
        </motion.section>
      </div>

      {features.recurringExpenses && (
        <RecurringExpensesCard
          items={state.recurringExpenses || []}
          activeMonthKey={overview.activeMonthKey}
          recurringTotal={overview.recurringTotal}
          recurringPaidCount={overview.recurringPaidCount}
          exchangeRate={state.exchangeRate}
          showInBs={showInBs}
          onAddRecurringExpense={onAddRecurringExpense}
          onToggleRecurringPaid={onToggleRecurringPaid}
          onDeleteRecurringExpense={onDeleteRecurringExpense}
        />
      )}

      {features.debtsTracker && (
        <DebtsCard
          debts={state.debts || []}
          exchangeRate={state.exchangeRate}
          showInBs={showInBs}
          onAddDebt={onAddDebt}
          onPayDebt={onPayDebt}
          onDeleteDebt={onDeleteDebt}
        />
      )}

      <SavingsGoalCard
        overview={overview}
        savingsGoalName={state.savingsGoalName || ''}
        savingsGoalAmount={state.savingsGoalAmount || 0}
        showGoalFeature={features.savingsGoal}
        recurringEnabled={features.recurringExpenses}
        exchangeRate={state.exchangeRate}
        showInBs={showInBs}
        onUpdatePreviousSavings={onUpdatePreviousSavings}
        onOpenWithdrawSavings={onOpenWithdrawSavings}
        onUpdateSavingsGoal={onUpdateSavingsGoal}
      />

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
                {showInBs ? (
                  <AnimatedMoney
                    value={spentTodayBsAmount}
                    formatter={formatBsRaw}
                  />
                ) : (
                  <AnimatedMoney value={overview.spentToday} />
                )}
              </span>
              {spentTodayBsText && overview.spentToday > 0 && (
                <p className="text-[11px] font-medium tabular-nums text-[#836A84] dark:text-[#B9A4BA]">
                  {showInBs
                    ? `≈ ${maskAmountText(formatMoney(overview.spentToday), isPrivate)}`
                    : `≈ ${maskAmountText(spentTodayBsText, isPrivate)}`}
                </p>
              )}
            </div>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={onOpenAddExpense}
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
                        animate={
                          prefersReduced
                            ? undefined
                            : { y: [0, -3, 0], rotate: [-1.4, 1.4, -1.4] }
                        }
                        whileTap={prefersReduced ? undefined : { scale: 0.92, rotate: 4 }}
                        transition={
                          prefersReduced
                            ? undefined
                            : { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
                        }
                        className="w-20 h-20 object-contain mx-auto select-none cursor-pointer"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC]">
                {isZeroConfirmedToday
                  ? 'Día cerrado sin gastos. ¡Muy bien! Todo tu dinero sigue libre.'
                  : state.expenses.length === 0
                    ? 'Cuando compres algo, anótalo en 3 segundos con el botón + de abajo.'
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
                  const Icon = exp.isP2P ? ArrowLeftRight : getSegmentIcon(exp.description);
                  const expBsLabel = exp.amountBs
                    ? formatBsRaw(exp.amountBs)
                    : hasRate && showInBs
                      ? formatBs(exp.amount, state.exchangeRate)
                      : null;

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
                          <div className="flex items-center gap-1.5 min-w-0">
                            {exp.isP2P && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[#FCE8FB] dark:bg-[#3A2240] text-[10px] font-bold text-[#8E388B] dark:text-[#F5A8F1] shrink-0">
                                P2P
                              </span>
                            )}
                            <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                              {exp.isP2P && exp.p2pReason
                                ? `Motivo: ${exp.p2pReason}`
                                : exp.description}
                            </p>
                          </div>
                          <p className="text-xs text-[#836A84] dark:text-[#A38FA4] tabular-nums truncate">
                            {exp.time}
                            {exp.amountBs && !showInBs && expBsLabel
                              ? ` · ${maskAmountText(expBsLabel, isPrivate)}`
                              : ''}
                            {showInBs
                              ? ` · ${maskAmountText(formatMoney(exp.amount), isPrivate)}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] mr-0.5">
                          {showInBs && expBsLabel
                            ? `-${maskAmountText(expBsLabel, isPrivate)}`
                            : `-${maskAmountText(formatMoney(exp.amount), isPrivate)}`}
                        </span>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.08 }}
                          whileTap={TAP_ICON}
                          transition={SPRING_SNAPPY}
                          onClick={() => onEditExpense(exp)}
                          aria-label={`Editar gasto ${exp.description}`}
                          className="w-8 h-8 rounded-full text-[#9B839C] hover:text-[#6B336A] hover:bg-[#FAF1F9] dark:hover:text-[#F5A8F1] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </motion.button>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.08 }}
                          whileTap={TAP_ICON}
                          transition={SPRING_SNAPPY}
                          onClick={() => onDeleteExpense(exp.id)}
                          aria-label={`Eliminar gasto ${exp.description}`}
                          className="w-8 h-8 rounded-full text-[#9B839C] hover:text-[#8C4D16] hover:bg-[#FAF1F9] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
});
