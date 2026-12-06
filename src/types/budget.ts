export type AppView = 'inicio' | 'dinero' | 'resumen' | 'guia';

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD local date
  time: string; // HH:mm
  description: string;
  amount: number;
}

export interface BudgetState {
  onboardingComplete: boolean;
  tourCompleted: boolean;
  userName: string;
  totalMoney: number;
  savingsTarget: number;
  previousSavings: number;
  exchangeRate: number; // Bs. per $1 USD (0 = disabled/hidden)
  expenses: Expense[];
  zeroSpendDates: string[];
  darkMode: boolean;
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
