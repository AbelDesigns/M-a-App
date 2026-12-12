import {
  BudgetOverview,
  BudgetState,
  DaySummary,
  DebtItem,
  Expense,
  ExpenseBreakdownItem,
  MonthRolloverSummary,
  MonthSummary,
  OptionalFeatures,
  SavingsGoalMetrics,
  SavingsProjection,
} from '../types/budget';

export const DEFAULT_OPTIONAL_FEATURES: OptionalFeatures = {
  savingsGoal: false,
  recurringExpenses: false,
  p2pTracker: false,
  debtsTracker: false,
};

export function resolveFeatures(state: Pick<BudgetState, 'features'>): OptionalFeatures {
  return {
    savingsGoal: Boolean(state.features?.savingsGoal),
    recurringExpenses: Boolean(state.features?.recurringExpenses),
    p2pTracker: Boolean(state.features?.p2pTracker),
    debtsTracker: Boolean(state.features?.debtsTracker),
  };
}

/**
 * Applies a partial or full payment to a debt item, clamping cleanly to totalAmount.
 */
export function applyDebtPayment(debt: DebtItem, paymentUsd: number): DebtItem {
  const safePay = Math.max(0, roundMoney(paymentUsd));
  if (safePay <= 0) return debt;
  const nextPaid = roundMoney(Math.min(debt.totalAmount, debt.paidAmount + safePay));
  return {
    ...debt,
    paidAmount: nextPaid,
  };
}

/**
 * Computes real savings goal progress including surplus % and surplus $
 * when accumulated savings exceed the target goal (e.g. $1,825 vs $500 = 365%, +265% extra).
 */
export function computeSavingsGoalMetrics(
  totalSaved: number,
  goalAmount: number
): SavingsGoalMetrics {
  const safeSaved = Math.max(0, roundMoney(totalSaved));
  const safeGoal = Math.max(0, roundMoney(goalAmount));
  if (safeGoal <= 0) {
    return {
      rawPercent: 0,
      barPercent: 0,
      isReached: false,
      surplusAmount: 0,
      surplusPercent: 0,
      remainingAmount: 0,
    };
  }
  const rawPercent = Math.round((safeSaved / safeGoal) * 100);
  const barPercent = Math.min(100, rawPercent);
  const isReached = safeSaved >= safeGoal - 0.005;
  const surplusAmount = roundMoney(Math.max(0, safeSaved - safeGoal));
  const surplusPercent = Math.max(0, rawPercent - 100);
  const remainingAmount = roundMoney(Math.max(0, safeGoal - safeSaved));
  return {
    rawPercent,
    barPercent,
    isReached,
    surplusAmount,
    surplusPercent,
    remainingAmount,
  };
}

/**
 * Projects future accumulated savings at the user's current monthly savings pace
 * and estimates how many months (and target month/year) it will take to reach a goal.
 */
export function computeSavingsProjection(
  totalSaved: number,
  monthlySavings: number,
  goalAmount: number,
  todayDate: string
): SavingsProjection {
  const safeSaved = Math.max(0, roundMoney(totalSaved));
  const monthlyRate = Math.max(0, roundMoney(monthlySavings));
  const safeGoal = Math.max(0, roundMoney(goalAmount));

  let monthsToGoal: number | null = null;
  let estimatedMonthLabel: string | null = null;

  if (safeGoal > 0) {
    if (safeSaved >= safeGoal - 0.005) {
      monthsToGoal = 0;
    } else if (monthlyRate > 0) {
      const remaining = safeGoal - safeSaved;
      monthsToGoal = Math.max(1, Math.ceil(remaining / monthlyRate));
      const baseDt = parseDateKey(todayDate);
      const targetDt = new Date(
        baseDt.getFullYear(),
        baseDt.getMonth() + monthsToGoal,
        1
      );
      const shortMonth = SHORT_MONTHS_ES[targetDt.getMonth()] || '';
      estimatedMonthLabel = `${shortMonth.toLowerCase()} ${targetDt.getFullYear()}`;
    }
  }

  const horizons = [
    { monthsAhead: 3, label: '3 meses' },
    { monthsAhead: 6, label: '6 meses' },
    { monthsAhead: 12, label: '1 año' },
  ];

  const milestones = horizons.map((h) => {
    const projectedTotal = roundMoney(safeSaved + monthlyRate * h.monthsAhead);
    const percentOfGoal =
      safeGoal > 0 ? Math.round((projectedTotal / safeGoal) * 100) : 0;
    return {
      monthsAhead: h.monthsAhead,
      label: h.label,
      projectedTotal,
      percentOfGoal,
    };
  });

  return {
    monthlyRate,
    monthsToGoal,
    estimatedMonthLabel,
    milestones,
  };
}

const SHORT_DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const LONG_DAYS_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const SHORT_MONTHS_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

// Cached Intl.NumberFormat singletons avoid re-allocating formatters during animated counters and list renders.
const USD_2_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const USD_0_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});
const USD_COMPACT_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});
const VES_2_FORMATTER = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, signed = false): string {
  const safe = roundMoney(amount);
  const absFormatted = USD_2_FORMATTER.format(Math.abs(safe));
  if (safe < 0) return `-$${absFormatted}`;
  if (signed && safe > 0) return `+$${absFormatted}`;
  return `$${absFormatted}`;
}

export function formatMoneyCompact(amount: number): string {
  const safe = roundMoney(amount);
  const abs = Math.abs(safe);
  const formatted =
    abs % 1 === 0 ? USD_0_FORMATTER.format(abs) : USD_COMPACT_FORMATTER.format(abs);
  return safe < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function convertUsdToBs(usdAmount: number, exchangeRate: number): number {
  if (
    !Number.isFinite(usdAmount) ||
    !Number.isFinite(exchangeRate) ||
    exchangeRate <= 0
  ) {
    return 0;
  }
  return roundMoney(usdAmount * exchangeRate);
}

export function convertBsToUsd(bsAmount: number, exchangeRate: number): number {
  if (
    !Number.isFinite(bsAmount) ||
    !Number.isFinite(exchangeRate) ||
    exchangeRate <= 0
  ) {
    return 0;
  }
  return roundMoney(bsAmount / exchangeRate);
}

/**
 * Converts a price quoted in USD/EUR at a merchant's charge rate (e.g. Euro or Binance)
 * into the real amount deducted from the user's base budget rate (e.g. BCV),
 * keeping the user's bolívares balance consistent without altering their savings rate.
 */
export function convertChargedUsdToBaseUsd(
  chargedUsd: number,
  chargeRate: number,
  baseRate: number
): { amountUsdBase: number; amountBs: number } {
  if (
    !Number.isFinite(chargedUsd) ||
    chargedUsd <= 0 ||
    !Number.isFinite(chargeRate) ||
    chargeRate <= 0 ||
    !Number.isFinite(baseRate) ||
    baseRate <= 0
  ) {
    return {
      amountUsdBase: roundMoney(Math.max(0, chargedUsd)),
      amountBs: 0,
    };
  }
  const amountBs = roundMoney(chargedUsd * chargeRate);
  const amountUsdBase = roundMoney(amountBs / baseRate);
  return { amountUsdBase, amountBs };
}

export function formatBsRaw(bsAmount: number): string {
  const safe = roundMoney(bsAmount);
  const formatted = VES_2_FORMATTER.format(Math.abs(safe));
  return safe < 0 ? `-Bs. ${formatted}` : `Bs. ${formatted}`;
}

export function formatBs(
  usdAmount: number,
  exchangeRate: number
): string | null {
  if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) return null;
  const bs = convertUsdToBs(usdAmount, exchangeRate);
  const formatted = VES_2_FORMATTER.format(Math.abs(bs));
  return bs < 0 ? `-Bs. ${formatted}` : `Bs. ${formatted}`;
}

export function formatRateEs(exchangeRate: number): string {
  if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) return '0,00';
  return VES_2_FORMATTER.format(roundMoney(exchangeRate));
}

export function getFriendlyGreeting(userName: string, hour: number): string {
  const cleaned = userName.trim();
  const base =
    hour >= 5 && hour < 12
      ? 'Buenos días'
      : hour >= 12 && hour < 19
        ? 'Buenas tardes'
        : 'Buenas noches';
  return cleaned ? `${base}, ${cleaned}` : base;
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_PATTERN = /^\d{4}-\d{2}$/;

export function isValidMonthKey(monthKey: unknown): monthKey is string {
  if (typeof monthKey !== 'string' || !MONTH_KEY_PATTERN.test(monthKey)) {
    return false;
  }
  const [, m] = monthKey.split('-').map(Number);
  return m >= 1 && m <= 12;
}

export function getMonthKeyFromDate(dateKey: string): string {
  if (isValidDateKey(dateKey)) {
    return dateKey.slice(0, 7);
  }
  return toLocalDateKey(new Date()).slice(0, 7);
}

export function formatMonthLabelEs(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  const name = MONTHS_ES[m - 1] || '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
}

export function formatMonthNameEs(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const [, m] = monthKey.split('-').map(Number);
  return MONTHS_ES[m - 1] || monthKey;
}

export function isValidDateKey(dateKey: unknown): dateKey is string {
  if (typeof dateKey !== 'string' || !DATE_KEY_PATTERN.test(dateKey)) {
    return false;
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return (
    !Number.isNaN(dt.getTime()) &&
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
}

export function parseDateKey(dateKey: string): Date {
  if (!isValidDateKey(dateKey)) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function formatDateLongEs(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${LONG_DAYS_ES[dt.getDay()]} ${dt.getDate()} de ${MONTHS_ES[dt.getMonth()]}`;
}

export function formatDateShortEs(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${SHORT_DAYS_ES[dt.getDay()]} ${dt.getDate()} ${MONTHS_ES[dt.getMonth()].slice(0, 3)}`;
}

export function computeMonthlySummaries(
  expenses: Expense[],
  todayDate: string,
  monthsCount = 6
): MonthSummary[] {
  const dt = parseDateKey(todayDate);
  const currentYear = dt.getFullYear();
  const currentMonthIdx = dt.getMonth();
  const currentMonthKey = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;

  // Single O(N) pass indexing totals and counts by YYYY-MM
  const byMonth = new Map<string, { spent: number; count: number }>();
  for (const exp of expenses) {
    const amt = Math.max(0, exp.amount);
    const key = exp.date.slice(0, 7);
    const bucket = byMonth.get(key);
    if (bucket) {
      bucket.spent += amt;
      bucket.count += 1;
    } else {
      byMonth.set(key, { spent: amt, count: 1 });
    }
  }

  const months: MonthSummary[] = [];
  for (let offset = monthsCount - 1; offset >= 0; offset--) {
    const target = new Date(currentYear, currentMonthIdx - offset, 1, 12, 0, 0);
    const y = target.getFullYear();
    const m = target.getMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const bucket = byMonth.get(monthKey);
    const spent = bucket ? roundMoney(bucket.spent) : 0;
    const monthName = MONTHS_ES[m];
    const capitalizedMonth =
      monthName.charAt(0).toUpperCase() + monthName.slice(1);

    months.push({
      monthKey,
      labelShort: SHORT_MONTHS_ES[m],
      labelLong: `${capitalizedMonth} ${y}`,
      spent,
      expensesCount: bucket ? bucket.count : 0,
      isCurrentMonth: monthKey === currentMonthKey,
    });
  }

  return months;
}

/**
 * Groups expenses automatically by their description (case-insensitive) for the
 * Recharts donut chart — zero manual blocks or categories required.
 */
export function computeExpenseBreakdown(
  expenses: Expense[],
  maxSlices = 6
): ExpenseBreakdownItem[] {
  const totalSpent = roundMoney(
    expenses.reduce((sum, exp) => sum + Math.max(0, exp.amount), 0)
  );
  if (totalSpent <= 0) return [];

  const grouped = new Map<
    string,
    { id: string; name: string; spent: number; count: number }
  >();

  for (const exp of expenses) {
    const amount = Math.max(0, roundMoney(exp.amount));
    if (amount <= 0) continue;
    const displayName = exp.description.trim() || 'Gasto';
    const key = displayName.toLowerCase();
    const existing = grouped.get(key);
    if (existing) {
      existing.spent = roundMoney(existing.spent + amount);
      existing.count += 1;
    } else {
      grouped.set(key, {
        id: `item-${key}`,
        name: displayName,
        spent: amount,
        count: 1,
      });
    }
  }

  const sorted = Array.from(grouped.values()).sort((a, b) => b.spent - a.spent);
  const effectiveMax = Math.max(2, maxSlices);

  let finalItems = sorted;
  if (sorted.length > effectiveMax) {
    const head = sorted.slice(0, effectiveMax - 1);
    const tail = sorted.slice(effectiveMax - 1);
    const othersSpent = roundMoney(
      tail.reduce((sum, item) => sum + item.spent, 0)
    );
    const othersCount = tail.reduce((sum, item) => sum + item.count, 0);
    finalItems = [
      ...head,
      {
        id: '__otros__',
        name: 'Otros gastos',
        spent: othersSpent,
        count: othersCount,
      },
    ];
  }

  return finalItems.map((item) => ({
    ...item,
    percent: Math.round((item.spent / totalSpent) * 100),
  }));
}

export function computeBudgetOverview(
  state: BudgetState,
  todayDate: string
): BudgetOverview {
  const activeMonthKey = isValidMonthKey(state.activeMonth)
    ? state.activeMonth
    : getMonthKeyFromDate(todayDate);

  const features = resolveFeatures(state);
  const recurringList =
    features.recurringExpenses && Array.isArray(state.recurringExpenses)
      ? state.recurringExpenses
      : [];

  let recurringTotalRaw = 0;
  let recurringPaidRaw = 0;
  let recurringPaidCount = 0;
  for (const item of recurringList) {
    const amt = Math.max(0, item.amount);
    recurringTotalRaw += amt;
    if (Array.isArray(item.paidMonths) && item.paidMonths.includes(activeMonthKey)) {
      recurringPaidRaw += amt;
      recurringPaidCount += 1;
    }
  }
  const recurringTotal = roundMoney(recurringTotalRaw);
  const recurringPaidTotal = roundMoney(recurringPaidRaw);
  const afterRecurringTotal = roundMoney(
    Math.max(0, state.totalMoney - recurringTotal)
  );

  const previousSavings = Math.max(0, roundMoney(state.previousSavings || 0));
  const totalSaved = roundMoney(
    previousSavings + Math.max(0, state.savingsTarget)
  );
  // Income - Recurring constant expenses - Protected savings = Free spendable
  // (can go negative if recurring + savings exceed totalMoney, keeping math 100% honest)
  const spendableTotal = roundMoney(
    state.totalMoney - recurringTotal - state.savingsTarget
  );

  // Single O(N) pass to compute current-month totalSpent, spentToday, and per-day buckets
  let totalSpentRaw = 0;
  const byDay = new Map<string, { spent: number; count: number }>();
  for (const exp of state.expenses) {
    const amt = Math.max(0, exp.amount);
    if (exp.date.startsWith(activeMonthKey)) {
      totalSpentRaw += amt;
    }
    const bucket = byDay.get(exp.date);
    if (bucket) {
      bucket.spent += amt;
      bucket.count += 1;
    } else {
      byDay.set(exp.date, { spent: amt, count: 1 });
    }
  }

  const totalSpent = roundMoney(totalSpentRaw);
  const freeRemaining = roundMoney(spendableTotal - totalSpent);
  const todayBucket = byDay.get(todayDate);
  const spentToday = todayBucket ? roundMoney(todayBucket.spent) : 0;

  const zeroConfirmedSet = new Set(state.zeroSpendDates);
  const recentDays: DaySummary[] = [];
  let activeDaysCount = 0;
  let zeroSpendDaysCount = 0;

  for (let offset = 6; offset >= 0; offset--) {
    const dateKey = shiftDateKey(todayDate, -offset);
    const bucket = byDay.get(dateKey);
    const daySpent = bucket ? roundMoney(bucket.spent) : 0;
    const dt = parseDateKey(dateKey);
    const isZeroConfirmed = zeroConfirmedSet.has(dateKey) && daySpent === 0;

    if (daySpent > 0 || isZeroConfirmed) {
      activeDaysCount += 1;
    }
    if (isZeroConfirmed) {
      zeroSpendDaysCount += 1;
    }

    recentDays.push({
      date: dateKey,
      labelShort: SHORT_DAYS_ES[dt.getDay()],
      dayNumber: String(dt.getDate()),
      spent: daySpent,
      isZeroConfirmed,
      expensesCount: bucket ? bucket.count : 0,
      isToday: dateKey === todayDate,
    });
  }

  const spentLast7Days = roundMoney(
    recentDays.reduce((sum, d) => sum + d.spent, 0)
  );
  const averageDailySpend =
    activeDaysCount > 0 ? roundMoney(spentLast7Days / activeDaysCount) : 0;

  const recentMonths = computeMonthlySummaries(state.expenses, todayDate, 6);

  return {
    todayDate,
    activeMonthKey,
    totalMoney: state.totalMoney,
    recurringTotal,
    recurringPaidTotal,
    recurringPaidCount,
    recurringCount: recurringList.length,
    afterRecurringTotal,
    savingsTarget: state.savingsTarget,
    previousSavings,
    totalSaved,
    spendableTotal,
    totalSpent,
    spentLast7Days,
    freeRemaining,
    spentToday,
    averageDailySpend,
    zeroSpendDaysCount,
    recentDays,
    recentMonths,
  };
}

export function computeMonthRolloverSummary(
  state: BudgetState,
  nextMonthKey: string
): MonthRolloverSummary {
  const previousMonthKey = isValidMonthKey(state.activeMonth)
    ? state.activeMonth
    : nextMonthKey;

  let previousSpentRaw = 0;
  for (const exp of state.expenses) {
    if (exp.date.startsWith(previousMonthKey)) {
      previousSpentRaw += Math.max(0, exp.amount);
    }
  }
  const previousSpent = roundMoney(previousSpentRaw);
  const features = resolveFeatures(state);
  const recurringTotal =
    features.recurringExpenses && Array.isArray(state.recurringExpenses)
      ? roundMoney(
          state.recurringExpenses.reduce((sum, r) => sum + Math.max(0, r.amount), 0)
        )
      : 0;
  const previousSavingsTarget = Math.max(0, roundMoney(state.savingsTarget));
  const previousSpendable = roundMoney(
    Math.max(0, state.totalMoney - recurringTotal - previousSavingsTarget)
  );
  const previousLeftover = roundMoney(
    Math.max(0, previousSpendable - previousSpent)
  );
  const basePrev = Math.max(0, roundMoney(state.previousSavings || 0));
  const newPreviousSavingsBase = roundMoney(basePrev + previousSavingsTarget);
  const newPreviousSavingsWithLeftover = roundMoney(
    newPreviousSavingsBase + previousLeftover
  );

  return {
    previousMonthKey,
    previousMonthLabel: formatMonthLabelEs(previousMonthKey),
    previousMonthName: formatMonthNameEs(previousMonthKey),
    nextMonthKey,
    nextMonthLabel: formatMonthLabelEs(nextMonthKey),
    nextMonthName: formatMonthNameEs(nextMonthKey),
    previousSpent,
    previousSavingsTarget,
    previousLeftover,
    newPreviousSavingsBase,
    newPreviousSavingsWithLeftover,
  };
}

export function applyMonthRollover(
  state: BudgetState,
  nextMonthKey: string,
  options: {
    rollLeftoverToSavings: boolean;
    nextTotalMoney: number;
    nextSavingsTarget: number;
  }
): BudgetState {
  const summary = computeMonthRolloverSummary(state, nextMonthKey);
  const nextPreviousSavings = options.rollLeftoverToSavings
    ? summary.newPreviousSavingsWithLeftover
    : summary.newPreviousSavingsBase;
  const safeTotal = Math.max(0, roundMoney(options.nextTotalMoney));
  const safeSavings = Math.min(
    safeTotal,
    Math.max(0, roundMoney(options.nextSavingsTarget))
  );

  return {
    ...state,
    activeMonth: nextMonthKey,
    previousSavings: nextPreviousSavings,
    totalMoney: safeTotal,
    savingsTarget: safeSavings,
  };
}

/**
 * Adds an extra income (quincena, freelance, bonus) to the active month,
 * optionally allocating a percentage straight into protected savings.
 */
export function applyExtraIncome(
  state: BudgetState,
  amountUsd: number,
  savePercent = 0
): BudgetState {
  const safeAmount = Math.max(0, roundMoney(amountUsd));
  if (safeAmount <= 0) return state;
  const clampedPct = Math.min(100, Math.max(0, savePercent));
  const extraSavings = roundMoney((safeAmount * clampedPct) / 100);
  return {
    ...state,
    totalMoney: roundMoney(state.totalMoney + safeAmount),
    savingsTarget: roundMoney(state.savingsTarget + extraSavings),
  };
}

/**
 * Transfers an emergency amount from accumulated savings into free spendable
 * money cleanly (pulls from previousSavings first, then current month's savingsTarget).
 */
export function applyWithdrawFromSavings(
  state: BudgetState,
  withdrawUsd: number
): BudgetState {
  const prev = Math.max(0, roundMoney(state.previousSavings || 0));
  const current = Math.max(0, roundMoney(state.savingsTarget || 0));
  const maxAvailable = roundMoney(prev + current);
  const safeWithdraw = Math.min(maxAvailable, Math.max(0, roundMoney(withdrawUsd)));
  if (safeWithdraw <= 0) return state;

  const fromPrev = Math.min(prev, safeWithdraw);
  const fromCurrent = roundMoney(Math.max(0, safeWithdraw - fromPrev));

  return {
    ...state,
    previousSavings: roundMoney(Math.max(0, prev - fromPrev)),
    totalMoney: roundMoney(state.totalMoney + fromPrev),
    savingsTarget: roundMoney(Math.max(0, current - fromCurrent)),
  };
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateExpenseInput(
  description: string,
  amountStr: string
): ValidationResult {
  const numeric = Number(amountStr.trim().replace(',', '.'));
  if (!Number.isFinite(numeric) || roundMoney(numeric) < 0.01) {
    return {
      valid: false,
      error: 'Escribe un monto de al menos 0.01.',
    };
  }
  if (numeric > 1_000_000_000) {
    return {
      valid: false,
      error: 'Ese monto parece demasiado alto. Revísalo antes de guardar.',
    };
  }
  if (!description.trim()) {
    return {
      valid: false,
      error: 'Elige una opción o escribe en qué gastaste.',
    };
  }
  return { valid: true };
}
