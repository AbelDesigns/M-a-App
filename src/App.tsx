import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, MotionConfig, motion, type Variants } from 'motion/react';
import { AddExpenseSheet } from './components/AddExpenseSheet';
import { AppShell } from './components/AppShell';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import { GuideView } from './components/GuideView';
import { EASE_FLUID } from './components/MotionPrimitives';
import { OnboardingWizard } from './components/OnboardingWizard';
import { SalaryView } from './components/SalaryView';
import { SummaryView } from './components/SummaryView';
import { TodayView } from './components/TodayView';
import { AppView, BudgetState, Expense } from './types/budget';
import { computeBudgetOverview, toLocalDateKey } from './utils/budget';
import {
  hideNativeSplash,
  registerAndroidBackHandler,
  syncNativeStatusBar,
} from './utils/nativeAndroid';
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
  const todayDate = useMemo(() => toLocalDateKey(new Date()), []);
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
    void saveBudgetStateNative(state);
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
  }, [sheetOpen, isTourOpen, isReconfiguring, state.onboardingComplete, activeView]);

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
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((exp) => exp.id !== expenseId),
    }));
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
    }));
  };

  const handleUpdateExchangeRate = (exchangeRate: number) => {
    setState((prev) => ({
      ...prev,
      exchangeRate,
    }));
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
                    onClose={() => setSheetOpen(false)}
                    onAddExpense={handleAddExpense}
                  />
                  <GuidedTourOverlay
                    open={isTourOpen}
                    userName={state.userName}
                    freeRemaining={overview.freeRemaining}
                    onSelectView={handleSelectView}
                    onFinish={handleFinishTour}
                  />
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
                      onUpdateExchangeRate={handleUpdateExchangeRate}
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
