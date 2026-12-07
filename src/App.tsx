import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, MotionConfig, motion, type Variants } from 'motion/react';
import { AddExpenseSheet } from './components/AddExpenseSheet';
import { AppShell } from './components/AppShell';
import { EASE_FLUID, SPRING_SNAPPY, TAP_SCALE } from './components/MotionPrimitives';
import { TodayView } from './components/TodayView';
import {
  AppView,
  BudgetState,
  DisplayCurrency,
  ExchangeRateSource,
  Expense,
  LiveRatesSnapshot,
} from './types/budget';
import { computeBudgetOverview, toLocalDateKey } from './utils/budget';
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

function getInitialState(): BudgetState {
  const today = toLocalDateKey(new Date());
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';

  const saved = loadBudgetState();
  if (saved) {
    if (autostart && !saved.onboardingComplete) {
      return { ...saved, onboardingComplete: true, tourCompleted: true };
    }
    return saved;
  }

  if (autostart) {
    return createDemoState(today);
  }

  return createEmptyOnboardingState();
}

export default function App() {
  const [todayDate, setTodayDate] = useState<string>(() =>
    toLocalDateKey(new Date())
  );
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
  const [rateModalOpen, setRateModalOpen] = useState(false);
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
      const latest = toLocalDateKey(new Date());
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

  const overview = useMemo(
    () => computeBudgetOverview(state, todayDate),
    [state, todayDate]
  );

  const isTourOpen =
    state.onboardingComplete &&
    !isReconfiguring &&
    (!state.tourCompleted || replayTourOpen);

  // Handle Android hardware / gesture back button naturally
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (rateModalOpen) {
        setRateModalOpen(false);
        return true;
      }
      if (sheetOpen) {
        setSheetOpen(false);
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

  const handleCompleteOnboarding = useCallback((nextState: BudgetState) => {
    setState((prev) => {
      const completed: BudgetState = {
        ...nextState,
        onboardingComplete: true,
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
  }, []);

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
    setSheetOpen(true);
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
    }) => {
      setState((prev) => ({
        ...prev,
        ...updates,
        exchangeRateSource:
          updates.exchangeRate !== prev.exchangeRate
            ? 'custom'
            : prev.exchangeRateSource,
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

  const handleImportState = useCallback((imported: BudgetState) => {
    setState((prev) => ({
      ...imported,
      onboardingComplete: true,
      tourCompleted: true,
      darkMode: prev.darkMode,
    }));
  }, []);

  const handleGoToAllocate = useCallback(() => {
    handleSelectView('dinero');
  }, [handleSelectView]);

  const showOnboarding = !state.onboardingComplete || isReconfiguring;

  return (
    <MotionConfig reducedMotion="user">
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
              overlay={
                <>
                  <AddExpenseSheet
                    open={sheetOpen}
                    todayDate={todayDate}
                    exchangeRate={state.exchangeRate}
                    exchangeRateSource={state.exchangeRateSource || 'custom'}
                    liveRates={liveRates}
                    defaultCurrency={state.displayCurrency || 'usd'}
                    onSelectRate={handleSelectExchangeRate}
                    onOpenRateModal={handleOpenRateModal}
                    onClose={() => setSheetOpen(false)}
                    onAddExpense={handleAddExpense}
                  />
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
                    <GuidedTourOverlay
                      open={isTourOpen}
                      userName={state.userName}
                      freeRemaining={overview.freeRemaining}
                      onSelectView={handleSelectView}
                      onFinish={handleFinishTour}
                    />
                  </Suspense>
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
                      onDeleteExpense={handleDeleteExpense}
                      onToggleZeroSpendToday={handleToggleZeroSpendToday}
                      onGoToAllocate={handleGoToAllocate}
                      onOpenRateModal={handleOpenRateModal}
                      onChangeDisplayCurrency={handleChangeDisplayCurrency}
                      onUpdatePreviousSavings={handleUpdatePreviousSavings}
                    />
                  )}

                  {activeView === 'dinero' && (
                    <Suspense fallback={null}>
                      <SalaryView
                        state={state}
                        onUpdateMoneyConfig={handleUpdateMoneyConfig}
                      />
                    </Suspense>
                  )}

                  {activeView === 'resumen' && (
                    <Suspense fallback={null}>
                      <SummaryView
                        state={state}
                        overview={overview}
                        onDeleteExpense={handleDeleteExpense}
                        onUpdatePreviousSavings={handleUpdatePreviousSavings}
                        onImportState={handleImportState}
                      />
                    </Suspense>
                  )}

                  {activeView === 'guia' && (
                    <Suspense fallback={null}>
                      <GuideView
                        userName={state.userName}
                        onUpdateUserName={handleUpdateUserName}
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
    </MotionConfig>
  );
}
