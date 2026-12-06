import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import { BudgetState, Expense } from '../types/budget';
import { isValidDateKey, roundMoney, shiftDateKey, toLocalDateKey } from './budget';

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

export function parseBudgetState(raw: string | null): BudgetState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<BudgetState> & {
      expenses?: Array<Partial<Expense>>;
    };
    if (
      typeof parsed.totalMoney !== 'number' ||
      !Number.isFinite(parsed.totalMoney) ||
      parsed.totalMoney < 0 ||
      !Array.isArray(parsed.expenses)
    ) {
      return null;
    }
    const safeTotalMoney = roundMoney(Math.min(parsed.totalMoney, 1_000_000_000));
    const rawSavings =
      typeof parsed.savingsTarget === 'number' &&
      Number.isFinite(parsed.savingsTarget) &&
      parsed.savingsTarget >= 0
        ? roundMoney(parsed.savingsTarget)
        : 0;
    const safeSavingsTarget = Math.min(rawSavings, safeTotalMoney);
    const onboardingComplete = Boolean(parsed.onboardingComplete);
    const sanitizedExpenses: Expense[] = parsed.expenses
      .filter(
        (exp): exp is Expense =>
          Boolean(exp) &&
          typeof exp.id === 'string' &&
          exp.id.trim().length > 0 &&
          isValidDateKey(exp.date) &&
          typeof exp.description === 'string' &&
          typeof exp.amount === 'number' &&
          Number.isFinite(exp.amount) &&
          exp.amount > 0 &&
          exp.amount <= 1_000_000_000
      )
      .map((exp) => ({
        id: exp.id,
        date: exp.date,
        time: typeof exp.time === 'string' && exp.time.trim() ? exp.time : '12:00',
        description: exp.description.trim() || 'Gasto',
        amount: roundMoney(exp.amount),
      }));

    return {
      onboardingComplete,
      tourCompleted:
        typeof parsed.tourCompleted === 'boolean'
          ? parsed.tourCompleted
          : onboardingComplete,
      userName:
        typeof parsed.userName === 'string' ? parsed.userName.slice(0, 60) : '',
      totalMoney: safeTotalMoney,
      savingsTarget: safeSavingsTarget,
      previousSavings:
        typeof parsed.previousSavings === 'number' &&
        Number.isFinite(parsed.previousSavings) &&
        parsed.previousSavings >= 0
          ? roundMoney(Math.min(parsed.previousSavings, 1_000_000_000))
          : 0,
      exchangeRate:
        typeof parsed.exchangeRate === 'number' &&
        Number.isFinite(parsed.exchangeRate) &&
        parsed.exchangeRate >= 0
          ? roundMoney(Math.min(parsed.exchangeRate, 1_000_000_000))
          : 0,
      expenses: sanitizedExpenses,
      zeroSpendDates: Array.isArray(parsed.zeroSpendDates)
        ? parsed.zeroSpendDates.filter((d): d is string => isValidDateKey(d))
        : [],
      darkMode: Boolean(parsed.darkMode),
    };
  } catch {
    return null;
  }
}

export function loadBudgetState(): BudgetState | null {
  try {
    if (typeof window === 'undefined') return null;
    return parseBudgetState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveBudgetState(state: BudgetState): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

/**
 * Loads saved state from Android/iOS native storage (@capacitor/preferences),
 * automatically migrating any legacy WebView localStorage data if present.
 */
export async function loadBudgetStateNative(): Promise<BudgetState | null> {
  if (!Capacitor.isNativePlatform()) {
    return loadBudgetState();
  }

  try {
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    const nativeState = parseBudgetState(value);
    if (nativeState) {
      saveBudgetState(nativeState);
      return nativeState;
    }

    // One-time migration from WebView localStorage to native Preferences
    const localFallback = loadBudgetState();
    if (localFallback) {
      await Preferences.set({
        key: STORAGE_KEY,
        value: JSON.stringify(localFallback),
      });
      return localFallback;
    }
  } catch {
    return loadBudgetState();
  }

  return null;
}

/**
 * Persists state to both native device storage (@capacitor/preferences) and
 * localStorage cache so data survives WebView cache clears on Android.
 */
export async function saveBudgetStateNative(state: BudgetState): Promise<void> {
  saveBudgetState(state);
  if (!Capacitor.isNativePlatform()) return;

  try {
    await Preferences.set({
      key: STORAGE_KEY,
      value: JSON.stringify(state),
    });
  } catch {
    // Ignore transient native storage write errors cleanly
  }
}

/**
 * Exports a JSON backup file. On Android/iOS writes to device cache and opens
 * the native share sheet so the user can save it to Files, Drive, etc.
 */
export async function exportBudgetBackup(
  state: BudgetState,
  todayDate: string
): Promise<'shared' | 'downloaded'> {
  const filename = `mia-respaldo-${todayDate}.json`;
  const payload = JSON.stringify(state, null, 2);

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: payload,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    await Share.share({
      title: 'Copia de seguridad de Mía',
      text: `Respaldo de tus gastos y ahorro (${todayDate})`,
      url: written.uri,
      dialogTitle: 'Guardar o compartir copia de Mía',
    });
    return 'shared';
  }

  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
