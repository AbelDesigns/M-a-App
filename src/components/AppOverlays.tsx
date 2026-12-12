import React, { Suspense, lazy } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AppView,
  BudgetOverview,
  BudgetState,
  ExchangeRateSource,
  Expense,
  LiveRatesSnapshot,
  MonthRolloverSummary,
} from '../types/budget';
import { formatDateShortEs } from '../utils/budget';
import { AddExpenseSheet } from './AddExpenseSheet';
import { SPRING_SNAPPY, TAP_SCALE } from './MotionPrimitives';
import type { QuickMoneyActionMode } from './QuickMoneyActionModal';

const ExchangeRateModal = lazy(() =>
  import('./ExchangeRateModal').then((m) => ({ default: m.ExchangeRateModal }))
);
const GuidedTourOverlay = lazy(() =>
  import('./GuidedTourOverlay').then((m) => ({ default: m.GuidedTourOverlay }))
);
const NewMonthModal = lazy(() =>
  import('./NewMonthModal').then((m) => ({ default: m.NewMonthModal }))
);
const QuickMoneyActionModal = lazy(() =>
  import('./QuickMoneyActionModal').then((m) => ({ default: m.QuickMoneyActionModal }))
);

interface AppOverlaysProps {
  state: BudgetState;
  overview: BudgetOverview;
  todayDate: string;
  p2pEnabled: boolean;
  sheetOpen: boolean;
  editingExpense: Expense | null;
  moneyActionMode: QuickMoneyActionMode | null;
  rateModalOpen: boolean;
  liveRates: LiveRatesSnapshot | null;
  loadingRates: boolean;
  ratesFromCache: boolean;
  needsMonthRollover: boolean;
  rolloverSummary: MonthRolloverSummary | null;
  isTourOpen: boolean;
  mockDateParam: string | null;
  deletedExpense: Expense | null;
  onOpenRateModal: () => void;
  onCloseExpenseSheet: () => void;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
  onUpdateExpense: (expense: Expense) => void;
  onAddExtraIncome: (amountUsd: number, savePercent: number, description?: string) => void;
  onWithdrawFromSavings: (amountUsd: number) => void;
  onCloseMoneyAction: () => void;
  onForceRefreshRates: () => void;
  onSelectExchangeRate: (rate: number, source: ExchangeRateSource) => void;
  onClearExchangeRate: () => void;
  onCloseRateModal: () => void;
  onConfirmMonthRollover: (options: {
    rollLeftoverToSavings: boolean;
    nextTotalMoney: number;
    nextSavingsTarget: number;
  }) => void;
  onSelectView: (view: AppView) => void;
  onFinishTour: () => void;
  onUndoDelete: () => void;
}

export const AppOverlays: React.FC<AppOverlaysProps> = ({
  state,
  overview,
  todayDate,
  p2pEnabled,
  sheetOpen,
  editingExpense,
  moneyActionMode,
  rateModalOpen,
  liveRates,
  loadingRates,
  ratesFromCache,
  needsMonthRollover,
  rolloverSummary,
  isTourOpen,
  mockDateParam,
  deletedExpense,
  onOpenRateModal,
  onCloseExpenseSheet,
  onAddExpense,
  onUpdateExpense,
  onAddExtraIncome,
  onWithdrawFromSavings,
  onCloseMoneyAction,
  onForceRefreshRates,
  onSelectExchangeRate,
  onClearExchangeRate,
  onCloseRateModal,
  onConfirmMonthRollover,
  onSelectView,
  onFinishTour,
  onUndoDelete,
}) => (
  <>
    <AddExpenseSheet
      open={sheetOpen}
      todayDate={todayDate}
      exchangeRate={state.exchangeRate}
      exchangeRateSource={state.exchangeRateSource || 'custom'}
      liveRates={liveRates}
      defaultCurrency={state.displayCurrency || 'usd'}
      p2pEnabled={p2pEnabled}
      editingExpense={editingExpense}
      onOpenRateModal={onOpenRateModal}
      onClose={onCloseExpenseSheet}
      onAddExpense={onAddExpense}
      onUpdateExpense={onUpdateExpense}
    />
    <Suspense fallback={null}>
      <QuickMoneyActionModal
        mode={moneyActionMode}
        totalSaved={overview.totalSaved}
        baseRate={state.exchangeRate}
        baseRateSource={state.exchangeRateSource || 'bcv'}
        liveRates={liveRates}
        onAddIncome={onAddExtraIncome}
        onWithdrawSavings={onWithdrawFromSavings}
        onClose={onCloseMoneyAction}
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
        onRefreshRates={onForceRefreshRates}
        onSelectRate={onSelectExchangeRate}
        onClearRate={onClearExchangeRate}
        onClose={onCloseRateModal}
      />
    </Suspense>
    <Suspense fallback={null}>
      <NewMonthModal
        open={needsMonthRollover}
        userName={state.userName}
        summary={rolloverSummary}
        currentTotalMoney={state.totalMoney}
        currentSavingsTarget={state.savingsTarget}
        onConfirm={onConfirmMonthRollover}
      />
    </Suspense>
    <Suspense fallback={null}>
      <GuidedTourOverlay
        open={isTourOpen}
        userName={state.userName}
        freeRemaining={overview.freeRemaining}
        onSelectView={onSelectView}
        onFinish={onFinishTour}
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
            onClick={onUndoDelete}
            className="text-xs font-bold text-[#F5A8F1] hover:underline whitespace-nowrap cursor-pointer shrink-0 px-1.5 py-0.5"
          >
            Deshacer
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  </>
);
