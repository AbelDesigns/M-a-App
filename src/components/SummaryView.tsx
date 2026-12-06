import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { BudgetOverview, BudgetState } from '../types/budget';
import {
  computeExpenseBreakdown,
  formatBs,
  formatDateLongEs,
  formatDateShortEs,
  formatMoney,
  formatMoneyCompact,
  roundMoney,
} from '../utils/budget';
import { EnvelopeBreakdownChart } from './EnvelopeBreakdownChart';
import { MiaMascot } from './MiaMascot';

interface SummaryViewProps {
  state: BudgetState;
  overview: BudgetOverview;
  onDeleteExpense: (expenseId: string) => void;
  onUpdatePreviousSavings: (amount: number) => void;
}

type ChartPeriodMode = '7d' | 'monthly';

export const SummaryView: React.FC<SummaryViewProps> = ({
  state,
  overview,
  onDeleteExpense,
  onUpdatePreviousSavings,
}) => {
  const [periodMode, setPeriodMode] = useState<ChartPeriodMode>('7d');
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

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.expenses
      .filter((exp) => {
        if (!q) return true;
        return exp.description.toLowerCase().includes(q);
      })
      .slice()
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.time.localeCompare(a.time);
      });
  }, [state.expenses, searchQuery]);

  const handleExportJson = () => {
    const payload = JSON.stringify(state, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mia-respaldo-${overview.todayDate}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* CARD 1: 7-Day OR Monthly Rounded Bar Chart */}
      <section
        aria-labelledby="daily-chart-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-5"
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
              {formatMoney(activePeriodSpent)}
            </h1>
            {formatBs(activePeriodSpent, state.exchangeRate) && (
              <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6]">
                ≈ {formatBs(activePeriodSpent, state.exchangeRate)}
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
              className={`min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                periodMode === '7d'
                  ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                  : 'text-[#6B546C] dark:text-[#C5B4C6]'
              }`}
            >
              7 días
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              aria-pressed={periodMode === 'monthly'}
              className={`min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                periodMode === 'monthly'
                  ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                  : 'text-[#6B546C] dark:text-[#C5B4C6]'
              }`}
            >
              Mensual
            </button>
          </div>
        </div>

        {/* Chart Bars */}
        {periodMode === '7d' ? (
          <>
            <div className="grid grid-cols-7 gap-2 items-end h-44 pt-6">
              {overview.recentDays.map((day) => {
                const active = day.date === selectedDay.date;
                const heightPct =
                  day.spent > 0
                    ? Math.max(16, Math.round((day.spent / maxDaySpend) * 100))
                    : 8;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedDayDate(day.date)}
                    aria-pressed={active}
                    aria-label={`Ver ${formatDateLongEs(day.date)}, gastado ${formatMoney(day.spent)}`}
                    className="h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
                  >
                    <span
                      className={`text-[11px] font-bold tabular-nums h-4 leading-4 ${
                        active
                          ? 'text-[#350D36] dark:text-[#F5A8F1]'
                          : 'text-transparent group-hover:text-[#7A617B]'
                      }`}
                    >
                      {day.spent > 0 ? formatMoneyCompact(day.spent) : '$0'}
                    </span>

                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[34px] rounded-t-full rounded-b-lg transition-all duration-150 ${
                          active
                            ? 'bg-[#EE9AF0] dark:bg-[#EE9AF0]'
                            : day.spent > 0
                              ? 'bg-[#F8E2F9] group-hover:bg-[#F3CDF5] dark:bg-[#35243A] dark:group-hover:bg-[#46304D]'
                              : 'bg-[#F3EDF3] dark:bg-[#28202C]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>

                    <span
                      className={`text-[11px] font-semibold ${
                        active
                          ? 'text-[#350D36] dark:text-[#F5A8F1]'
                          : 'text-[#8C778D] dark:text-[#9C889E]'
                      }`}
                    >
                      {day.labelShort}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Detail */}
            <div className="pt-4 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-bold text-[#350D36] dark:text-[#F6EFF6]">
                  {formatDateLongEs(selectedDay.date)}
                  {selectedDay.isToday ? ' (Hoy)' : ''}
                </span>
                <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                  {formatMoney(selectedDay.spent)}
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
                        -{formatMoney(exp.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <>
            <div
              data-testid="monthly-bars-chart"
              className="grid grid-cols-6 gap-2 items-end h-44 pt-6"
            >
              {overview.recentMonths.map((month) => {
                const active = month.monthKey === selectedMonth.monthKey;
                const heightPct =
                  month.spent > 0
                    ? Math.max(
                        16,
                        Math.round((month.spent / maxMonthSpend) * 100)
                      )
                    : 8;

                return (
                  <button
                    key={month.monthKey}
                    type="button"
                    onClick={() => setSelectedMonthKey(month.monthKey)}
                    aria-pressed={active}
                    aria-label={`Ver ${month.labelLong}, gastado ${formatMoney(month.spent)}`}
                    className="h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
                  >
                    <span
                      className={`text-[11px] font-bold tabular-nums h-4 leading-4 ${
                        active
                          ? 'text-[#350D36] dark:text-[#F5A8F1]'
                          : 'text-transparent group-hover:text-[#7A617B]'
                      }`}
                    >
                      {month.spent > 0 ? formatMoneyCompact(month.spent) : '$0'}
                    </span>

                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[38px] rounded-t-full rounded-b-lg transition-all duration-150 ${
                          active
                            ? 'bg-[#EE9AF0] dark:bg-[#EE9AF0]'
                            : month.spent > 0
                              ? 'bg-[#F8E2F9] group-hover:bg-[#F3CDF5] dark:bg-[#35243A] dark:group-hover:bg-[#46304D]'
                              : 'bg-[#F3EDF3] dark:bg-[#28202C]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>

                    <span
                      className={`text-[11px] font-semibold ${
                        active
                          ? 'text-[#350D36] dark:text-[#F5A8F1]'
                          : 'text-[#8C778D] dark:text-[#9C889E]'
                      }`}
                    >
                      {month.labelShort}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Month Detail */}
            <div className="pt-4 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2">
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
                        -{formatMoney(exp.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </section>

      {/* CARD 2: Deep Velvety Plum Total Accumulated Savings Highlight */}
      <section
        aria-label="Resumen de ahorro total"
        className="rounded-[28px] p-5 bg-[#350D36] dark:bg-[#2A172D] text-white space-y-4"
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
                  {formatMoney(overview.totalSaved)}
                </p>
                {formatBs(overview.totalSaved, state.exchangeRate) && (
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#F7B6F4]">
                    ≈ {formatBs(overview.totalSaved, state.exchangeRate)}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setPrevDraft(
                  state.previousSavings > 0 ? String(state.previousSavings) : ''
                );
                setPrevError(null);
                setPrevEditorOpen((open) => !open);
              }}
              aria-expanded={prevEditorOpen}
              className="min-h-[34px] px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold text-[#FCE6FC] whitespace-nowrap cursor-pointer shrink-0"
            >
              {overview.previousSavings > 0
                ? 'Editar previo'
                : '+ Ahorro previo'}
            </button>
          </div>

          <p className="text-xs text-[#D8B4D9] tabular-nums">
            {overview.previousSavings > 0
              ? `${formatMoney(overview.previousSavings)} previo + ${formatMoney(overview.savingsTarget)} apartados este mes`
              : `${formatMoney(overview.savingsTarget)} apartados de tus ingresos de este mes`}
          </p>

          {prevEditorOpen && (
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
                <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white/10 border border-white/20">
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
                <button
                  type="submit"
                  className="min-h-[38px] px-3.5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Guardar
                </button>
              </div>
              {prevError && (
                <p role="alert" className="text-xs text-[#F7C88B]">
                  {prevError}
                </p>
              )}
            </form>
          )}
        </div>

        <div className="pt-3 border-t border-white/15 grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-[#D8B4D9]">Promedio diario</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-white">
              {formatMoney(overview.averageDailySpend)}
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
      </section>

      {/* CARD 3: Recharts Percentage Breakdown by Block */}
      <section
        aria-labelledby="breakdown-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3"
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
      </section>

      {/* CARD 4: Simple Searchable History + Backup */}
      <section
        aria-labelledby="history-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="history-heading"
            className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]"
          >
            Historial
          </h2>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-full bg-[#FAF0FA] hover:bg-[#F5E0F5] dark:bg-[#2E2233] text-xs font-semibold text-[#59345A] dark:text-[#E2CDE3] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Copia (.json)</span>
          </button>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-[#9B839C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="history-search-input" className="sr-only">
            Buscar gasto
          </label>
          <input
            id="history-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar un gasto..."
            className="w-full min-h-[42px] pl-10 pr-4 rounded-full bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] text-sm text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5]"
          />
        </div>

        {filteredExpenses.length === 0 ? (
          <p className="py-4 text-center text-sm text-[#7A617B] dark:text-[#BBA7BC]">
            No hay gastos que coincidan.
          </p>
        ) : (
          <ul
            data-testid="history-expense-list"
            className="divide-y divide-[#F3EAF2] dark:divide-[#2E2434]"
          >
            {filteredExpenses.map((exp) => (
              <li
                key={exp.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                    {exp.description}
                  </p>
                  <p className="text-xs text-[#836A84] dark:text-[#A38FA4]">
                    {formatDateShortEs(exp.date)} · {exp.time}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6]">
                    -{formatMoney(exp.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(exp.id)}
                    aria-label={`Eliminar gasto ${exp.description}`}
                    className="w-9 h-9 rounded-full text-[#9B839C] hover:text-[#8C4D16] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
