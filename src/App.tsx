import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, type Variants } from 'motion/react';
import { AppOverlays } from './components/AppOverlays';
import { AppShell } from './components/AppShell';
import { EASE_FLUID, PrivacyContext } from './components/MotionPrimitives';
import type { QuickMoneyActionMode } from './components/QuickMoneyActionModal';
import { TodayView } from './components/TodayView';
import {
  getEffectiveTodayDate,
  getInitialBudgetState,
  getMockDateFromUrl,
  useBudgetPersistence,
} from './hooks/useBudgetPersistence';
import { RATE_STALE_MS, useLiveRates } from './hooks/useLiveRates';
import {
  AppView,
  BudgetState,
  DebtDirection,
  DebtItem,
  DisplayCurrency,
  ExchangeRateSource,
  Expense,
  IncomeEntry,
  OptionalFeatures,
} from './types/budget';
import {
  applyDebtPayment,
  applyExtraIncome,
  applyMonthRollover,
  applyWithdrawFromSavings,
  computeBudgetOverview,
  computeMonthRolloverSummary,
  getMonthKeyFromDate,
  isValidMonthKey,
  resolveFeatures,
  roundMoney,
  toLocalDateKey,
} from './utils/budget';
import { buildBudgetDataIndex } from './utils/budgetIndex';
import {
  registerAndroidBackHandler,
  syncNativeStatusBar,
} from './utils/nativeAndroid';
import { syncDailyReminder } from './utils/reminders';
import {
  createDemoState,
  createEmptyOnboardingState,
} from './utils/storage';

const loadSummaryView = () =>
  import('./components/SummaryView').then((m) => ({ default: m.SummaryView }));
const loadSalaryView = () =>
  import('./components/SalaryView').then((m) => ({ default: m.SalaryView }));
const loadGuideView = () =>
  import('./components/GuideView').then((m) => ({ default: m.GuideView }));

const SummaryView = lazy(loadSummaryView);
const SalaryView = lazy(loadSalaryView);
const GuideView = lazy(loadGuideView);
const OnboardingWizard = lazy(() =>
  import('./components/OnboardingWizard').then((m) => ({
    default: m.OnboardingWizard,
  }))
);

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

export default function App() {
  const mockDateParam = useMemo(() => getMockDateFromUrl(), []);
  const [todayDate, setTodayDate] = useState<string>(getEffectiveTodayDate);
  const [state, setState] = useState<BudgetState>(getInitialBudgetState);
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
  const [deletedExpense, setDeletedExpense] = useState<Expense | null>(null);
  const deletedExpenseRef = useRef<Expense | null>(null);
  deletedExpenseRef.current = deletedExpense;

  const undoTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef<BudgetState>(state);
  latestStateRef.current = state;
  const refreshIfStaleRef = useRef<(maxAgeMs: number) => void>(() => {});

  const handleAppResume = useCallback(() => {
    const latest = getEffectiveTodayDate();
    setTodayDate((prev) => (prev === latest ? prev : latest));
    refreshIfStaleRef.current(RATE_STALE_MS);
  }, []);

  const isHydrated = useBudgetPersistence({
    state,
    latestStateRef,
    setState,
    onResume: handleAppResume,
  });

  const {
    liveRates,
    loadingRates,
    ratesFromCache,
    forceRefreshLiveRates,
    refreshIfStale,
  } = useLiveRates(isHydrated, setState);
  refreshIfStaleRef.current = refreshIfStale;

  // Warm lazy tab chunks during idle time so tab switches stay instant.
  useEffect(() => {
    if (!isHydrated || !state.onboardingComplete) return;
    const warmChunks = () => {
      void loadSummaryView();
      void loadSalaryView();
      void loadGuideView();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(warmChunks, { timeout: 2500 });
      return () => win.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(warmChunks, 1500);
    return () => window.clearTimeout(timer);
  }, [isHydrated, state.onboardingComplete]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const handleSelectView = useCallback((nextView: AppView) => {
    if (nextView === prevViewRef.current) return;
    const prevIdx = VIEW_ORDER[prevViewRef.current];
    const nextIdx = VIEW_ORDER[nextView];
    prevViewRef.current = nextView;
    setNavDirection(nextIdx >= prevIdx ? 1 : -1);
    setActiveView(nextView);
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

  const currentMonthKey = useMemo(
    () => getMonthKeyFromDate(todayDate),
    [todayDate]
  );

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

  const dataIndex = useMemo(
    () => buildBudgetDataIndex(state.expenses, state.incomeEntries),
    [state.expenses, state.incomeEntries]
  );

  const features = useMemo(
    () => resolveFeatures(state),
    [state.features, state.recurringExpenses, state.savingsGoalAmount, state.debts]
  );

  const isTourOpen =
    state.onboardingComplete &&
    !isReconfiguring &&
    !needsMonthRollover &&
    (!state.tourCompleted || replayTourOpen);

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

      return {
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
    });
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    prevViewRef.current = 'inicio';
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
        if (rolled.totalMoney <= 0) return rolled;
        const entry: IncomeEntry = {
          id: `inc-${Date.now()}-month`,
          date: todayDate,
          time: `${hh}:${mm}`,
          description: 'Ingreso del mes',
          amount: rolled.totalMoney,
          savedAmount: rolled.savingsTarget > 0 ? rolled.savingsTarget : undefined,
        };
        return {
          ...rolled,
          incomeEntries: [...(rolled.incomeEntries || []), entry],
        };
      });
      prevViewRef.current = 'inicio';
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
      return {
        ...demo,
        darkMode: prev.darkMode,
        exchangeRate:
          liveRates?.bcv ?? (prev.exchangeRate > 0 ? prev.exchangeRate : demo.exchangeRate),
        exchangeRateSource: 'bcv',
        rateDisabledByUser: false,
      };
    });
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    prevViewRef.current = 'inicio';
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
    prevViewRef.current = 'inicio';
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
    const toRestore = deletedExpenseRef.current;
    if (!toRestore) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setDeletedExpense(null);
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
    refreshIfStale(60_000);
  }, [refreshIfStale]);

  const handleCloseRateModal = useCallback(() => {
    setRateModalOpen(false);
  }, []);

  const openExtraIncome = useCallback(() => {
    setMoneyActionMode('income');
  }, []);

  const openWithdrawSavings = useCallback(() => {
    setMoneyActionMode('withdraw');
  }, []);

  const closeMoneyAction = useCallback(() => {
    setMoneyActionMode(null);
  }, []);

  const openReplayTour = useCallback(() => {
    setReplayTourOpen(true);
  }, []);

  const openReconfigure = useCallback(() => {
    setIsReconfiguring(true);
  }, []);

  const closeReconfigure = useCallback(() => {
    setIsReconfiguring(false);
  }, []);

  const handleUpdateUserName = useCallback((userName: string) => {
    setState((prev) => ({ ...prev, userName }));
  }, []);

  const handleUpdatePreviousSavings = useCallback((previousSavings: number) => {
    setState((prev) => ({ ...prev, previousSavings }));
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
                  onCancelReconfigure={closeReconfigure}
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
                  <AppOverlays
                    state={state}
                    overview={overview}
                    todayDate={todayDate}
                    p2pEnabled={features.p2pTracker}
                    sheetOpen={sheetOpen}
                    editingExpense={editingExpense}
                    moneyActionMode={moneyActionMode}
                    rateModalOpen={rateModalOpen}
                    liveRates={liveRates}
                    loadingRates={loadingRates}
                    ratesFromCache={ratesFromCache}
                    needsMonthRollover={needsMonthRollover}
                    rolloverSummary={rolloverSummary}
                    isTourOpen={isTourOpen}
                    mockDateParam={mockDateParam}
                    deletedExpense={deletedExpense}
                    onOpenRateModal={handleOpenRateModal}
                    onCloseExpenseSheet={handleCloseExpenseSheet}
                    onAddExpense={handleAddExpense}
                    onUpdateExpense={handleUpdateExpense}
                    onAddExtraIncome={handleAddExtraIncome}
                    onWithdrawFromSavings={handleWithdrawFromSavings}
                    onCloseMoneyAction={closeMoneyAction}
                    onForceRefreshRates={forceRefreshLiveRates}
                    onSelectExchangeRate={handleSelectExchangeRate}
                    onClearExchangeRate={handleClearExchangeRate}
                    onCloseRateModal={handleCloseRateModal}
                    onConfirmMonthRollover={handleConfirmMonthRollover}
                    onSelectView={handleSelectView}
                    onFinishTour={handleFinishTour}
                    onUndoDelete={handleUndoDelete}
                  />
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
                        dataIndex={dataIndex}
                        onOpenAddExpense={openAddExpense}
                        onEditExpense={handleOpenEditExpense}
                        onDeleteExpense={handleDeleteExpense}
                        onToggleZeroSpendToday={handleToggleZeroSpendToday}
                        onOpenRateModal={handleOpenRateModal}
                        onChangeDisplayCurrency={handleChangeDisplayCurrency}
                        onUpdatePreviousSavings={handleUpdatePreviousSavings}
                        onOpenExtraIncome={openExtraIncome}
                        onOpenWithdrawSavings={openWithdrawSavings}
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
                          dataIndex={dataIndex}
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
                          onStartGuidedTour={openReplayTour}
                          onRestartTutorial={openReconfigure}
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
