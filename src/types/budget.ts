export type AppView = 'inicio' | 'dinero' | 'resumen' | 'guia';

export type ExchangeRateSource = 'bcv' | 'bcv_euro' | 'binance' | 'custom';
export type DisplayCurrency = 'usd' | 'bs';

export interface LiveRatesSnapshot {
  bcv: number | null;
  bcvEuro: number | null;
  binance: number | null;
  fetchedAt: string; // ISO timestamp
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD local date
  time: string; // HH:mm
  description: string;
  amount: number; // Always stored in USD for consistent budget math
  amountBs?: number; // Optional original Bolívares amount when logged in Bs.
  rateUsed?: number; // Rate used at the time of logging in Bs.
  rateSource?: ExchangeRateSource;
}

export interface BudgetState {
  onboardingComplete: boolean;
  tourCompleted: boolean;
  userName: string;
  activeMonth?: string; // YYYY-MM of the currently active monthly budget cycle
  totalMoney: number;
  savingsTarget: number;
  previousSavings: number;
  savingsGoalName?: string;
  savingsGoalAmount?: number;
  exchangeRate: number; // Bs. per $1 USD (0 = disabled/hidden)
  exchangeRateSource?: ExchangeRateSource;
  rateDisabledByUser?: boolean;
  displayCurrency?: DisplayCurrency;
  privacyMode?: boolean;
  reminderEnabled?: boolean;
  reminderTime?: string; // HH:mm (default 20:00)
  expenses: Expense[];
  zeroSpendDates: string[];
  darkMode: boolean;
}

export interface MonthRolloverSummary {
  previousMonthKey: string;
  previousMonthLabel: string;
  previousMonthName: string;
  nextMonthKey: string;
  nextMonthLabel: string;
  nextMonthName: string;
  previousSpent: number;
  previousSavingsTarget: number;
  previousLeftover: number;
  newPreviousSavingsBase: number;
  newPreviousSavingsWithLeftover: number;
}

export interface ExpenseBreakdownItem {
  id: string;
  name: string;
  spent: number;
  percent: number;
  count: number;
}

export interface DaySummary {
  date: string;
  labelShort: string;
  dayNumber: string;
  spent: number;
  isZeroConfirmed: boolean;
  expensesCount: number;
  isToday: boolean;
}

export interface MonthSummary {
  monthKey: string; // YYYY-MM
  labelShort: string; // e.g. Dic
  labelLong: string; // e.g. Diciembre 2026
  spent: number;
  expensesCount: number;
  isCurrentMonth: boolean;
}

export interface BudgetOverview {
  todayDate: string;
  totalMoney: number;
  savingsTarget: number;
  previousSavings: number;
  totalSaved: number;
  spendableTotal: number;
  totalSpent: number;
  spentLast7Days: number;
  freeRemaining: number;
  spentToday: number;
  averageDailySpend: number;
  zeroSpendDaysCount: number;
  recentDays: DaySummary[];
  recentMonths: MonthSummary[];
}
