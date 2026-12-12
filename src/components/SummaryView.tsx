import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Pencil,
  Search,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BudgetOverview, BudgetState, Expense, IncomeEntry } from '../types/budget';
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
import miaOopsImg from '../illustrations/mia-oops.png';
import { EnvelopeBreakdownChart } from './EnvelopeBreakdownChart';
import { MiaMascot } from './MiaMascot';
import { exportBudgetBackup, parseBudgetState } from '../utils/storage';
import {
  AnimatedMoney,
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  maskAmountText,
  staggerContainerVariants,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';

interface SummaryViewProps {
  state: BudgetState;
  overview: BudgetOverview;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  onDeleteIncomeEntry: (incomeId: string) => void;
  onUpdatePreviousSavings: (amount: number) => void;
  onImportState: (imported: BudgetState) => void;
}

type ChartPeriodMode = '7d' | 'monthly';
type HistoryFilterMode = 'all' | 'expenses' | 'incomes';

type UnifiedHistoryItem =
  | { kind: 'expense'; date: string; time: string; item: Expense }
  | { kind: 'income'; date: string; time: string; item: IncomeEntry };

export const SummaryView: React.FC<SummaryViewProps> = React.memo(({
  state,
  overview,
  onEditExpense,
  onDeleteExpense,
  onDeleteIncomeEntry,
  onUpdatePreviousSavings,
  onImportState,
}) => {
  const isPrivate = usePrivacyMode();
  const [periodMode, setPeriodMode] = useState<ChartPeriodMode>('7d');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterMode>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [selectedDayDate, setSelectedDayDate] = useState<string>(
    overview.todayDate
  );
  const defaultMonthKey =
    overview.recentMonths[overview.recentMonths.length - 1]?.monthKey ||
    overview.todayDate.slice(0, 7);
  const [selectedMonthKey, setSelectedMonthKey] =
    useState<string>(defaultMonthKey);
  const [searchQuery, setSearchQuery] = useState('');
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

  const selectedDay =
    overview.recentDays.find((d) => d.date === selectedDayDate) ||
    overview.recentDays[overview.recentDays.length - 1];

  const selectedMonth =
    overview.recentMonths.find((m) => m.monthKey === selectedMonthKey) ||
    overview.recentMonths[overview.recentMonths.length - 1];

  const selectedDayExpenses = useMemo(
    () => state.expenses.filter((e) => e.date === selectedDay.date),
    [state.expenses, selectedDay.date]
  );

  const selectedMonthExpenses = useMemo(
    () =>
      state.expenses
        .filter((e) => e.date.startsWith(selectedMonth.monthKey))
        .slice()
        .sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.time.localeCompare(a.time);
        }),
    [state.expenses, selectedMonth.monthKey]
  );

  const last7DayKeys = useMemo(
    () => new Set(overview.recentDays.map((d) => d.date)),
    [overview.recentDays]
  );

  const periodExpenses = useMemo(() => {
    if (periodMode === 'monthly') {
      return selectedMonthExpenses;
    }
    return state.expenses.filter((e) => last7DayKeys.has(e.date));
  }, [periodMode, selectedMonthExpenses, state.expenses, last7DayKeys]);

  const activePeriodSpent =
    periodMode === 'monthly' ? selectedMonth.spent : overview.spentLast7Days;

  const activePeriodLabel =
    periodMode === 'monthly' ? selectedMonth.labelLong : 'Últimos 7 días';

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

  const features = resolveFeatures(state);
  const activeGoalAmount =
    features.savingsGoal && state.savingsGoalAmount && state.savingsGoalAmount > 0
      ? state.savingsGoalAmount
      : 0;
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

  const incomeEntries = useMemo(
    () => state.incomeEntries || [],
    [state.incomeEntries]
  );

  const totalRecordedIncomes = useMemo(
    () =>
      roundMoney(
        incomeEntries.reduce((sum, inc) => sum + Math.max(0, inc.amount), 0)
      ),
    [incomeEntries]
  );

  const totalRecordedExpenses = useMemo(
    () =>
      roundMoney(
        state.expenses.reduce((sum, exp) => sum + Math.max(0, exp.amount), 0)
      ),
    [state.expenses]
  );

  const filteredHistory = useMemo<UnifiedHistoryItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const combined: UnifiedHistoryItem[] = [];

    if (historyFilter === 'all' || historyFilter === 'expenses') {
      for (const exp of state.expenses) {
        const matches =
          !q ||
          exp.description.toLowerCase().includes(q) ||
          (exp.p2pReason ? exp.p2pReason.toLowerCase().includes(q) : false) ||
          (exp.isP2P && 'p2p'.includes(q));
        if (matches) {
          combined.push({ kind: 'expense', date: exp.date, time: exp.time, item: exp });
        }
      }
    }

    if (historyFilter === 'all' || historyFilter === 'incomes') {
      for (const inc of incomeEntries) {
        const matches =
          !q ||
          inc.description.toLowerCase().includes(q) ||
          'ingreso'.includes(q);
        if (matches) {
          combined.push({ kind: 'income', date: inc.date, time: inc.time, item: inc });
        }
      }
    }

    return combined.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.time.localeCompare(a.time);
    });
  }, [state.expenses, incomeEntries, searchQuery, historyFilter]);

  const handleExportJson = () => {
    setBackupError(null);
    void exportBudgetBackup(state, overview.todayDate)
      .then((mode) => {
        setBackupMessage(
          mode === 'shared'
            ? 'Copia lista para guardar o compartir.'
            : 'Copia (.json) descargada.'
        );
        window.setTimeout(() => setBackupMessage(null), 2600);
      })
      .catch(() => {
        setBackupError('No se pudo exportar la copia en este momento.');
      });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBudgetState(text);
      if (!parsed) {
        setBackupError('Ese archivo no parece ser una copia válida de Mía.');
        return;
      }
      setBackupError(null);
      onImportState(parsed);
      setBackupMessage('Copia restaurada correctamente.');
      window.setTimeout(() => setBackupMessage(null), 2600);
    } catch {
      setBackupError('No se pudo leer el archivo seleccionado.');
    }
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* CARD 1: 7-Day OR Monthly Rounded Bar Chart */}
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
            {formatBs(activePeriodSpent, state.exchangeRate) && (
              <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6]">
                ≈ {maskAmountText(formatBs(activePeriodSpent, state.exchangeRate)!, isPrivate)}
              </p>
            )}
          </div>

          {/* Segmented Toggle: 7 días | Mensual */}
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

        {/* Chart Bars */}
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

              {/* Selected Day Detail */}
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

              {/* Selected Month Detail */}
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

      {/* CARD 2: Deep Velvety Plum Total Accumulated Savings Highlight */}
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
                {formatBs(overview.totalSaved, state.exchangeRate) && (
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#F7B6F4]">
                    ≈ {maskAmountText(formatBs(overview.totalSaved, state.exchangeRate)!, isPrivate)}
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

          {features.savingsGoal && state.savingsGoalAmount && state.savingsGoalAmount > 0 ? (() => {
            const metrics = computeSavingsGoalMetrics(
              overview.totalSaved,
              state.savingsGoalAmount
            );
            return (
              <div className="pt-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2 text-xs tabular-nums">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#FCE6FC] leading-snug break-words">
                      {(state.savingsGoalName || 'Mi meta de ahorro').trim()}
                    </p>
                    <p className="text-[11px] text-[#D8B4D9]">
                      Meta: {maskAmountText(formatMoney(state.savingsGoalAmount), isPrivate)}
                    </p>
                  </div>
                  <span className="font-bold text-[#F7B6F4] shrink-0">
                    {metrics.rawPercent}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-[#F5A8F1] to-[#FBD5F9]"
                    initial={{ width: 0 }}
                    animate={{ width: `${metrics.barPercent}%` }}
                    transition={{ duration: 0.55, ease: EASE_FLUID }}
                  />
                </div>
                <p className="text-[11px] text-[#E8C8E9] tabular-nums">
                  {metrics.surplusAmount > 0.005
                    ? `¡Meta superada! +${maskAmountText(formatMoney(metrics.surplusAmount), isPrivate)} extra (+${metrics.surplusPercent}%)`
                    : metrics.isReached
                      ? '¡Meta lograda!'
                      : `Te faltan ${maskAmountText(formatMoney(metrics.remainingAmount), isPrivate)} para alcanzarla`}
                </p>
              </div>
            );
          })() : null}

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

        {/* Motivating Savings Projection Bar */}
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
              {(() => {
                const maxVal = Math.max(
                  activeGoalAmount,
                  savingsProjection.milestones[savingsProjection.milestones.length - 1]
                    ?.projectedTotal || 1
                );
                return savingsProjection.milestones.map((m, idx) => {
                  const widthPct = Math.min(
                    100,
                    Math.max(14, Math.round((m.projectedTotal / maxVal) * 100))
                  );
                  const reachesGoal =
                    activeGoalAmount > 0 && m.projectedTotal >= activeGoalAmount - 0.005;
                  return (
                    <div key={m.monthsAhead} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                        <span className="text-[#E8C8E9]">En {m.label}</span>
                        <span className="font-bold text-white">
                          {maskAmountText(formatMoney(m.projectedTotal), isPrivate)}
                          {reachesGoal && (
                            <span className="ml-1.5 text-[10px] font-semibold text-[#F7B6F4]">
                              · ¡Meta!
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/12 overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full ${
                            reachesGoal
                              ? 'bg-gradient-to-r from-[#F5A8F1] to-[#FDE2FC]'
                              : 'bg-[#F5A8F1]/80'
                          }`}
                          initial={{ width: 0 }}
                          animate={{ width: `${widthPct}%` }}
                          transition={{
                            duration: 0.5,
                            delay: idx * 0.08,
                            ease: EASE_FLUID,
                          }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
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

      {/* CARD 3: Recharts Percentage Breakdown by Block */}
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

      {/* CARD 4: Simple Searchable History + Backup */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="history-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-4 transition-colors duration-300"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2
            id="history-heading"
            className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]"
          >
            Historial
          </h2>
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
              aria-hidden="true"
            />
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={TAP_SCALE}
              transition={SPRING_SNAPPY}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-full border border-[#EFE4EE] dark:border-[#3A2E40] hover:bg-[#FAF6F9] dark:hover:bg-[#2A212F] text-xs font-semibold text-[#59345A] dark:text-[#E2CDE3] cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restaurar</span>
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={TAP_SCALE}
              transition={SPRING_SNAPPY}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-full bg-[#FAF0FA] hover:bg-[#F5E0F5] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-xs font-semibold text-[#59345A] dark:text-[#E2CDE3] cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copia (.json)</span>
            </motion.button>
          </div>
        </div>

        <FeedbackBanner
          message={backupError}
          role="alert"
          className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-3.5 py-2.5"
        />

        <FeedbackBanner
          message={backupMessage}
          role="status"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE]"
        >
          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{backupMessage}</span>
        </FeedbackBanner>

        <div className="space-y-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#9B839C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="history-search-input" className="sr-only">
              Buscar movimiento
            </label>
            <input
              id="history-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar ingreso o gasto..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-full bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus:border-[#E79CE4] dark:focus:border-[#B66AB4] text-sm text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5] transition-colors"
            />
          </div>

          {/* Filter pills: Todos | Egresos | Ingresos + Totals */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div
              role="group"
              aria-label="Filtrar historial por tipo"
              className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#FAF0FA] dark:bg-[#2D2232]"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'expenses', label: 'Egresos' },
                  { id: 'incomes', label: 'Ingresos' },
                ] as const
              ).map((tab) => {
                const active = historyFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHistoryFilter(tab.id)}
                    aria-pressed={active}
                    className={`min-h-[28px] px-3 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                        : 'text-[#6B546C] dark:text-[#C5B4C6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] font-semibold tabular-nums flex items-center gap-2">
              {totalRecordedIncomes > 0 && (
                <span className="text-[#1D6B4B] dark:text-[#6EE7B7]">
                  +{maskAmountText(formatMoney(totalRecordedIncomes), isPrivate)}
                </span>
              )}
              <span className="text-[#6B546C] dark:text-[#C5B4C6]">
                -{maskAmountText(formatMoney(totalRecordedExpenses), isPrivate)}
              </span>
            </div>
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="py-4 text-center space-y-2">
            <motion.img
              src={miaOopsImg}
              alt=""
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.88, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: [0, -5, 3, 0] }}
              transition={{
                opacity: { duration: 0.2 },
                scale: SPRING_SNAPPY,
                rotate: { duration: 0.6, ease: 'easeInOut' },
              }}
              className="w-16 h-16 object-contain mx-auto select-none pointer-events-none"
            />
            <p className="text-sm text-[#7A617B] dark:text-[#BBA7BC]">
              {historyFilter === 'incomes'
                ? 'Aún no hay ingresos registrados en el historial.'
                : 'No hay movimientos que coincidan.'}
            </p>
          </div>
        ) : (
          <ul
            data-testid="history-expense-list"
            className="divide-y divide-[#F3EAF2] dark:divide-[#2E2434]"
          >
            <AnimatePresence initial={false}>
              {filteredHistory.map((entry) => {
                if (entry.kind === 'income') {
                  const inc = entry.item;
                  return (
                    <motion.li
                      key={`inc-${inc.id}`}
                      layout="position"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.2, ease: EASE_FLUID },
                      }}
                      exit={{
                        opacity: 0,
                        x: 18,
                        height: 0,
                        paddingTop: 0,
                        paddingBottom: 0,
                        transition: { duration: 0.18, ease: EASE_FLUID },
                      }}
                      className="py-2.5 flex items-center justify-between gap-3 overflow-hidden"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-full bg-[#E8F7F0] dark:bg-[#173629] text-[10px] font-bold text-[#1D6B4B] dark:text-[#6EE7B7] shrink-0">
                            Ingreso
                          </span>
                          <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                            {inc.description}
                          </p>
                        </div>
                        <p className="text-xs text-[#836A84] dark:text-[#A38FA4] tabular-nums">
                          {formatDateShortEs(inc.date)} · {inc.time}
                          {inc.savedAmount && inc.savedAmount > 0
                            ? ` · Ahorro ${maskAmountText(formatMoney(inc.savedAmount), isPrivate)}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-sm font-bold tabular-nums text-[#1D6B4B] dark:text-[#6EE7B7]">
                          +{maskAmountText(formatMoney(inc.amount), isPrivate)}
                        </span>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.08 }}
                          whileTap={TAP_ICON}
                          transition={SPRING_SNAPPY}
                          onClick={() => onDeleteIncomeEntry(inc.id)}
                          aria-label={`Eliminar ingreso ${inc.description}`}
                          className="w-8 h-8 rounded-full text-[#9B839C] hover:text-[#8C4D16] hover:bg-[#FAF1F9] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </motion.button>
                      </div>
                    </motion.li>
                  );
                }

                const exp = entry.item;
                return (
                  <motion.li
                    key={exp.id}
                    layout="position"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.2, ease: EASE_FLUID },
                    }}
                    exit={{
                      opacity: 0,
                      x: 18,
                      height: 0,
                      paddingTop: 0,
                      paddingBottom: 0,
                      transition: { duration: 0.18, ease: EASE_FLUID },
                    }}
                    className="py-2.5 flex items-center justify-between gap-3 overflow-hidden"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {exp.isP2P && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FCE8FB] dark:bg-[#3A2240] text-[10px] font-bold text-[#8E388B] dark:text-[#F5A8F1] shrink-0">
                            P2P
                          </span>
                        )}
                        <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                          {exp.isP2P && exp.p2pReason
                            ? `Cambio P2P · ${exp.p2pReason}`
                            : exp.description}
                        </p>
                      </div>
                      <p className="text-xs text-[#836A84] dark:text-[#A38FA4]">
                        {formatDateShortEs(exp.date)} · {exp.time}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className="text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] mr-1">
                        -{maskAmountText(formatMoney(exp.amount), isPrivate)}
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
          </ul>
        )}
      </motion.section>
    </motion.div>
  );
});
