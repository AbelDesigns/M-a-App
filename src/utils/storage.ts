import { BudgetState, Expense } from '../types/budget';
import { shiftDateKey, toLocalDateKey } from './budget';

export const STORAGE_KEY = 'sobreclaro_state_v2';

export function createEmptyOnboardingState(): BudgetState {
  return {
    onboardingComplete: false,
    tourCompleted: false,
    userName: '',
    totalMoney: 240,
    savingsTarget: 48,
    previousSavings: 0,
    exchangeRate: 0,
    expenses: [],
    zeroSpendDates: [],
    darkMode: false,
  };
}

export function createDemoState(todayDate?: string): BudgetState {
  const today = todayDate || toLocalDateKey(new Date());

  return {
    onboardingComplete: true,
    tourCompleted: true,
    userName: 'Alex',
    totalMoney: 240,
    savingsTarget: 48,
    previousSavings: 300,
    exchangeRate: 54.5,
    expenses: [
      {
        id: 'exp-1',
        date: shiftDateKey(today, -5),
        time: '18:10',
        description: 'Mercado básico',
        amount: 11.5,
      },
      {
        id: 'exp-2',
        date: shiftDateKey(today, -4),
        time: '08:25',
        description: 'Pasaje',
        amount: 2.5,
      },
      {
        id: 'exp-3',
        date: shiftDateKey(today, -4),
        time: '19:00',
        description: 'Recarga de saldo',
        amount: 5.0,
      },
      {
        id: 'exp-4',
        date: shiftDateKey(today, -2),
        time: '16:40',
        description: 'Frutas y agua',
        amount: 6.2,
      },
      {
        id: 'exp-5',
        date: shiftDateKey(today, -1),
        time: '13:15',
        description: 'Café y merienda',
        amount: 4.0,
      },
      {
        id: 'exp-6',
        date: shiftDateKey(today, -1),
        time: '17:50',
        description: 'Pasaje',
        amount: 1.5,
      },
      {
        id: 'exp-7',
        date: today,
        time: '09:30',
        description: 'Panadería',
        amount: 3.5,
      },
    ],
    zeroSpendDates: [shiftDateKey(today, -3)],
    darkMode: false,
  };
}

export function loadBudgetState(): BudgetState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BudgetState> & {
      expenses?: Array<Partial<Expense>>;
    };
    if (
      typeof parsed.totalMoney !== 'number' ||
      !Array.isArray(parsed.expenses)
    ) {
      return null;
    }
    const onboardingComplete = Boolean(parsed.onboardingComplete);
    const sanitizedExpenses: Expense[] = parsed.expenses
      .filter(
        (exp): exp is Expense =>
          Boolean(exp) &&
          typeof exp.id === 'string' &&
          typeof exp.date === 'string' &&
          typeof exp.description === 'string' &&
          typeof exp.amount === 'number'
      )
      .map((exp) => ({
        id: exp.id,
        date: exp.date,
        time: typeof exp.time === 'string' ? exp.time : '12:00',
        description: exp.description,
        amount: exp.amount,
      }));

    return {
      onboardingComplete,
      tourCompleted:
        typeof parsed.tourCompleted === 'boolean'
          ? parsed.tourCompleted
          : onboardingComplete,
      userName: typeof parsed.userName === 'string' ? parsed.userName : '',
      totalMoney: parsed.totalMoney,
      savingsTarget:
        typeof parsed.savingsTarget === 'number' ? parsed.savingsTarget : 0,
      previousSavings:
        typeof parsed.previousSavings === 'number' && parsed.previousSavings >= 0
          ? parsed.previousSavings
          : 0,
      exchangeRate:
        typeof parsed.exchangeRate === 'number' && parsed.exchangeRate >= 0
          ? parsed.exchangeRate
          : 0,
      expenses: sanitizedExpenses,
      zeroSpendDates: Array.isArray(parsed.zeroSpendDates)
        ? parsed.zeroSpendDates
        : [],
      darkMode: Boolean(parsed.darkMode),
    };
  } catch {
    return null;
  }
}

export function saveBudgetState(state: BudgetState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues cleanly
  }
}
