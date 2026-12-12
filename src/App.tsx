import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, MotionConfig, motion, type Variants } from 'motion/react';
import { AddExpenseSheet } from './components/AddExpenseSheet';
import { AppShell } from './components/AppShell';
import {
  EASE_FLUID,
  PrivacyContext,
  SPRING_SNAPPY,
  TAP_SCALE,
} from './components/MotionPrimitives';
import type { QuickMoneyActionMode } from './components/QuickMoneyActionModal';
import { TodayView } from './components/TodayView';
import {
  AppView,
  BudgetState,
  DebtDirection,
  DebtItem,
  DisplayCurrency,
  ExchangeRateSource,
  Expense,
  IncomeEntry,
  LiveRatesSnapshot,
  OptionalFeatures,
} from './types/budget';
import {
  applyDebtPayment,
  applyExtraIncome,
  applyMonthRollover,
  applyWithdrawFromSavings,
  computeBudgetOverview,
  computeMonthRolloverSummary,
  formatDateShortEs,
  getMonthKeyFromDate,
  isValidDateKey,
  isValidMonthKey,
  resolveFeatures,
  roundMoney,
  toLocalDateKey,
} from './utils/budget';
import { syncDailyReminder } from './utils/reminders';
import {
  fetchLiveVenezuelaRates,
  loadCachedRatesSync,
} from './utils/exchangeRates';
import {
  hideNativeSplash,
  notifyNativeWidgets,
  registerAndroidBackHandler,
  registerAppResumeHandler,
  syncNativeStatusBar,
} from './utils/nativeAndroid';
import {
  createDemoState,
  createEmptyOnboardingState,
  loadBudgetState,
  loadBudgetStateNative,
  saveBudgetStateNative,
} from './utils/storage';

// Code-split heavier non-initial views & modals (recharts stays out of initial startup bundle!)
const SummaryView = lazy(() =>
  import('./components/SummaryView').then((m) => ({ default: m.SummaryView }))
);
const SalaryView = lazy(() =>
  import('./components/SalaryView').then((m) => ({ default: m.SalaryView }))
);
const GuideView = lazy(() =>
  import('./components/GuideView').then((m) => ({ default: m.GuideView }))
);
const OnboardingWizard = lazy(() =>
  import('./components/OnboardingWizard').then((m) => ({
    default: m.OnboardingWizard,
  }))
);
const ExchangeRateModal = lazy(() =>
  import('./components/ExchangeRateModal').then((m) => ({
    default: m.ExchangeRateModal,
  }))
);
const GuidedTourOverlay = lazy(() =>
  import('./components/GuidedTourOverlay').then((m) => ({
    default: m.GuidedTourOverlay,
  }))
);
const NewMonthModal = lazy(() =>
  import('./components/NewMonthModal').then((m) => ({
    default: m.NewMonthModal,
  }))
);
const QuickMoneyActionModal = lazy(() =>
  import('./components/QuickMoneyActionModal').then((m) => ({
    default: m.QuickMoneyActionModal,
  }))
);

const RATE_STALE_MS = 30 * 60 * 1000; // Refresh automatically on resume after 30 min

const VIEW_ORDER: Record<AppView, number> = {
  inicio: 0,
  dinero: 1,
  resumen: 2,
  guia: 3,
};

const viewSlideVariants: Variants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir * 16,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: EASE_FLUID },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -12,
    transition: { duration: 0.13, ease: EASE_FLUID },
  }),
};

function applyRatesToState(
  prev: BudgetState,
  rates: LiveRatesSnapshot
): BudgetState {
  if (prev.rateDisabledByUser) {
    return prev;
  }

  // First-time auto-apply: default straight to live BCV (or Binance fallback)
  if (prev.exchangeRate <= 0) {
    if (rates.bcv) {
      return {
        ...prev,
        exchangeRate: rates.bcv,
        exchangeRateSource: 'bcv',
      };
    }
    if (rates.binance) {
      return {
        ...prev,
        exchangeRate: rates.binance,
        exchangeRateSource: 'binance',
      };
    }
    return prev;
  }

  // Keep live-tracked source fresh automatically
  if (prev.exchangeRateSource === 'bcv' && rates.bcv && prev.exchangeRate !== rates.bcv) {
    return { ...prev, exchangeRate: rates.bcv };
  }
  if (
    prev.exchangeRateSource === 'bcv_euro' &&
    rates.bcvEuro &&
    prev.exchangeRate !== rates.bcvEuro
  ) {
    return { ...prev, exchangeRate: rates.bcvEuro };
  }
  if (
    prev.exchangeRateSource === 'binance' &&
    rates.binance &&
    prev.exchangeRate !== rates.binance
  ) {
    return { ...prev, exchangeRate: rates.binance };
  }

  return prev;
}

function getMockDateFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('mockDate');
  return isValidDateKey(raw) ? raw : null;
}

function getEffectiveTodayDate(): string {
  return getMockDateFromUrl() || toLocalDateKey(new Date());
}

function getInitialState(): BudgetState {
  const realToday = toLocalDateKey(new Date());
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';

  const saved = loadBudgetState();
  if (saved) {
    if (autostart && !saved.onboardingComplete) {
      return {
        ...saved,
        onboardingComplete: true,
        tourCompleted: true,
        activeMonth: saved.activeMonth || getMonthKeyFromDate(realToday),
      };
    }
    return saved;
  }

  if (autostart) {
    return createDemoState(realToday);
  }

  return createEmptyOnboardingState(realToday);
}

export default function App() {
  const mockDateParam = useMemo(() => getMockDateFromUrl(), []);
  const [todayDate, setTodayDate] = useState<string>(getEffectiveTodayDate);
  const [state, setState] = useState<BudgetState>(getInitialState);
  const [isHydrated, setIsHydrated] = useState<boolean>(
    () => !Capacitor.isNativePlatform()
  );
  const [activeView, setActiveView] = useState<AppView>('inicio');
  const [navDirection, setNavDirection] = useState<number>(1);
  const prevViewRef = useRef<AppView>('inicio');
  const [isReconfiguring, setIsReconfiguring] = useState(false);
  const [replayTourOpen, setReplayTourOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [moneyActionMode, setMoneyActionMode] =
    useState<QuickMoneyActionMode | null>(null);
  const [liveRates, setLiveRates] = useState<LiveRatesSnapshot | null>(() =>
    loadCachedRatesSync()
  );
  const [loadingRates, setLoadingRates] = useState(false);
  const [ratesFromCache, setRatesFromCache] = useState(true);
  const [deletedExpense, setDeletedExpense] = useState<Expense | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const lastRatesFetchRef = useRef<number>(0);
  const latestStateRef = useRef<BudgetState>(state);
  latestStateRef.current = state;

  const refreshLiveRates = useCallback(() => {
    setLoadingRates(true);
    lastRatesFetchRef.current = Date.now();
    void fetchLiveVenezuelaRates()
      .then(({ rates, fromCache }) => {
        if (rates) {
          setLiveRates(rates);
          setRatesFromCache(fromCache);
          setState((prev) => applyRatesToState(prev, rates));
          void notifyNativeWidgets();
        }
      })
      .finally(() => {
        setLoadingRates(false);
      });
  }, []);

  // Hydrate from native Android storage (SharedPreferences) before writing back
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    void loadBudgetStateNative().then((nativeSaved) => {
      if (cancelled) return;
      if (nativeSaved) {
        setState(nativeSaved);
      }
      setIsHydrated(true);
      void hideNativeSplash();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatically fetch & apply live bank rates (BCV, BCV Euro, Binance) once hydrated
  useEffect(() => {
    if (!isHydrated) return;
    refreshLiveRates();
  }, [isHydrated, refreshLiveRates]);

  // Refresh todayDate, re-hydrate widget expenses, and refresh stale rates on app resume
  useEffect(() => {
    return registerAppResumeHandler(() => {
      const latest = getEffectiveTodayDate();
      setTodayDate((prev) => (prev === latest ? prev : latest));

      if (Date.now() - lastRatesFetchRef.current > RATE_STALE_MS) {
        refreshLiveRates();
      }

      if (Capacitor.isNativePlatform()) {
        void loadBudgetStateNative().then((nativeSaved) => {
          if (nativeSaved) {
            setState(nativeSaved);
          }
        });
      }
    });
  }, [refreshLiveRates]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const handleSelectView = useCallback((nextView: AppView) => {
    setActiveView((current) => {
      if (nextView === current) return current;
      const prevIdx = VIEW_ORDER[prevViewRef.current];
      const nextIdx = VIEW_ORDER[nextView];
      setNavDirection(nextIdx >= prevIdx ? 1 : -1);
      prevViewRef.current = nextView;
      return nextView;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    void syncNativeStatusBar(state.darkMode);
  }, [state.darkMode]);

  // Debounced persistence (120ms) with instant flush when backgrounding/closing
  useEffect(() => {
    if (!isHydrated) return;
    const timer = window.setTimeout(() => {
      void saveBudgetStateNative(state).then(() => notifyNativeWidgets());
    }, 120);

    return () => {
      window.clearTimeout(timer);
    };
  }, [state, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    const flushNow = () => {
      void saveBudgetStateNative(latestStateRef.current).then(() =>
        notifyNativeWidgets()
      );
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isHydrated]);

  const currentMonthKey = useMemo(
    () => getMonthKeyFromDate(todayDate),
    [todayDate]
  );

  // Infer activeMonth for legacy saved data (before activeMonth existed)
  const inferredActiveMonth = useMemo(() => {
    if (isValidMonthKey(state.activeMonth)) {
      return state.activeMonth;
    }
    const realMonth = getMonthKeyFromDate(toLocalDateKey(new Date()));
    if (state.expenses.length > 0) {
      let latestExpMonth = '';
      for (const exp of state.expenses) {
        const m = exp.date.slice(0, 7);
        if (m > latestExpMonth) latestExpMonth = m;
      }
      if (isValidMonthKey(latestExpMonth)) {
        return latestExpMonth;
      }
    }
    return realMonth;
  }, [state.activeMonth, state.expenses]);

  // Stamp activeMonth cleanly if missing and we are still in the same month
  useEffect(() => {
    if (!isHydrated || !state.onboardingComplete) return;
    if (!isValidMonthKey(state.activeMonth) && inferredActiveMonth >= currentMonthKey) {
      setState((prev) => ({ ...prev, activeMonth: currentMonthKey }));
    }
  }, [isHydrated, state.onboardingComplete, state.activeMonth, inferredActiveMonth, currentMonthKey]);

  const needsMonthRollover =
    isHydrated &&
    state.onboardingComplete &&
    !isReconfiguring &&
    inferredActiveMonth < currentMonthKey;

  const rolloverSummary = useMemo(() => {
    if (!needsMonthRollover) return null;
    return computeMonthRolloverSummary(
      { ...state, activeMonth: inferredActiveMonth },
      currentMonthKey
    );
  }, [needsMonthRollover, state, inferredActiveMonth, currentMonthKey]);

  const overview = useMemo(
    () => computeBudgetOverview(state, todayDate),
    [state, todayDate]
  );

  const isTourOpen =
    state.onboardingComplete &&
    !isReconfiguring &&
    !needsMonthRollover &&
    (!state.tourCompleted || replayTourOpen);

  // Handle Android hardware / gesture back button naturally
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (moneyActionMode) {
        setMoneyActionMode(null);
        return true;
      }
      if (rateModalOpen) {
        setRateModalOpen(false);
        return true;
      }
      if (sheetOpen) {
        setSheetOpen(false);
        setEditingExpense(null);
        return true;
      }
      if (isTourOpen) {
        setState((prev) => ({ ...prev, tourCompleted: true }));
        setReplayTourOpen(false);
        return true;
      }
      if (isReconfiguring) {
        setIsReconfiguring(false);
        return true;
      }
      if (state.onboardingComplete && activeView !== 'inicio') {
        handleSelectView('inicio');
        return true;
      }
      return false;
    });
  }, [
    moneyActionMode,
    rateModalOpen,
    sheetOpen,
    isTourOpen,
    isReconfiguring,
    state.onboardingComplete,
    activeView,
    handleSelectView,
  ]);

  const handleToggleDarkMode = useCallback(() => {
    setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const handleTogglePrivacyMode = useCallback(() => {
    setState((prev) => ({ ...prev, privacyMode: !prev.privacyMode }));
  }, []);

  const handleCompleteOnboarding = useCallback((nextState: BudgetState) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setState((prev) => {
      const existingIncomes = prev.incomeEntries || [];
      const shouldSeedInitialIncome =
        existingIncomes.length === 0 && nextState.totalMoney > 0;
      const seededIncomes: IncomeEntry[] = shouldSeedInitialIncome
        ? [
            {
              id: `inc-${Date.now()}-init`,
              date: todayDate,
              time: `${hh}:${mm}`,
              description: 'Ingreso del mes',
              amount: roundMoney(nextState.totalMoney),
              savedAmount:
                nextState.savingsTarget > 0
                  ? roundMoney(nextState.savingsTarget)
                  : undefined,
            },
          ]
        : existingIncomes;

      const completed: BudgetState = {
        ...nextState,
        onboardingComplete: true,
        activeMonth: currentMonthKey,
        incomeEntries: seededIncomes,
        exchangeRate:
          nextState.exchangeRate > 0 ? nextState.exchangeRate : prev.exchangeRate,
        exchangeRateSource:
          nextState.exchangeRate > 0
            ? nextState.exchangeRateSource
            : prev.exchangeRateSource,
      };
      return completed;
    });
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    setActiveView('inicio');
  }, [currentMonthKey, todayDate]);

  const handleConfirmMonthRollover = useCallback(
    (options: {
      rollLeftoverToSavings: boolean;
      nextTotalMoney: number;
      nextSavingsTarget: number;
    }) => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setState((prev) => {
        const rolled = applyMonthRollover(
          { ...prev, activeMonth: inferredActiveMonth },
          currentMonthKey,
          options
        );
        if (options.nextTotalMoney <= 0) return rolled;
        const entry: IncomeEntry = {
          id: `inc-${Date.now()}-month`,
          date: todayDate,
          time: `${hh}:${mm}`,
          description: 'Ingreso del mes',
          amount: roundMoney(options.nextTotalMoney),
          savedAmount:
            options.nextSavingsTarget > 0
              ? roundMoney(options.nextSavingsTarget)
              : undefined,
        };
        return {
          ...rolled,
          incomeEntries: [...(rolled.incomeEntries || []), entry],
        };
      });
      setActiveView('inicio');
    },
    [inferredActiveMonth, currentMonthKey, todayDate]
  );

  const handleFinishTour = useCallback(() => {
    setState((prev) => ({ ...prev, tourCompleted: true }));
    setReplayTourOpen(false);
  }, []);

  const handleLoadDemo = useCallback(() => {
    setState((prev) => {
      const demo = createDemoState(todayDate);
      const next: BudgetState = {
        ...demo,
        darkMode: prev.darkMode,
        exchangeRate:
          liveRates?.bcv ?? (prev.exchangeRate > 0 ? prev.exchangeRate : demo.exchangeRate),
        exchangeRateSource: liveRates?.bcv ? 'bcv' : 'bcv',
        rateDisabledByUser: false,
      };
      return next;
    });
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    setActiveView('inicio');
  }, [todayDate, liveRates]);

  const handleResetAll = useCallback(() => {
    setState((prev) => ({
      ...createEmptyOnboardingState(),
      darkMode: prev.darkMode,
      exchangeRate: liveRates?.bcv ?? 0,
      exchangeRateSource: 'bcv',
      rateDisabledByUser: false,
    }));
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    setActiveView('inicio');
  }, [liveRates]);

  const openAddExpense = useCallback(() => {
    setEditingExpense(null);
    setSheetOpen(true);
  }, []);

  const handleOpenEditExpense = useCallback((expense: Expense) => {
    setEditingExpense(expense);
    setSheetOpen(true);
  }, []);

  const handleCloseExpenseSheet = useCallback(() => {
    setSheetOpen(false);
    setEditingExpense(null);
  }, []);

  const handleAddExpense = useCallback((expenseData: Omit<Expense, 'id'>) => {
    const newExpense: Expense = {
      ...expenseData,
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      expenses: [...prev.expenses, newExpense],
      zeroSpendDates: prev.zeroSpendDates.filter(
        (d) => d !== expenseData.date
      ),
    }));
  }, []);

  const handleUpdateExpense = useCallback((updated: Expense) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((exp) =>
        exp.id === updated.id ? updated : exp
      ),
      zeroSpendDates: prev.zeroSpendDates.filter((d) => d !== updated.date),
    }));
  }, []);

  const handleDeleteExpense = useCallback((expenseId: string) => {
    const target =
      latestStateRef.current.expenses.find((exp) => exp.id === expenseId) ||
      null;
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((exp) => exp.id !== expenseId),
    }));
    if (target) {
      setDeletedExpense(target);
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      undoTimerRef.current = window.setTimeout(() => {
        setDeletedExpense(null);
        undoTimerRef.current = null;
      }, 4500);
    }
  }, []);

  const handleUndoDelete = useCallback(() => {
    setDeletedExpense((current) => {
      if (!current) return null;
      const toRestore = current;
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
      setState((prev) => {
        if (prev.expenses.some((exp) => exp.id === toRestore.id)) return prev;
        return {
          ...prev,
          expenses: [...prev.expenses, toRestore],
          zeroSpendDates: prev.zeroSpendDates.filter(
            (d) => d !== toRestore.date
          ),
        };
      });
      return null;
    });
  }, []);

  const handleToggleZeroSpendToday = useCallback(() => {
    setState((prev) => {
      const exists = prev.zeroSpendDates.includes(todayDate);
      return {
        ...prev,
        zeroSpendDates: exists
          ? prev.zeroSpendDates.filter((d) => d !== todayDate)
          : [...prev.zeroSpendDates, todayDate],
      };
    });
  }, [todayDate]);

  const handleUpdateMoneyConfig = useCallback(
    (updates: {
      totalMoney: number;
      savingsTarget: number;
      previousSavings: number;
      exchangeRate: number;
      exchangeRateSource: ExchangeRateSource;
    }) => {
      setState((prev) => ({
        ...prev,
        ...updates,
        rateDisabledByUser: updates.exchangeRate <= 0,
        displayCurrency:
          updates.exchangeRate <= 0 ? 'usd' : prev.displayCurrency || 'usd',
      }));
    },
    []
  );

  const handleSelectExchangeRate = useCallback(
    (exchangeRate: number, exchangeRateSource: ExchangeRateSource) => {
      setState((prev) => ({
        ...prev,
        exchangeRate,
        exchangeRateSource,
        rateDisabledByUser: false,
      }));
    },
    []
  );

  const handleClearExchangeRate = useCallback(() => {
    setState((prev) => ({
      ...prev,
      exchangeRate: 0,
      exchangeRateSource: 'custom',
      rateDisabledByUser: true,
      displayCurrency: 'usd',
    }));
  }, []);

  const handleChangeDisplayCurrency = useCallback(
    (displayCurrency: DisplayCurrency) => {
      setState((prev) => ({
        ...prev,
        displayCurrency,
      }));
    },
    []
  );

  const handleOpenRateModal = useCallback(() => {
    setRateModalOpen(true);
    if (!loadingRates && Date.now() - lastRatesFetchRef.current > 60_000) {
      refreshLiveRates();
    }
  }, [loadingRates, refreshLiveRates]);

  const handleUpdateUserName = useCallback((userName: string) => {
    setState((prev) => ({
      ...prev,
      userName,
    }));
  }, []);

  const handleUpdatePreviousSavings = useCallback((previousSavings: number) => {
    setState((prev) => ({
      ...prev,
      previousSavings,
    }));
  }, []);

  const handleAddExtraIncome = useCallback(
    (amountUsd: number, savePercent: number, description?: string) => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const safeAmount = roundMoney(Math.max(0, amountUsd));
      const clampedPct = Math.min(100, Math.max(0, savePercent));
      const savedAmount = roundMoney((safeAmount * clampedPct) / 100);
      const entry: IncomeEntry = {
        id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: todayDate,
        time: `${hh}:${mm}`,
        description: (description || 'Ingreso extra').trim().slice(0, 60) || 'Ingreso extra',
        amount: safeAmount,
        savedAmount: savedAmount > 0 ? savedAmount : undefined,
      };
      setState((prev) => {
        const next = applyExtraIncome(prev, safeAmount, clampedPct);
        return {
          ...next,
          incomeEntries: [...(next.incomeEntries || []), entry],
        };
      });
    },
    [todayDate]
  );

  const handleDeleteIncomeEntry = useCallback((incomeId: string) => {
    setState((prev) => {
      const list = prev.incomeEntries || [];
      const target = list.find((item) => item.id === incomeId);
      if (!target) return prev;
      const activeMonth = prev.activeMonth || currentMonthKey;
      const affectsCurrentMonth = target.date.startsWith(activeMonth);
      const nextTotalMoney = affectsCurrentMonth
        ? roundMoney(Math.max(0, prev.totalMoney - target.amount))
        : prev.totalMoney;
      const nextSavings = affectsCurrentMonth
        ? roundMoney(
            Math.min(
              nextTotalMoney,
              Math.max(0, prev.savingsTarget - (target.savedAmount || 0))
            )
          )
        : prev.savingsTarget;
      return {
        ...prev,
        totalMoney: nextTotalMoney,
        savingsTarget: nextSavings,
        incomeEntries: list.filter((item) => item.id !== incomeId),
      };
    });
  }, [currentMonthKey]);

  const handleWithdrawFromSavings = useCallback((amountUsd: number) => {
    setState((prev) => applyWithdrawFromSavings(prev, amountUsd));
  }, []);

  const handleUpdateSavingsGoal = useCallback((name: string, amount: number) => {
    setState((prev) => ({
      ...prev,
      savingsGoalName: name,
      savingsGoalAmount: amount,
    }));
  }, []);

  const handleToggleFeature = useCallback((key: keyof OptionalFeatures) => {
    setState((prev) => {
      const current = resolveFeatures(prev);
      return {
        ...prev,
        features: {
          ...current,
          [key]: !current[key],
        },
      };
    });
  }, []);

  const handleAddRecurringExpense = useCallback((name: string, amountUsd: number) => {
    const newItem = {
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      amount: amountUsd,
      paidMonths: [] as string[],
    };
    setState((prev) => ({
      ...prev,
      recurringExpenses: [...(prev.recurringExpenses || []), newItem],
    }));
  }, []);

  const handleToggleRecurringPaid = useCallback(
    (id: string) => {
      const monthKey = overview.activeMonthKey;
      setState((prev) => ({
        ...prev,
        recurringExpenses: (prev.recurringExpenses || []).map((item) => {
          if (item.id !== id) return item;
          const alreadyPaid = item.paidMonths.includes(monthKey);
          return {
            ...item,
            paidMonths: alreadyPaid
              ? item.paidMonths.filter((m) => m !== monthKey)
              : [...item.paidMonths, monthKey],
          };
        }),
      }));
    },
    [overview.activeMonthKey]
  );

  const handleDeleteRecurringExpense = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      recurringExpenses: (prev.recurringExpenses || []).filter((item) => item.id !== id),
    }));
  }, []);

  const handleAddDebt = useCallback(
    (debt: {
      person: string;
      note?: string;
      direction: DebtDirection;
      totalAmount: number;
    }) => {
      const newDebt: DebtItem = {
        id: `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        person: debt.person,
        note: debt.note,
        direction: debt.direction,
        totalAmount: roundMoney(debt.totalAmount),
        paidAmount: 0,
        createdDate: todayDate,
      };
      setState((prev) => ({
        ...prev,
        debts: [newDebt, ...(prev.debts || [])],
      }));
    },
    [todayDate]
  );

  const handlePayDebt = useCallback(
    (debtId: string, paymentUsd: number, reflectInBalance: boolean) => {
      const safePay = roundMoney(Math.max(0, paymentUsd));
      if (safePay <= 0) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');

      setState((prev) => {
        const list = prev.debts || [];
        const target = list.find((d) => d.id === debtId);
        if (!target) return prev;
        const remaining = roundMoney(Math.max(0, target.totalAmount - target.paidAmount));
        const appliedPay = roundMoney(Math.min(remaining, safePay));
        if (appliedPay <= 0) return prev;

        const nextDebts = list.map((d) =>
          d.id === debtId ? applyDebtPayment(d, appliedPay) : d
        );

        if (!reflectInBalance) {
          return { ...prev, debts: nextDebts };
        }

        if (target.direction === 'owe') {
          const payExpense: Expense = {
            id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            date: todayDate,
            time: `${hh}:${mm}`,
            description: `Pago deuda · ${target.person}`,
            amount: appliedPay,
          };
          return {
            ...prev,
            debts: nextDebts,
            expenses: [...prev.expenses, payExpense],
            zeroSpendDates: prev.zeroSpendDates.filter((d) => d !== todayDate),
          };
        }

        const collectedIncome: IncomeEntry = {
          id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: todayDate,
          time: `${hh}:${mm}`,
          description: `Cobro deuda · ${target.person}`,
          amount: appliedPay,
        };
        const withIncome = applyExtraIncome(prev, appliedPay, 0);
        return {
          ...withIncome,
          debts: nextDebts,
          incomeEntries: [...(withIncome.incomeEntries || []), collectedIncome],
        };
      });
    },
    [todayDate]
  );

  const handleDeleteDebt = useCallback((debtId: string) => {
    setState((prev) => ({
      ...prev,
      debts: (prev.debts || []).filter((d) => d.id !== debtId),
    }));
  }, []);

  const handleUpdateReminder = useCallback(
    async (enabled: boolean, time: string) => {
      const result = await syncDailyReminder(enabled, time);
      setState((prev) => ({
        ...prev,
        reminderEnabled: result.ok ? enabled : false,
        reminderTime: time,
      }));
      return result;
    },
    []
  );

  const handleImportState = useCallback((imported: BudgetState) => {
    setState((prev) => ({
      ...imported,
      onboardingComplete: true,
      tourCompleted: true,
      darkMode: prev.darkMode,
    }));
  }, []);

  const features = useMemo(() => resolveFeatures(state), [state]);
  const showOnboarding = !state.onboardingComplete || isReconfiguring;

  return (
    <MotionConfig reducedMotion="user">
      <PrivacyContext.Provider value={Boolean(state.privacyMode)}>
        <AnimatePresence mode="wait" initial={false}>
        {showOnboarding ? (
          <motion.div
            key="onboarding"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.22, ease: EASE_FLUID }}
          >
            <Suspense fallback={null}>
              <OnboardingWizard
                initialState={state}
                liveRates={liveRates}
                onComplete={handleCompleteOnboarding}
                onLoadDemo={handleLoadDemo}
                onToggleDarkMode={handleToggleDarkMode}
                isReconfiguring={isReconfiguring}
                onCancelReconfigure={() => setIsReconfiguring(false)}
              />
            </Suspense>
          </motion.div>
        ) : (
          <motion.div
            key="main-app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_FLUID }}
          >
            <AppShell
              activeView={activeView}
              onSelectView={handleSelectView}
              onOpenAddExpense={openAddExpense}
              sheetOpen={sheetOpen}
              darkMode={state.darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              privacyMode={Boolean(state.privacyMode)}
              onTogglePrivacyMode={handleTogglePrivacyMode}
              overlay={
                <>
                  <AddExpenseSheet
                    open={sheetOpen}
                    todayDate={todayDate}
                    exchangeRate={state.exchangeRate}
                    exchangeRateSource={state.exchangeRateSource || 'custom'}
                    liveRates={liveRates}
                    defaultCurrency={state.displayCurrency || 'usd'}
                    p2pEnabled={features.p2pTracker}
                    editingExpense={editingExpense}
                    onOpenRateModal={handleOpenRateModal}
                    onClose={handleCloseExpenseSheet}
                    onAddExpense={handleAddExpense}
                    onUpdateExpense={handleUpdateExpense}
                  />
                  <Suspense fallback={null}>
                    <QuickMoneyActionModal
                      mode={moneyActionMode}
                      totalSaved={overview.totalSaved}
                      baseRate={state.exchangeRate}
                      baseRateSource={state.exchangeRateSource || 'bcv'}
                      liveRates={liveRates}
                      onAddIncome={handleAddExtraIncome}
                      onWithdrawSavings={handleWithdrawFromSavings}
                      onClose={() => setMoneyActionMode(null)}
                    />
                  </Suspense>
                  <Suspense fallback={null}>
                    <ExchangeRateModal
                      open={rateModalOpen}
                      currentRate={state.exchangeRate}
                      currentSource={state.exchangeRateSource || 'custom'}
                      liveRates={liveRates}
                      loadingRates={loadingRates}
                      fromCache={ratesFromCache}
                      onRefreshRates={refreshLiveRates}
                      onSelectRate={handleSelectExchangeRate}
                      onClearRate={handleClearExchangeRate}
                      onClose={() => setRateModalOpen(false)}
                    />
                  </Suspense>
                  <Suspense fallback={null}>
                    <NewMonthModal
                      open={needsMonthRollover}
                      userName={state.userName}
                      summary={rolloverSummary}
                      currentTotalMoney={state.totalMoney}
                      currentSavingsTarget={state.savingsTarget}
                      onConfirm={handleConfirmMonthRollover}
                    />
                  </Suspense>
                  <Suspense fallback={null}>
                    <GuidedTourOverlay
                      open={isTourOpen}
                      userName={state.userName}
                      freeRemaining={overview.freeRemaining}
                      onSelectView={handleSelectView}
                      onFinish={handleFinishTour}
                    />
                  </Suspense>
                  {mockDateParam && (
                    <div className="fixed sm:absolute top-14 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
                      <a
                        href={window.location.pathname}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#350D36]/90 text-[#FCE6FC] text-[11px] font-semibold shadow-md backdrop-blur-sm whitespace-nowrap"
                      >
                        <span>Simulación: {formatDateShortEs(mockDateParam)}</span>
                        <span className="text-[#F5A8F1] underline">Salir</span>
                      </a>
                    </div>
                  )}
                  <AnimatePresence>
                    {deletedExpense && !sheetOpen && !isTourOpen && (
                      <motion.div
                        key="undo-delete-toast"
                        role="status"
                        initial={{ opacity: 0, y: 18, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 12, scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        className="fixed sm:absolute left-4 right-4 bottom-[calc(82px+env(safe-area-inset-bottom))] z-40 max-w-[398px] mx-auto rounded-full bg-[#350D36] dark:bg-[#2E1E33] text-white px-4 py-2.5 shadow-lg border border-white/10 flex items-center justify-between gap-3"
                      >
                        <span className="text-xs font-medium truncate">
                          Gasto eliminado: {deletedExpense.description}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={TAP_SCALE}
                          onClick={handleUndoDelete}
                          className="text-xs font-bold text-[#F5A8F1] hover:underline whitespace-nowrap cursor-pointer shrink-0 px-1.5 py-0.5"
                        >
                          Deshacer
                        </motion.button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              }
            >
              <AnimatePresence mode="wait" initial={false} custom={navDirection}>
                <motion.div
                  key={activeView}
                  custom={navDirection}
                  variants={viewSlideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  {activeView === 'inicio' && (
                    <TodayView
                      state={state}
                      overview={overview}
                      onOpenAddExpense={openAddExpense}
                      onEditExpense={handleOpenEditExpense}
                      onDeleteExpense={handleDeleteExpense}
                      onToggleZeroSpendToday={handleToggleZeroSpendToday}
                      onOpenRateModal={handleOpenRateModal}
                      onChangeDisplayCurrency={handleChangeDisplayCurrency}
                      onUpdatePreviousSavings={handleUpdatePreviousSavings}
                      onOpenExtraIncome={() => setMoneyActionMode('income')}
                      onOpenWithdrawSavings={() => setMoneyActionMode('withdraw')}
                      onUpdateSavingsGoal={handleUpdateSavingsGoal}
                      onAddRecurringExpense={handleAddRecurringExpense}
                      onToggleRecurringPaid={handleToggleRecurringPaid}
                      onDeleteRecurringExpense={handleDeleteRecurringExpense}
                      onAddDebt={handleAddDebt}
                      onPayDebt={handlePayDebt}
                      onDeleteDebt={handleDeleteDebt}
                    />
                  )}

                  {activeView === 'dinero' && (
                    <Suspense fallback={null}>
                      <SalaryView
                        state={state}
                        liveRates={liveRates}
                        onUpdateMoneyConfig={handleUpdateMoneyConfig}
                      />
                    </Suspense>
                  )}

                  {activeView === 'resumen' && (
                    <Suspense fallback={null}>
                      <SummaryView
                        state={state}
                        overview={overview}
                        onEditExpense={handleOpenEditExpense}
                        onDeleteExpense={handleDeleteExpense}
                        onDeleteIncomeEntry={handleDeleteIncomeEntry}
                        onUpdatePreviousSavings={handleUpdatePreviousSavings}
                        onImportState={handleImportState}
                      />
                    </Suspense>
                  )}

                  {activeView === 'guia' && (
                    <Suspense fallback={null}>
                      <GuideView
                        userName={state.userName}
                        features={features}
                        reminderEnabled={Boolean(state.reminderEnabled)}
                        reminderTime={state.reminderTime || '20:00'}
                        onToggleFeature={handleToggleFeature}
                        onUpdateUserName={handleUpdateUserName}
                        onUpdateReminder={handleUpdateReminder}
                        onStartGuidedTour={() => setReplayTourOpen(true)}
                        onRestartTutorial={() => setIsReconfiguring(true)}
                        onLoadDemo={handleLoadDemo}
                        onResetAll={handleResetAll}
                      />
                    </Suspense>
                  )}
                </motion.div>
              </AnimatePresence>
            </AppShell>
          </motion.div>
        )}
        </AnimatePresence>
      </PrivacyContext.Provider>
    </MotionConfig>
  );
}
