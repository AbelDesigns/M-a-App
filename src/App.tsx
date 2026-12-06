import { useEffect, useMemo, useState } from 'react';
import { AddExpenseSheet } from './components/AddExpenseSheet';
import { AppShell } from './components/AppShell';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import { GuideView } from './components/GuideView';
import { OnboardingWizard } from './components/OnboardingWizard';
import { SalaryView } from './components/SalaryView';
import { SummaryView } from './components/SummaryView';
import { TodayView } from './components/TodayView';
import { AppView, BudgetState, Expense } from './types/budget';
import { computeBudgetOverview, toLocalDateKey } from './utils/budget';
import {
  createDemoState,
  createEmptyOnboardingState,
  loadBudgetState,
  saveBudgetState,
} from './utils/storage';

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
  const [activeView, setActiveView] = useState<AppView>('inicio');
  const [isReconfiguring, setIsReconfiguring] = useState(false);
  const [replayTourOpen, setReplayTourOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  useEffect(() => {
    saveBudgetState(state);
  }, [state]);

  const overview = useMemo(
    () => computeBudgetOverview(state, todayDate),
    [state, todayDate]
  );

  const isTourOpen =
    state.onboardingComplete &&
    !isReconfiguring &&
    (!state.tourCompleted || replayTourOpen);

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

  if (!state.onboardingComplete || isReconfiguring) {
    return (
      <OnboardingWizard
        initialState={state}
        onComplete={handleCompleteOnboarding}
        onLoadDemo={handleLoadDemo}
        onToggleDarkMode={handleToggleDarkMode}
        isReconfiguring={isReconfiguring}
        onCancelReconfigure={() => setIsReconfiguring(false)}
      />
    );
  }

  return (
    <AppShell
      activeView={activeView}
      onSelectView={setActiveView}
      onOpenAddExpense={() => openAddExpense()}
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
            onSelectView={setActiveView}
            onFinish={handleFinishTour}
          />
        </>
      }
    >
      {activeView === 'inicio' && (
        <TodayView
          state={state}
          overview={overview}
          onOpenAddExpense={openAddExpense}
          onDeleteExpense={handleDeleteExpense}
          onToggleZeroSpendToday={handleToggleZeroSpendToday}
          onGoToAllocate={() => setActiveView('dinero')}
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
    </AppShell>
  );
}
