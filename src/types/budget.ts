export type AppView = 'inicio' | 'dinero' | 'resumen' | 'guia';

export type ExchangeRateSource = 'bcv' | 'bcv_euro' | 'binance' | 'custom';
export type DisplayCurrency = 'usd' | 'bs';

export interface LiveRatesSnapshot {
  bcv: number | null;
  bcvEuro: number | null;
  binance: number | null;
  fetchedAt: string; // ISO timestamp
}

export interface OptionalFeatures {
  savingsGoal: boolean;
  recurringExpenses: boolean;
  p2pTracker: boolean;
  debtsTracker: boolean;
}

export type DebtDirection = 'owe' | 'owed_to_me';

export interface DebtItem {
  id: string;
  person: string;
  note?: string;
  direction: DebtDirection;
  totalAmount: number; // Original amount in USD
  paidAmount: number; // Paid so far in USD (0..totalAmount)
  createdDate: string; // YYYY-MM-DD
}

export interface RecurringExpense {
  id: string;
  name: string;
  amount: number; // Always stored in USD
  /** YYYY-MM month keys where this constant expense has been marked as paid */
  paidMonths: string[];
}

export interface SavingsGoalMetrics {
  rawPercent: number; // Real percentage (can exceed 100%, e.g. 365%)
  barPercent: number; // Clamped 0..100 for the progress bar fill
  isReached: boolean;
  surplusAmount: number;
  surplusPercent: number; // Percentage above 100% (e.g. 265%)
  remainingAmount: number;
}

export interface SavingsProjectionMilestone {
  monthsAhead: number;
  label: string;
  projectedTotal: number;
  percentOfGoal: number; // 0..100+
}

export interface SavingsProjection {
  monthlyRate: number;
  monthsToGoal: number | null; // null if no goal or monthlyRate <= 0; 0 if already reached
  estimatedMonthLabel: string | null; // e.g. "Abr 2027"
  milestones: SavingsProjectionMilestone[];
}

export interface IncomeEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  description: string;
  amount: number; // USD added to totalMoney
  savedAmount?: number; // USD allocated to savings from this income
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
  isP2P?: boolean; // Marked when logged via P2P exchange tracker
  p2pReason?: string; // Optional reason for the P2P exchange (e.g. "Víveres")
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
  features?: OptionalFeatures;
  recurringExpenses?: RecurringExpense[];
  debts?: DebtItem[];
  exchangeRate: number; // Bs. per $1 USD (0 = disabled/hidden)
  exchangeRateSource?: ExchangeRateSource;
  rateDisabledByUser?: boolean;
  displayCurrency?: DisplayCurrency;
  privacyMode?: boolean;
  reminderEnabled?: boolean;
  reminderTime?: string; // HH:mm (default 20:00)
  expenses: Expense[];
  incomeEntries?: IncomeEntry[];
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
  activeMonthKey: string;
  totalMoney: number;
  recurringTotal: number;
  recurringPaidTotal: number;
  recurringPaidCount: number;
  recurringCount: number;
  afterRecurringTotal: number;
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
