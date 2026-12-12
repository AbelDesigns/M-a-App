import React, { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BudgetOverview, BudgetState, Expense } from '../types/budget';
import {
  computeExpenseBreakdown,
  computeSavingsGoalMetrics,
  computeSavingsProjection,
  formatBs,
  formatDateLongEs,
  formatDateShortEs,
  formatMoney,
  formatMoneyCompact,
  resolveFeatures,
  roundMoney,
} from '../utils/budget';
import { BudgetDataIndex } from '../utils/budgetIndex';
import { EnvelopeBreakdownChart } from './EnvelopeBreakdownChart';
import { MiaMascot } from './MiaMascot';
import {
  AnimatedMoney,
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_SCALE,
  maskAmountText,
  staggerContainerVariants,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';
import { UnifiedHistoryCard } from './UnifiedHistoryCard';

interface SummaryViewProps {
  state: BudgetState;
  overview: BudgetOverview;
  dataIndex: BudgetDataIndex;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  onDeleteIncomeEntry: (incomeId: string) => void;
  onUpdatePreviousSavings: (amount: number) => void;
  onImportState: (imported: BudgetState) => void;
}

type ChartPeriodMode = '7d' | 'monthly';

const EMPTY_EXPENSES: Expense[] = [];

export const SummaryView: React.FC<SummaryViewProps> = React.memo(({
  state,
  overview,
  dataIndex,
  onEditExpense,
  onDeleteExpense,
  onDeleteIncomeEntry,
  onUpdatePreviousSavings,
  onImportState,
}) => {
  const isPrivate = usePrivacyMode();
  const [periodMode, setPeriodMode] = useState<ChartPeriodMode>('7d');
  const [selectedDayDate, setSelectedDayDate] = useState<string>(
    overview.todayDate
  );
  const defaultMonthKey =
    overview.recentMonths[overview.recentMonths.length - 1]?.monthKey ||
    overview.todayDate.slice(0, 7);
  const [selectedMonthKey, setSelectedMonthKey] =
    useState<string>(defaultMonthKey);
  const [prevEditorOpen, setPrevEditorOpen] = useState(false);
  const [prevDraft, setPrevDraft] = useState(
    state.previousSavings > 0 ? String(state.previousSavings) : ''
  );
  const [prevError, setPrevError] = useState<string | null>(null);

  const handleSavePrev = (e: React.FormEvent) => {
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
      setPrevError('Escribe un monto de $0 o mayor.');
      return;
    }
    onUpdatePreviousSavings(roundMoney(parsed));
    setPrevEditorOpen(false);
    setPrevError(null);
  };

  const selectedDay = useMemo(
    () =>
      overview.recentDays.find((d) => d.date === selectedDayDate) ||
      overview.recentDays[overview.recentDays.length - 1],
    [overview.recentDays, selectedDayDate]
  );

  const selectedMonth = useMemo(
    () =>
      overview.recentMonths.find((m) => m.monthKey === selectedMonthKey) ||
      overview.recentMonths[overview.recentMonths.length - 1],
    [overview.recentMonths, selectedMonthKey]
  );

  const selectedDayExpenses =
    dataIndex.expensesByDate.get(selectedDay.date) ?? EMPTY_EXPENSES;

  const selectedMonthExpenses =
    dataIndex.expensesByMonth.get(selectedMonth.monthKey) ?? EMPTY_EXPENSES;

  const periodExpenses = useMemo(() => {
    if (periodMode === 'monthly') {
      return selectedMonthExpenses;
    }
    const result: Expense[] = [];
    for (const day of overview.recentDays) {
      const items = dataIndex.expensesByDate.get(day.date);
      if (items) {
        result.push(...items);
      }
    }
    return result;
  }, [periodMode, selectedMonthExpenses, overview.recentDays, dataIndex]);

  const activePeriodSpent =
    periodMode === 'monthly' ? selectedMonth.spent : overview.spentLast7Days;

  const activePeriodLabel =
    periodMode === 'monthly' ? selectedMonth.labelLong : 'Últimos 7 días';

  const activePeriodBs = formatBs(activePeriodSpent, state.exchangeRate);
  const totalSavedBs = formatBs(overview.totalSaved, state.exchangeRate);

  const activeBreakdown = useMemo(
    () => computeExpenseBreakdown(periodExpenses),
    [periodExpenses]
  );

  const maxDaySpend = useMemo(
    () => Math.max(...overview.recentDays.map((d) => d.spent), 10),
    [overview.recentDays]
  );

  const maxMonthSpend = useMemo(
    () => Math.max(...overview.recentMonths.map((m) => m.spent), 10),
    [overview.recentMonths]
  );

  const features = useMemo(
    () => resolveFeatures(state),
    [state.features, state.recurringExpenses, state.savingsGoalAmount, state.debts]
  );

  const activeGoalAmount =
    features.savingsGoal && state.savingsGoalAmount && state.savingsGoalAmount > 0
      ? state.savingsGoalAmount
      : 0;

  const goalMetrics = useMemo(
    () =>
      activeGoalAmount > 0
        ? computeSavingsGoalMetrics(overview.totalSaved, activeGoalAmount)
        : null,
    [overview.totalSaved, activeGoalAmount]
  );

  const savingsProjection = useMemo(
    () =>
      computeSavingsProjection(
        overview.totalSaved,
        overview.savingsTarget,
        activeGoalAmount,
        overview.todayDate
      ),
    [overview.totalSaved, overview.savingsTarget, activeGoalAmount, overview.todayDate]
  );

  const projectionBars = useMemo(() => {
    const maxVal = Math.max(
      activeGoalAmount,
      savingsProjection.milestones[savingsProjection.milestones.length - 1]
        ?.projectedTotal || 1
    );
    return savingsProjection.milestones.map((m) => ({
      ...m,
      widthPct: Math.min(100, Math.max(14, Math.round((m.projectedTotal / maxVal) * 100))),
      reachesGoal:
        activeGoalAmount > 0 && m.projectedTotal >= activeGoalAmount - 0.005,
    }));
  }, [savingsProjection.milestones, activeGoalAmount]);

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="daily-chart-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-5 transition-colors duration-300"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#7A617B] dark:text-[#B9A4BA]">
              {periodMode === '7d'
                ? 'Gastos de los últimos 7 días'
                : `Gastos de ${selectedMonth.labelLong}`}
            </p>
            <h1
              id="daily-chart-heading"
              data-testid="period-spent-amount"
              className="mt-0.5 font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8]"
            >
              <AnimatedMoney value={activePeriodSpent} />
            </h1>
            {activePeriodBs && (
              <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6]">
                ≈ {maskAmountText(activePeriodBs, isPrivate)}
              </p>
            )}
          </div>

          <div
            role="group"
            aria-label="Cambiar período de gastos"
            className="inline-flex items-center p-1 rounded-full bg-[#FAF0FA] dark:bg-[#2D2232] shrink-0"
          >
            <button
              type="button"
              onClick={() => setPeriodMode('7d')}
              aria-pressed={periodMode === '7d'}
              className={`relative min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                periodMode === '7d'
                  ? 'text-white dark:text-[#350D36]'
                  : 'text-[#6B546C] dark:text-[#C5B4C6] hover:text-[#350D36] dark:hover:text-[#F6EFF6]'
              }`}
            >
              {periodMode === '7d' && (
                <motion.span
                  layoutId="summary-period-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                />
              )}
              <span className="relative z-10">7 días</span>
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              aria-pressed={periodMode === 'monthly'}
              className={`relative min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                periodMode === 'monthly'
                  ? 'text-white dark:text-[#350D36]'
                  : 'text-[#6B546C] dark:text-[#C5B4C6] hover:text-[#350D36] dark:hover:text-[#F6EFF6]'
              }`}
            >
              {periodMode === 'monthly' && (
                <motion.span
                  layoutId="summary-period-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                />
              )}
              <span className="relative z-10">Mensual</span>
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {periodMode === '7d' ? (
            <motion.div
              key="chart-7d"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_FLUID }}
              className="space-y-5"
            >
              <div className="grid grid-cols-7 gap-2 items-end h-44 pt-6">
                {overview.recentDays.map((day, idx) => {
                  const active = day.date === selectedDay.date;
                  const heightPct =
                    day.spent > 0
                      ? Math.max(16, Math.round((day.spent / maxDaySpend) * 100))
                      : 8;

                  return (
                    <motion.button
                      key={day.date}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => setSelectedDayDate(day.date)}
                      aria-pressed={active}
                      aria-label={`Ver ${formatDateLongEs(day.date)}, gastado ${formatMoney(day.spent)}`}
                      className="h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
                    >
                      <span
                        className={`text-[11px] font-bold tabular-nums h-4 leading-4 transition-colors duration-200 ${
                          active
                            ? 'text-[#350D36] dark:text-[#F5A8F1]'
                            : 'text-transparent group-hover:text-[#7A617B]'
                        }`}
                      >
                        {isPrivate
                          ? '$••'
                          : day.spent > 0
                            ? formatMoneyCompact(day.spent)
                            : '$0'}
                      </span>

                      <div className="w-full flex-1 flex items-end justify-center">
                        <motion.div
                          initial={{ height: '0%' }}
                          animate={{
                            height: `${heightPct}%`,
                            scaleX: active ? 1.05 : 1,
                          }}
                          transition={{
                            height: {
                              duration: 0.42,
                              delay: idx * 0.028,
                              ease: EASE_FLUID,
                            },
                            scaleX: SPRING_SNAPPY,
                          }}
                          className={`w-full max-w-[34px] rounded-t-full rounded-b-lg transition-colors duration-200 ${
                            active
                              ? 'bg-[#EE9AF0] dark:bg-[#EE9AF0]'
                              : day.spent > 0
                                ? 'bg-[#F8E2F9] group-hover:bg-[#F3CDF5] dark:bg-[#35243A] dark:group-hover:bg-[#46304D]'
                                : 'bg-[#F3EDF3] dark:bg-[#28202C]'
                          }`}
                        />
                      </div>

                      <span
                        className={`text-[11px] font-semibold transition-colors duration-200 ${
                          active
                            ? 'text-[#350D36] dark:text-[#F5A8F1]'
                            : 'text-[#8C778D] dark:text-[#9C889E]'
                        }`}
                      >
                        {day.labelShort}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-[#F3EAF2] dark:border-[#2E2434]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selectedDay.date}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: EASE_FLUID }}
                    className="space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-bold text-[#350D36] dark:text-[#F6EFF6]">
                        {formatDateLongEs(selectedDay.date)}
                        {selectedDay.isToday ? ' (Hoy)' : ''}
                      </span>
                      <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                        {maskAmountText(formatMoney(selectedDay.spent), isPrivate)}
                      </span>
                    </div>

                    {selectedDayExpenses.length === 0 ? (
                      <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC]">
                        {selectedDay.isZeroConfirmed
                          ? 'Día sin gastos confirmado.'
                          : 'No anotaste gastos este día.'}
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {selectedDayExpenses.map((exp) => (
                          <li
                            key={exp.id}
                            className="flex items-center justify-between gap-2 text-xs text-[#59345A] dark:text-[#DECADE]"
                          >
                            <span className="truncate">
                              {exp.description} ·{' '}
                              <span className="text-[#8C778D] dark:text-[#A38FA4]">
                                {exp.time}
                              </span>
                            </span>
                            <span className="font-semibold tabular-nums shrink-0">
                              -{maskAmountText(formatMoney(exp.amount), isPrivate)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="chart-monthly"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_FLUID }}
              className="space-y-5"
            >
              <div
                data-testid="monthly-bars-chart"
                className="grid grid-cols-6 gap-2 items-end h-44 pt-6"
              >
                {overview.recentMonths.map((month, idx) => {
                  const active = month.monthKey === selectedMonth.monthKey;
                  const heightPct =
                    month.spent > 0
                      ? Math.max(
                          16,
                          Math.round((month.spent / maxMonthSpend) * 100)
                        )
                      : 8;

                  return (
                    <motion.button
                      key={month.monthKey}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => setSelectedMonthKey(month.monthKey)}
                      aria-pressed={active}
                      aria-label={`Ver ${month.labelLong}, gastado ${formatMoney(month.spent)}`}
                      className="h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
                    >
                      <span
                        className={`text-[11px] font-bold tabular-nums h-4 leading-4 transition-colors duration-200 ${
                          active
                            ? 'text-[#350D36] dark:text-[#F5A8F1]'
                            : 'text-transparent group-hover:text-[#7A617B]'
                        }`}
                      >
                        {isPrivate
                          ? '$••'
                          : month.spent > 0
                            ? formatMoneyCompact(month.spent)
                            : '$0'}
                      </span>

                      <div className="w-full flex-1 flex items-end justify-center">
                        <motion.div
                          initial={{ height: '0%' }}
                          animate={{
                            height: `${heightPct}%`,
                            scaleX: active ? 1.05 : 1,
                          }}
                          transition={{
                            height: {
                              duration: 0.42,
                              delay: idx * 0.032,
                              ease: EASE_FLUID,
                            },
                            scaleX: SPRING_SNAPPY,
                          }}
                          className={`w-full max-w-[38px] rounded-t-full rounded-b-lg transition-colors duration-200 ${
                            active
                              ? 'bg-[#EE9AF0] dark:bg-[#EE9AF0]'
                              : month.spent > 0
                                ? 'bg-[#F8E2F9] group-hover:bg-[#F3CDF5] dark:bg-[#35243A] dark:group-hover:bg-[#46304D]'
                                : 'bg-[#F3EDF3] dark:bg-[#28202C]'
                          }`}
                        />
                      </div>

                      <span
                        className={`text-[11px] font-semibold transition-colors duration-200 ${
                          active
                            ? 'text-[#350D36] dark:text-[#F5A8F1]'
                            : 'text-[#8C778D] dark:text-[#9C889E]'
                        }`}
                      >
                        {month.labelShort}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-[#F3EAF2] dark:border-[#2E2434]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selectedMonth.monthKey}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: EASE_FLUID }}
                    className="space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-bold text-[#350D36] dark:text-[#F6EFF6]">
                        {selectedMonth.labelLong}
                        {selectedMonth.isCurrentMonth ? ' (Este mes)' : ''}
                      </span>
                      <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                        {selectedMonth.expensesCount}{' '}
                        {selectedMonth.expensesCount === 1 ? 'gasto' : 'gastos'}
                      </span>
                    </div>

                    {selectedMonthExpenses.length === 0 ? (
                      <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC]">
                        No anotaste gastos en este mes.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {selectedMonthExpenses.map((exp) => (
                          <li
                            key={exp.id}
                            className="flex items-center justify-between gap-2 text-xs text-[#59345A] dark:text-[#DECADE]"
                          >
                            <span className="truncate">
                              {exp.description} ·{' '}
                              <span className="text-[#8C778D] dark:text-[#A38FA4]">
                                {formatDateShortEs(exp.date)} · {exp.time}
                              </span>
                            </span>
                            <span className="font-semibold tabular-nums shrink-0">
                              -{maskAmountText(formatMoney(exp.amount), isPrivate)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      <motion.section
        variants={staggerItemVariants}
        aria-label="Resumen de ahorro total"
        className="rounded-[28px] p-5 bg-[#350D36] dark:bg-[#2A172D] text-white space-y-4 transition-colors duration-300"
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              {overview.totalSaved > 0 && (
                <MiaMascot
                  variant="celebrating"
                  className="w-16 h-16 shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#E8C8E9]">
                  Total guardado en ahorro
                </p>
                <p
                  data-testid="summary-savings-amount"
                  className="mt-0.5 font-display text-3xl font-bold tabular-nums text-white"
                >
                  <AnimatedMoney value={overview.totalSaved} />
                </p>
                {totalSavedBs && (
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#F7B6F4]">
                    ≈ {maskAmountText(totalSavedBs, isPrivate)}
                  </p>
                )}
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={TAP_SCALE}
              transition={SPRING_SNAPPY}
              onClick={() => {
                setPrevDraft(
                  state.previousSavings > 0 ? String(state.previousSavings) : ''
                );
                setPrevError(null);
                setPrevEditorOpen((open) => !open);
              }}
              aria-expanded={prevEditorOpen}
              className="min-h-[34px] px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold text-[#FCE6FC] whitespace-nowrap cursor-pointer shrink-0 transition-colors"
            >
              {overview.previousSavings > 0
                ? 'Editar previo'
                : '+ Ahorro previo'}
            </motion.button>
          </div>

          <p className="text-xs text-[#D8B4D9] tabular-nums">
            {overview.previousSavings > 0
              ? `${maskAmountText(formatMoney(overview.previousSavings), isPrivate)} previo + ${maskAmountText(formatMoney(overview.savingsTarget), isPrivate)} apartados este mes`
              : `${maskAmountText(formatMoney(overview.savingsTarget), isPrivate)} apartados de tus ingresos de este mes`}
          </p>

          {goalMetrics && (
            <div className="pt-1 space-y-1.5">
              <div className="flex items-start justify-between gap-2 text-xs tabular-nums">
                <div className="min-w-0">
                  <p className="font-semibold text-[#FCE6FC] leading-snug break-words">
                    {(state.savingsGoalName || 'Mi meta de ahorro').trim()}
                  </p>
                  <p className="text-[11px] text-[#D8B4D9]">
                    Meta: {maskAmountText(formatMoney(activeGoalAmount), isPrivate)}
                  </p>
                </div>
                <span className="font-bold text-[#F7B6F4] shrink-0">
                  {goalMetrics.rawPercent}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#F5A8F1] to-[#FBD5F9]"
                  initial={{ width: 0 }}
                  animate={{ width: `${goalMetrics.barPercent}%` }}
                  transition={{ duration: 0.55, ease: EASE_FLUID }}
                />
              </div>
              <p className="text-[11px] text-[#E8C8E9] tabular-nums">
                {goalMetrics.surplusAmount > 0.005
                  ? `¡Meta superada! +${maskAmountText(formatMoney(goalMetrics.surplusAmount), isPrivate)} extra (+${goalMetrics.surplusPercent}%)`
                  : goalMetrics.isReached
                    ? '¡Meta lograda!'
                    : `Te faltan ${maskAmountText(formatMoney(goalMetrics.remainingAmount), isPrivate)} para alcanzarla`}
              </p>
            </div>
          )}

          <CollapsiblePanel open={prevEditorOpen}>
            <form
              onSubmit={handleSavePrev}
              className="pt-2 border-t border-white/15 space-y-2"
              noValidate
            >
              <label
                htmlFor="summary-prev-savings-input"
                className="block text-xs font-medium text-[#F5DCF6]"
              >
                Ahorro previo (antes de este mes)
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white/10 border border-white/20 focus-within:border-[#F5A8F1] transition-colors">
                  <span className="text-sm font-bold text-[#E8C8E9]">$</span>
                  <input
                    id="summary-prev-savings-input"
                    type="text"
                    inputMode="decimal"
                    value={prevDraft}
                    onChange={(e) => {
                      setPrevDraft(e.target.value);
                      setPrevError(null);
                    }}
                    placeholder="Ej: 300"
                    className="w-full bg-transparent text-sm font-bold tabular-nums text-white placeholder:text-white/45 focus:outline-none"
                  />
                </div>
                <motion.button
                  type="submit"
                  whileTap={TAP_SCALE}
                  transition={SPRING_SNAPPY}
                  className="min-h-[38px] px-3.5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  Guardar
                </motion.button>
              </div>
              <FeedbackBanner
                message={prevError}
                role="alert"
                className="text-xs text-[#F7C88B]"
              />
            </form>
          </CollapsiblePanel>
        </div>

        {overview.savingsTarget > 0 && (
          <div className="pt-3 border-t border-white/15 space-y-2.5">
            <div className="flex items-start justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#FCE6FC]">
                <TrendingUp className="w-3.5 h-3.5 text-[#F5A8F1] shrink-0" aria-hidden="true" />
                <span>Proyección de tu ahorro</span>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-[#E8C8E9] shrink-0">
                +{maskAmountText(formatMoney(overview.savingsTarget), isPrivate)}/mes
              </span>
            </div>

            {activeGoalAmount > 0 &&
              savingsProjection.monthsToGoal !== null &&
              savingsProjection.monthsToGoal > 0 && (
                <p className="text-xs text-[#F7B6F4] font-semibold">
                  A este ritmo llegas a tu meta en{' '}
                  {savingsProjection.monthsToGoal}{' '}
                  {savingsProjection.monthsToGoal === 1 ? 'mes' : 'meses'}
                  {savingsProjection.estimatedMonthLabel
                    ? ` (${savingsProjection.estimatedMonthLabel})`
                    : ''}
                  .
                </p>
              )}

            <div className="space-y-2">
              {projectionBars.map((m, idx) => (
                <div key={m.monthsAhead} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-[#E8C8E9]">En {m.label}</span>
                    <span className="font-bold text-white">
                      {maskAmountText(formatMoney(m.projectedTotal), isPrivate)}
                      {m.reachesGoal && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[#F7B6F4]">
                          · ¡Meta!
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/12 overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${
                        m.reachesGoal
                          ? 'bg-gradient-to-r from-[#F5A8F1] to-[#FDE2FC]'
                          : 'bg-[#F5A8F1]/80'
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${m.widthPct}%` }}
                      transition={{
                        duration: 0.5,
                        delay: idx * 0.08,
                        ease: EASE_FLUID,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-white/15 grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-[#D8B4D9]">Promedio diario</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-white">
              <AnimatedMoney value={overview.averageDailySpend} />
            </p>
          </div>
          <div>
            <p className="text-[#D8B4D9]">Días sin gastar</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[#F7B6F4]">
              {overview.zeroSpendDaysCount}{' '}
              {overview.zeroSpendDaysCount === 1 ? 'día' : 'días'}
            </p>
          </div>
        </div>
      </motion.section>

      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="breakdown-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3 transition-colors duration-300"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="breakdown-heading"
            className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]"
          >
            ¿En qué se fue el dinero?
          </h2>
          <span className="text-xs font-medium text-[#7A617B] dark:text-[#BBA7BC] whitespace-nowrap">
            {activePeriodLabel}
          </span>
        </div>

        <EnvelopeBreakdownChart
          items={activeBreakdown}
          totalSpent={activePeriodSpent}
          periodLabel={activePeriodLabel}
          darkMode={state.darkMode}
        />
      </motion.section>

      <UnifiedHistoryCard
        state={state}
        todayDate={overview.todayDate}
        dataIndex={dataIndex}
        onEditExpense={onEditExpense}
        onDeleteExpense={onDeleteExpense}
        onDeleteIncomeEntry={onDeleteIncomeEntry}
        onImportState={onImportState}
      />
    </motion.div>
  );
});
