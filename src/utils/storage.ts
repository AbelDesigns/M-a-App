import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import {
  BudgetState,
  DebtItem,
  DisplayCurrency,
  ExchangeRateSource,
  Expense,
  IncomeEntry,
  OptionalFeatures,
  RecurringExpense,
} from '../types/budget';
import {
  DEFAULT_OPTIONAL_FEATURES,
  getMonthKeyFromDate,
  isValidDateKey,
  isValidMonthKey,
  roundMoney,
  shiftDateKey,
  toLocalDateKey,
} from './budget';

export const STORAGE_KEY = 'sobreclaro_state_v2';

export function createEmptyOnboardingState(todayDate?: string): BudgetState {
  const today = todayDate || toLocalDateKey(new Date());
  return {
    onboardingComplete: false,
    tourCompleted: false,
    userName: '',
    activeMonth: getMonthKeyFromDate(today),
    totalMoney: 240,
    savingsTarget: 48,
    previousSavings: 0,
    savingsGoalName: '',
    savingsGoalAmount: 0,
    features: { ...DEFAULT_OPTIONAL_FEATURES },
    recurringExpenses: [],
    debts: [],
    exchangeRate: 0,
    exchangeRateSource: 'bcv',
    rateDisabledByUser: false,
    displayCurrency: 'usd',
    privacyMode: false,
    reminderEnabled: false,
    reminderTime: '20:00',
    expenses: [],
    incomeEntries: [],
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
    activeMonth: getMonthKeyFromDate(today),
    totalMoney: 240,
    savingsTarget: 48,
    previousSavings: 300,
    savingsGoalName: 'Comprar un iPhone',
    savingsGoalAmount: 500,
    features: {
      savingsGoal: true,
      recurringExpenses: false,
      p2pTracker: false,
      debtsTracker: false,
    },
    recurringExpenses: [],
    debts: [],
    exchangeRate: 54.5,
    exchangeRateSource: 'bcv',
    displayCurrency: 'usd',
    privacyMode: false,
    reminderEnabled: false,
    reminderTime: '20:00',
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
    incomeEntries: [
      {
        id: 'inc-demo-1',
        date: shiftDateKey(today, -5),
        time: '08:00',
        description: 'Ingreso del mes',
        amount: 240,
        savedAmount: 48,
      },
    ],
    zeroSpendDates: [shiftDateKey(today, -3)],
    darkMode: false,
  };
}

const VALID_RATE_SOURCES: ReadonlySet<string> = new Set([
  'bcv',
  'bcv_euro',
  'binance',
  'custom',
]);

function sanitizeRateSource(value: unknown): ExchangeRateSource | undefined {
  return typeof value === 'string' && VALID_RATE_SOURCES.has(value)
    ? (value as ExchangeRateSource)
    : undefined;
}

function sanitizeDisplayCurrency(value: unknown): DisplayCurrency {
  return value === 'bs' ? 'bs' : 'usd';
}

export function parseBudgetState(raw: string | null): BudgetState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Omit<
      Partial<BudgetState>,
      'expenses' | 'recurringExpenses' | 'incomeEntries' | 'debts'
    > & {
      expenses?: Array<Partial<Expense>>;
      recurringExpenses?: Array<Partial<RecurringExpense>>;
      incomeEntries?: Array<Partial<IncomeEntry>>;
      debts?: Array<Partial<DebtItem>>;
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
      .map((exp) => {
        const mapped: Expense = {
          id: exp.id,
          date: exp.date,
          time:
            typeof exp.time === 'string' && exp.time.trim()
              ? exp.time
              : '12:00',
          description: exp.description.trim() || 'Gasto',
          amount: roundMoney(exp.amount),
        };
        if (
          typeof exp.amountBs === 'number' &&
          Number.isFinite(exp.amountBs) &&
          exp.amountBs > 0
        ) {
          mapped.amountBs = roundMoney(exp.amountBs);
        }
        if (
          typeof exp.rateUsed === 'number' &&
          Number.isFinite(exp.rateUsed) &&
          exp.rateUsed > 0
        ) {
          mapped.rateUsed = roundMoney(exp.rateUsed);
        }
        const safeSrc = sanitizeRateSource(exp.rateSource);
        if (safeSrc) {
          mapped.rateSource = safeSrc;
        }
        if (exp.isP2P) {
          mapped.isP2P = true;
        }
        if (typeof exp.p2pReason === 'string' && exp.p2pReason.trim()) {
          mapped.p2pReason = exp.p2pReason.trim().slice(0, 60);
        }
        return mapped;
      });

    const sanitizedIncomes: IncomeEntry[] = Array.isArray(parsed.incomeEntries)
      ? parsed.incomeEntries
          .filter(
            (inc): inc is Partial<IncomeEntry> & { id: string; date: string; amount: number } =>
              Boolean(inc) &&
              typeof inc.id === 'string' &&
              inc.id.trim().length > 0 &&
              isValidDateKey(inc.date) &&
              typeof inc.amount === 'number' &&
              Number.isFinite(inc.amount) &&
              inc.amount > 0 &&
              inc.amount <= 1_000_000_000
          )
          .map((inc) => ({
            id: inc.id,
            date: inc.date,
            time:
              typeof inc.time === 'string' && inc.time.trim()
                ? inc.time
                : '09:00',
            description:
              typeof inc.description === 'string' && inc.description.trim()
                ? inc.description.trim().slice(0, 60)
                : 'Ingreso',
            amount: roundMoney(inc.amount),
            savedAmount:
              typeof inc.savedAmount === 'number' &&
              Number.isFinite(inc.savedAmount) &&
              inc.savedAmount >= 0
                ? roundMoney(Math.min(inc.savedAmount, inc.amount))
                : undefined,
          }))
      : [];

    const sanitizedRecurring: RecurringExpense[] = Array.isArray(parsed.recurringExpenses)
      ? parsed.recurringExpenses
          .filter(
            (r): r is Partial<RecurringExpense> & { id: string; name: string; amount: number } =>
              Boolean(r) &&
              typeof r.id === 'string' &&
              r.id.trim().length > 0 &&
              typeof r.name === 'string' &&
              r.name.trim().length > 0 &&
              typeof r.amount === 'number' &&
              Number.isFinite(r.amount) &&
              r.amount > 0 &&
              r.amount <= 1_000_000_000
          )
          .map((r) => ({
            id: r.id,
            name: r.name.trim().slice(0, 48),
            amount: roundMoney(r.amount),
            paidMonths: Array.isArray(r.paidMonths)
              ? r.paidMonths.filter((m): m is string => isValidMonthKey(m))
              : [],
          }))
      : [];

    const sanitizedDebts: DebtItem[] = Array.isArray(parsed.debts)
      ? parsed.debts
          .filter(
            (d): d is Partial<DebtItem> & { id: string; person: string; totalAmount: number } =>
              Boolean(d) &&
              typeof d.id === 'string' &&
              d.id.trim().length > 0 &&
              typeof d.person === 'string' &&
              d.person.trim().length > 0 &&
              typeof d.totalAmount === 'number' &&
              Number.isFinite(d.totalAmount) &&
              d.totalAmount > 0 &&
              d.totalAmount <= 1_000_000_000
          )
          .map((d) => {
            const total = roundMoney(d.totalAmount);
            const rawPaid =
              typeof d.paidAmount === 'number' && Number.isFinite(d.paidAmount) && d.paidAmount >= 0
                ? roundMoney(d.paidAmount)
                : 0;
            return {
              id: d.id,
              person: d.person.trim().slice(0, 48),
              note:
                typeof d.note === 'string' && d.note.trim()
                  ? d.note.trim().slice(0, 60)
                  : undefined,
              direction: d.direction === 'owed_to_me' ? 'owed_to_me' : 'owe',
              totalAmount: total,
              paidAmount: Math.min(total, rawPaid),
              createdDate: isValidDateKey(d.createdDate)
                ? d.createdDate
                : toLocalDateKey(new Date()),
            };
          })
      : [];

    const parsedGoalAmount =
      typeof parsed.savingsGoalAmount === 'number' &&
      Number.isFinite(parsed.savingsGoalAmount) &&
      parsed.savingsGoalAmount >= 0
        ? roundMoney(Math.min(parsed.savingsGoalAmount, 1_000_000_000))
        : 0;

    // Preserve existing users' configured goals when migrating states created before `features`
    const hasExplicitFeatures =
      parsed.features && typeof parsed.features === 'object';
    const sanitizedFeatures: OptionalFeatures = {
      savingsGoal: hasExplicitFeatures
        ? Boolean(parsed.features?.savingsGoal)
        : parsedGoalAmount > 0,
      recurringExpenses: hasExplicitFeatures
        ? Boolean(parsed.features?.recurringExpenses)
        : sanitizedRecurring.length > 0,
      p2pTracker: hasExplicitFeatures
        ? Boolean(parsed.features?.p2pTracker)
        : false,
      debtsTracker: hasExplicitFeatures
        ? Boolean(parsed.features?.debtsTracker)
        : sanitizedDebts.length > 0,
    };

    const safeExchangeRate =
      typeof parsed.exchangeRate === 'number' &&
      Number.isFinite(parsed.exchangeRate) &&
      parsed.exchangeRate >= 0
        ? roundMoney(Math.min(parsed.exchangeRate, 1_000_000_000))
        : 0;

    return {
      onboardingComplete,
      tourCompleted:
        typeof parsed.tourCompleted === 'boolean'
          ? parsed.tourCompleted
          : onboardingComplete,
      userName:
        typeof parsed.userName === 'string' ? parsed.userName.slice(0, 60) : '',
      activeMonth: isValidMonthKey(parsed.activeMonth)
        ? parsed.activeMonth
        : undefined,
      totalMoney: safeTotalMoney,
      savingsTarget: safeSavingsTarget,
      previousSavings:
        typeof parsed.previousSavings === 'number' &&
        Number.isFinite(parsed.previousSavings) &&
        parsed.previousSavings >= 0
          ? roundMoney(Math.min(parsed.previousSavings, 1_000_000_000))
          : 0,
      savingsGoalName:
        typeof parsed.savingsGoalName === 'string'
          ? parsed.savingsGoalName.trim().slice(0, 50)
          : '',
      savingsGoalAmount: parsedGoalAmount,
      features: sanitizedFeatures,
      recurringExpenses: sanitizedRecurring,
      debts: sanitizedDebts,
      exchangeRate: safeExchangeRate,
      exchangeRateSource:
        sanitizeRateSource(parsed.exchangeRateSource) ||
        (safeExchangeRate > 0 ? 'custom' : 'bcv'),
      rateDisabledByUser: Boolean(parsed.rateDisabledByUser),
      displayCurrency:
        safeExchangeRate > 0
          ? sanitizeDisplayCurrency(parsed.displayCurrency)
          : 'usd',
      privacyMode: Boolean(parsed.privacyMode),
      reminderEnabled: Boolean(parsed.reminderEnabled),
      reminderTime:
        typeof parsed.reminderTime === 'string' &&
        /^\d{2}:\d{2}$/.test(parsed.reminderTime)
          ? parsed.reminderTime
          : '20:00',
      expenses: sanitizedExpenses,
      incomeEntries: sanitizedIncomes,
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

// Coalesced async persistence queue: guarantees writes to Capacitor Preferences
// never race out of order and lets resume wait for pending writes before reading.
let pendingNativeWrite: string | null = null;
let nativeWriteChain: Promise<void> = Promise.resolve();

export function waitForPendingNativeWrites(): Promise<void> {
  return nativeWriteChain;
}

/**
 * Merges expenses added externally by Android home-screen widgets into the
 * current in-memory state without clobbering newer unsaved UI edits.
 */
export function mergeWidgetExpenses(
  current: BudgetState,
  fromStorage: BudgetState
): BudgetState {
  const existingIds = new Set(current.expenses.map((e) => e.id));
  const addedByWidget = fromStorage.expenses.filter((e) => !existingIds.has(e.id));
  if (addedByWidget.length === 0) return current;

  const addedDates = new Set(addedByWidget.map((e) => e.date));
  return {
    ...current,
    expenses: [...current.expenses, ...addedByWidget],
    zeroSpendDates: current.zeroSpendDates.filter((d) => !addedDates.has(d)),
  };
}

/**
 * Persists state to both native device storage (@capacitor/preferences) and
 * localStorage cache using a coalesced write queue so rapid edits never overwrite
 * newer state out of order.
 */
export function saveBudgetStateNative(state: BudgetState): Promise<void> {
  saveBudgetState(state);
  if (!Capacitor.isNativePlatform()) return Promise.resolve();

  pendingNativeWrite = JSON.stringify(state);
  nativeWriteChain = nativeWriteChain.then(async () => {
    const payload = pendingNativeWrite;
    if (payload === null) return;
    pendingNativeWrite = null;
    try {
      await Preferences.set({
        key: STORAGE_KEY,
        value: payload,
      });
    } catch {
      // Ignore transient native storage write errors cleanly
    }
  });
  return nativeWriteChain;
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
