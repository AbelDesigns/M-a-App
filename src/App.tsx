import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, MotionConfig, motion, type Variants } from 'motion/react';
import { AddExpenseSheet } from './components/AddExpenseSheet';
import { AppShell } from './components/AppShell';
import { ExchangeRateModal } from './components/ExchangeRateModal';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import { GuideView } from './components/GuideView';
import { OnboardingWizard } from './components/OnboardingWizard';
import { SalaryView } from './components/SalaryView';
import { SummaryView } from './components/SummaryView';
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
import { EASE_FLUID, SPRING_SNAPPY, TAP_SCALE } from './components/MotionPrimitives';
import {
  createDemoState,
  createEmptyOnboardingState,
  loadBudgetState,
  loadBudgetStateNative,
  saveBudgetStateNative,
} from './utils/storage';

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

  const refreshLiveRates = () => {
    setLoadingRates(true);
    void fetchLiveVenezuelaRates()
      .then(({ rates, fromCache }) => {
        if (rates) {
          setLiveRates(rates);
          setRatesFromCache(fromCache);
          void notifyNativeWidgets();
          // If the user currently tracks an automatic source (BCV / Euro / Binance), keep it fresh!
          setState((prev) => {
            if (!fromCache && prev.exchangeRate > 0) {
              if (prev.exchangeRateSource === 'bcv' && rates.bcv) {
                return { ...prev, exchangeRate: rates.bcv };
              }
              if (prev.exchangeRateSource === 'bcv_euro' && rates.bcvEuro) {
                return { ...prev, exchangeRate: rates.bcvEuro };
              }
              if (prev.exchangeRateSource === 'binance' && rates.binance) {
                return { ...prev, exchangeRate: rates.binance };
              }
            }
            return prev;
          });
        }
      })
      .finally(() => {
        setLoadingRates(false);
      });
  };

  useEffect(() => {
    refreshLiveRates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh todayDate AND re-hydrate from native storage if user added an expense from a home-screen widget
  useEffect(() => {
    return registerAppResumeHandler(() => {
      const latest = toLocalDateKey(new Date());
      setTodayDate((prev) => (prev === latest ? prev : latest));
      if (Capacitor.isNativePlatform()) {
        void loadBudgetStateNative().then((nativeSaved) => {
          if (nativeSaved) {
            setState(nativeSaved);
          }
        });
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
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

  const handleSelectView = (nextView: AppView) => {
    if (nextView === activeView) return;
    const prevIdx = VIEW_ORDER[prevViewRef.current];
    const nextIdx = VIEW_ORDER[nextView];
    setNavDirection(nextIdx >= prevIdx ? 1 : -1);
    prevViewRef.current = nextView;
    setActiveView(nextView);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    void syncNativeStatusBar(state.darkMode);
  }, [state.darkMode]);

  useEffect(() => {
    if (!isHydrated) return;
    void saveBudgetStateNative(state).then(() => notifyNativeWidgets());
  }, [state, isHydrated]);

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
  ]);

  const handleToggleDarkMode = () => {
    setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  };

  const handleCompleteOnboarding = (nextState: BudgetState) => {
    setState({ ...nextState, onboardingComplete: true });
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    setActiveView('inicio');
  };

  const handleFinishTour = () => {
    setState((prev) => ({ ...prev, tourCompleted: true }));
    setReplayTourOpen(false);
  };

  const handleLoadDemo = () => {
    setState((prev) => ({
      ...createDemoState(todayDate),
      darkMode: prev.darkMode,
    }));
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    setActiveView('inicio');
  };

  const handleResetAll = () => {
    setState((prev) => ({
      ...createEmptyOnboardingState(),
      darkMode: prev.darkMode,
    }));
    setIsReconfiguring(false);
    setReplayTourOpen(false);
    setActiveView('inicio');
  };

  const openAddExpense = () => {
    setSheetOpen(true);
  };

  const handleAddExpense = (expenseData: Omit<Expense, 'id'>) => {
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
  };

  const handleDeleteExpense = (expenseId: string) => {
    const target = state.expenses.find((exp) => exp.id === expenseId) || null;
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
  };

  const handleUndoDelete = () => {
    if (!deletedExpense) return;
    const toRestore = deletedExpense;
    setDeletedExpense(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setState((prev) => {
      if (prev.expenses.some((exp) => exp.id === toRestore.id)) return prev;
      return {
        ...prev,
        expenses: [...prev.expenses, toRestore],
        zeroSpendDates: prev.zeroSpendDates.filter((d) => d !== toRestore.date),
      };
    });
  };

  const handleToggleZeroSpendToday = () => {
    setState((prev) => {
      const exists = prev.zeroSpendDates.includes(todayDate);
      return {
        ...prev,
        zeroSpendDates: exists
          ? prev.zeroSpendDates.filter((d) => d !== todayDate)
          : [...prev.zeroSpendDates, todayDate],
      };
    });
  };

  const handleUpdateMoneyConfig = (updates: {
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
      displayCurrency:
        updates.exchangeRate <= 0 ? 'usd' : prev.displayCurrency || 'usd',
    }));
  };

  const handleSelectExchangeRate = (
    exchangeRate: number,
    exchangeRateSource: ExchangeRateSource
  ) => {
    setState((prev) => ({
      ...prev,
      exchangeRate,
      exchangeRateSource,
    }));
  };

  const handleClearExchangeRate = () => {
    setState((prev) => ({
      ...prev,
      exchangeRate: 0,
      exchangeRateSource: 'custom',
      displayCurrency: 'usd',
    }));
  };

  const handleChangeDisplayCurrency = (displayCurrency: DisplayCurrency) => {
    setState((prev) => ({
      ...prev,
      displayCurrency,
    }));
  };

  const handleOpenRateModal = () => {
    setRateModalOpen(true);
    if (!liveRates && !loadingRates) {
      refreshLiveRates();
    }
  };

  const handleUpdateUserName = (userName: string) => {
    setState((prev) => ({
      ...prev,
      userName,
    }));
  };

  const handleUpdatePreviousSavings = (previousSavings: number) => {
    setState((prev) => ({
      ...prev,
      previousSavings,
    }));
  };

  const handleImportState = (imported: BudgetState) => {
    setState((prev) => ({
      ...imported,
      onboardingComplete: true,
      tourCompleted: true,
      darkMode: prev.darkMode,
    }));
  };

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
            <OnboardingWizard
              initialState={state}
              onComplete={handleCompleteOnboarding}
              onLoadDemo={handleLoadDemo}
              onToggleDarkMode={handleToggleDarkMode}
              isReconfiguring={isReconfiguring}
              onCancelReconfigure={() => setIsReconfiguring(false)}
            />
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
              onOpenAddExpense={() => openAddExpense()}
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
                  <GuidedTourOverlay
                    open={isTourOpen}
                    userName={state.userName}
                    freeRemaining={overview.freeRemaining}
                    onSelectView={handleSelectView}
                    onFinish={handleFinishTour}
                  />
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
                      onGoToAllocate={() => handleSelectView('dinero')}
                      onOpenRateModal={handleOpenRateModal}
                      onChangeDisplayCurrency={handleChangeDisplayCurrency}
                      onUpdatePreviousSavings={handleUpdatePreviousSavings}
                    />
                  )}

                  {activeView === 'dinero' && (
                    <SalaryView
                      state={state}
                      onUpdateMoneyConfig={handleUpdateMoneyConfig}
                    />
                  )}

                  {activeView === 'resumen' && (
                    <SummaryView
                      state={state}
                      overview={overview}
                      onDeleteExpense={handleDeleteExpense}
                      onUpdatePreviousSavings={handleUpdatePreviousSavings}
                      onImportState={handleImportState}
                    />
                  )}

                  {activeView === 'guia' && (
                    <GuideView
                      userName={state.userName}
                      onUpdateUserName={handleUpdateUserName}
                      onStartGuidedTour={() => setReplayTourOpen(true)}
                      onRestartTutorial={() => setIsReconfiguring(true)}
                      onLoadDemo={handleLoadDemo}
                      onResetAll={handleResetAll}
                    />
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
