import React, { useMemo, useState } from 'react';
import { ChevronDown, Sparkles, Target, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import { BudgetOverview } from '../types/budget';
import {
  computeSavingsGoalMetrics,
  computeSavingsProjection,
  convertUsdToBs,
  formatBs,
  formatBsRaw,
  formatMoney,
  roundMoney,
} from '../utils/budget';
import {
  AnimatedMoney,
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_SCALE,
  maskAmountText,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';

const GOAL_PRESETS = [
  { label: 'Comprar un iPhone', amount: '500' },
  { label: 'Fondo de emergencia', amount: '400' },
  { label: 'Viaje', amount: '300' },
] as const;

interface SavingsGoalCardProps {
  overview: BudgetOverview;
  savingsGoalName: string;
  savingsGoalAmount: number;
  showGoalFeature: boolean;
  recurringEnabled: boolean;
  exchangeRate: number;
  showInBs: boolean;
  onUpdatePreviousSavings: (amount: number) => void;
  onOpenWithdrawSavings: () => void;
  onUpdateSavingsGoal: (name: string, amount: number) => void;
}

export const SavingsGoalCard: React.FC<SavingsGoalCardProps> = React.memo(({
  overview,
  savingsGoalName,
  savingsGoalAmount,
  showGoalFeature,
  recurringEnabled,
  exchangeRate,
  showInBs,
  onUpdatePreviousSavings,
  onOpenWithdrawSavings,
  onUpdateSavingsGoal,
}) => {
  const isPrivate = usePrivacyMode();
  const [savingsMenuOpen, setSavingsMenuOpen] = useState(false);
  const [prevEditorOpen, setPrevEditorOpen] = useState(false);
  const [prevDraft, setPrevDraft] = useState(
    overview.previousSavings > 0 ? String(overview.previousSavings) : ''
  );
  const [prevError, setPrevError] = useState<string | null>(null);

  const [goalEditorOpen, setGoalEditorOpen] = useState(false);
  const [goalNameDraft, setGoalNameDraft] = useState(savingsGoalName);
  const [goalAmountDraft, setGoalAmountDraft] = useState(
    savingsGoalAmount > 0 ? String(savingsGoalAmount) : ''
  );
  const [goalError, setGoalError] = useState<string | null>(null);

  const hasGoal = showGoalFeature && savingsGoalAmount > 0;
  const goalAmount = hasGoal ? savingsGoalAmount : 0;
  const goalName = savingsGoalName.trim();

  const savingsBase =
    recurringEnabled && overview.recurringTotal > 0
      ? overview.afterRecurringTotal
      : overview.totalMoney;
  const savingsPercent =
    savingsBase > 0
      ? Math.min(100, Math.round((overview.savingsTarget / savingsBase) * 100))
      : 0;

  const goalMetrics = useMemo(
    () => computeSavingsGoalMetrics(overview.totalSaved, goalAmount),
    [overview.totalSaved, goalAmount]
  );

  const savingsProjection = useMemo(
    () =>
      computeSavingsProjection(
        overview.totalSaved,
        overview.savingsTarget,
        goalAmount,
        overview.todayDate
      ),
    [overview.totalSaved, overview.savingsTarget, goalAmount, overview.todayDate]
  );

  const totalSavingsPool = overview.previousSavings + overview.totalMoney;
  const progressWidthPct = hasGoal
    ? goalMetrics.barPercent
    : overview.previousSavings > 0
      ? totalSavingsPool > 0
        ? Math.min(
            100,
            Math.max(15, Math.round((overview.totalSaved / totalSavingsPool) * 100))
          )
        : 0
      : savingsPercent;

  const savedBsAmount = convertUsdToBs(overview.totalSaved, exchangeRate);
  const savedBsText = formatBs(overview.totalSaved, exchangeRate);

  const handleOpenPrevEditor = () => {
    setPrevDraft(overview.previousSavings > 0 ? String(overview.previousSavings) : '');
    setPrevError(null);
    setGoalEditorOpen(false);
    setPrevEditorOpen((prev) => !prev);
  };

  const handleOpenGoalEditor = () => {
    setGoalNameDraft(savingsGoalName);
    setGoalAmountDraft(savingsGoalAmount > 0 ? String(savingsGoalAmount) : '');
    setGoalError(null);
    setPrevEditorOpen(false);
    setGoalEditorOpen((prev) => !prev);
  };

  const handleToggleSavingsMenu = () => {
    setSavingsMenuOpen((open) => {
      if (open) {
        setGoalEditorOpen(false);
        setPrevEditorOpen(false);
      }
      return !open;
    });
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = goalNameDraft.trim().slice(0, 48);
    const cleaned = goalAmountDraft.trim().replace(',', '.');
    if (cleaned === '' || cleaned === '0') {
      onUpdateSavingsGoal('', 0);
      setGoalEditorOpen(false);
      setGoalError(null);
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || roundMoney(parsed) < 0.01) {
      setGoalError('Escribe un monto objetivo mayor a $0 (ej: 500).');
      return;
    }
    onUpdateSavingsGoal(trimmedName || 'Mi meta de ahorro', roundMoney(parsed));
    setGoalEditorOpen(false);
    setGoalError(null);
  };

  const handleSavePrevSavings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prevDraft.trim().replace(',', '.');
    if (cleaned === '' || cleaned === '0') {
      onUpdatePreviousSavings(0);
      setPrevEditorOpen(false);
      setPrevError(null);
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setPrevError('Escribe un monto de $0 o mayor (ej: 300).');
      return;
    }
    onUpdatePreviousSavings(roundMoney(parsed));
    setPrevEditorOpen(false);
    setPrevError(null);
  };

  return (
    <motion.section
      variants={staggerItemVariants}
      aria-label="Tu ahorro"
      className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[26px] p-5 space-y-3 transition-colors duration-300"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h2 className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6] leading-snug break-words">
              {hasGoal
                ? goalName || 'Mi meta de ahorro'
                : overview.previousSavings > 0
                  ? 'Total guardado en ahorro'
                  : 'Ahorro apartado'}
            </h2>
            {hasGoal && goalMetrics.isReached && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FCE6FA] dark:bg-[#3A2240] text-[10px] font-bold text-[#8E388B] dark:text-[#F5A8F1] whitespace-nowrap">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                {goalMetrics.surplusPercent > 0
                  ? `¡Meta superada (+${goalMetrics.surplusPercent}%)!`
                  : '¡Meta lograda!'}
              </span>
            )}
          </div>
          {hasGoal && (
            <p className="text-xs font-medium tabular-nums text-[#755B76] dark:text-[#BBA7BC] leading-snug">
              Meta: {maskAmountText(formatMoney(goalAmount), isPrivate)} ·{' '}
              <strong className="text-[#8E388B] dark:text-[#F5A8F1]">
                {goalMetrics.rawPercent}%
              </strong>
              {goalMetrics.surplusAmount > 0.005
                ? ` (+${maskAmountText(formatMoney(goalMetrics.surplusAmount), isPrivate)} extra)`
                : goalMetrics.isReached
                  ? ' · ¡Lo lograste!'
                  : ` · Faltan ${maskAmountText(formatMoney(goalMetrics.remainingAmount), isPrivate)}`}
            </p>
          )}
        </div>

        <div className="text-right shrink-0">
          <span
            data-testid="home-total-saved"
            className="text-base font-display font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]"
          >
            {showInBs ? (
              <AnimatedMoney value={savedBsAmount} formatter={formatBsRaw} />
            ) : (
              <AnimatedMoney value={overview.totalSaved} />
            )}
          </span>
          {savedBsText && (
            <p
              data-testid="home-total-saved-bs"
              className="text-[11px] font-semibold tabular-nums text-[#836A84] dark:text-[#C5B4C6]"
            >
              {showInBs
                ? `≈ ${maskAmountText(formatMoney(overview.totalSaved), isPrivate)}`
                : `≈ ${maskAmountText(savedBsText, isPrivate)}`}
            </p>
          )}
        </div>
      </div>

      <div className="h-3 w-full rounded-full bg-[#F3ECF3] dark:bg-[#2F2434] overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${
            hasGoal && goalMetrics.isReached
              ? 'bg-gradient-to-r from-[#D96FD6] via-[#F0A4EE] to-[#E688E3]'
              : 'bg-gradient-to-r from-[#F0A4EE] to-[#E688E3]'
          }`}
          initial={{ width: 0 }}
          animate={{ width: `${progressWidthPct}%` }}
          transition={{ duration: 0.55, ease: EASE_FLUID }}
        />
      </div>

      {hasGoal &&
        !goalMetrics.isReached &&
        savingsProjection.monthsToGoal !== null &&
        savingsProjection.monthsToGoal > 0 && (
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#8E388B] dark:text-[#F5A8F1] tabular-nums">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              A este ritmo ({maskAmountText(formatMoney(overview.savingsTarget), isPrivate)}/mes), llegas en{' '}
              {savingsProjection.monthsToGoal}{' '}
              {savingsProjection.monthsToGoal === 1 ? 'mes' : 'meses'}
              {savingsProjection.estimatedMonthLabel
                ? ` · ${savingsProjection.estimatedMonthLabel}`
                : ''}
            </span>
          </p>
        )}

      <div className="text-xs text-[#755B76] dark:text-[#BBA7BC] flex items-center justify-between gap-2 tabular-nums">
        <span className="truncate">
          {overview.previousSavings > 0
            ? `${maskAmountText(formatMoney(overview.previousSavings), isPrivate)} previo + ${maskAmountText(formatMoney(overview.savingsTarget), isPrivate)} este mes`
            : `Protegido (${savingsPercent}% de este mes)`}
        </span>
        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={handleToggleSavingsMenu}
          aria-expanded={savingsMenuOpen}
          className="inline-flex items-center gap-1 font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline whitespace-nowrap cursor-pointer shrink-0"
        >
          <span>{showGoalFeature && !hasGoal ? 'Meta y ahorro' : 'Opciones'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              savingsMenuOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </motion.button>
      </div>

      <CollapsiblePanel open={savingsMenuOpen}>
        <div className="pt-2 border-t border-[#F3EAF2] dark:border-[#2E2434] flex flex-wrap items-center gap-2">
          {showGoalFeature && (
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={handleOpenGoalEditor}
              aria-expanded={goalEditorOpen}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                goalEditorOpen
                  ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                  : 'bg-[#FAF0FA] hover:bg-[#F4DFF4] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-[#59345A] dark:text-[#DFCAE0]'
              }`}
            >
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{hasGoal ? 'Editar meta' : 'Fijar meta'}</span>
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            onClick={handleOpenPrevEditor}
            aria-expanded={prevEditorOpen}
            className={`min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              prevEditorOpen
                ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                : 'bg-[#FAF0FA] hover:bg-[#F4DFF4] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-[#59345A] dark:text-[#DFCAE0]'
            }`}
          >
            {overview.previousSavings > 0 ? 'Editar previo' : '+ Ahorro previo'}
          </motion.button>
          {overview.totalSaved > 0 && (
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => {
                setSavingsMenuOpen(false);
                setGoalEditorOpen(false);
                setPrevEditorOpen(false);
                onOpenWithdrawSavings();
              }}
              className="min-h-[34px] px-3 rounded-full bg-[#FCF4EA] hover:bg-[#F7E6D2] dark:bg-[#2F2316] dark:hover:bg-[#3C2D1C] text-xs font-semibold text-[#8C4D16] dark:text-[#F0C086] cursor-pointer transition-colors"
            >
              Usar ahorro
            </motion.button>
          )}
        </div>
      </CollapsiblePanel>

      <CollapsiblePanel open={goalEditorOpen}>
        <form
          onSubmit={handleSaveGoal}
          className="pt-2.5 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2.5"
          noValidate
        >
          <p className="text-xs font-semibold text-[#59345A] dark:text-[#DECADE]">
            Personaliza tu meta (nombre y monto objetivo)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {GOAL_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setGoalNameDraft(preset.label);
                  if (!goalAmountDraft.trim()) {
                    setGoalAmountDraft(preset.amount);
                  }
                  setGoalError(null);
                }}
                className="px-2.5 py-1 rounded-full bg-[#FAF0FA] hover:bg-[#F4DFF4] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-[11px] font-semibold text-[#6B336A] dark:text-[#DFCAE0] cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              id="home-goal-name-input"
              type="text"
              maxLength={48}
              value={goalNameDraft}
              onChange={(e) => {
                setGoalNameDraft(e.target.value);
                setGoalError(null);
              }}
              placeholder="Ej: Comprar un iPhone"
              aria-label="Nombre de la meta"
              className="w-full px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus:border-[#E79CE4] dark:focus:border-[#B66AB4] text-sm font-medium text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#A491A5] focus:outline-none transition-colors"
            />
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#E79CE4] dark:focus-within:border-[#B66AB4] transition-colors">
                <span className="text-sm font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                  $
                </span>
                <input
                  id="home-goal-amount-input"
                  type="text"
                  inputMode="decimal"
                  value={goalAmountDraft}
                  onChange={(e) => {
                    setGoalAmountDraft(e.target.value);
                    setGoalError(null);
                  }}
                  placeholder="Ej: 500"
                  aria-label="Monto objetivo en dólares"
                  className="w-full bg-transparent text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] focus:outline-none"
                />
              </div>
              <motion.button
                type="submit"
                whileTap={TAP_SCALE}
                transition={SPRING_SNAPPY}
                className="min-h-[40px] px-3.5 rounded-full bg-[#350D36] hover:bg-[#49144A] text-white dark:bg-[#F5A8F1] dark:hover:bg-[#EE94EA] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
              >
                Guardar
              </motion.button>
              {hasGoal && (
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => {
                    onUpdateSavingsGoal('', 0);
                    setGoalNameDraft('');
                    setGoalAmountDraft('');
                    setGoalEditorOpen(false);
                  }}
                  className="min-h-[40px] px-2 text-xs font-semibold text-[#7A617B] dark:text-[#C5B4C6] cursor-pointer"
                >
                  Quitar
                </motion.button>
              )}
            </div>
          </div>
          <FeedbackBanner
            message={goalError}
            role="alert"
            className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
          />
        </form>
      </CollapsiblePanel>

      <CollapsiblePanel open={prevEditorOpen}>
        <form
          onSubmit={handleSavePrevSavings}
          className="pt-2 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2"
          noValidate
        >
          <label
            htmlFor="home-prev-savings-input"
            className="block text-xs font-semibold text-[#59345A] dark:text-[#DECADE]"
          >
            Ahorro previo (antes de los ingresos de este mes)
          </label>
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#E79CE4] dark:focus-within:border-[#B66AB4] transition-colors">
              <span className="text-sm font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                $
              </span>
              <input
                id="home-prev-savings-input"
                type="text"
                inputMode="decimal"
                value={prevDraft}
                onChange={(e) => {
                  setPrevDraft(e.target.value);
                  setPrevError(null);
                }}
                placeholder="Ej: 300"
                className="w-full bg-transparent text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] focus:outline-none"
              />
            </div>
            <motion.button
              type="submit"
              whileTap={TAP_SCALE}
              transition={SPRING_SNAPPY}
              className="min-h-[40px] px-3.5 rounded-full bg-[#350D36] hover:bg-[#49144A] text-white dark:bg-[#F5A8F1] dark:hover:bg-[#EE94EA] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
            >
              Guardar
            </motion.button>
            {overview.previousSavings > 0 && (
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={() => {
                  onUpdatePreviousSavings(0);
                  setPrevDraft('');
                  setPrevEditorOpen(false);
                }}
                className="min-h-[40px] px-2.5 text-xs font-semibold text-[#7A617B] dark:text-[#C5B4C6] cursor-pointer"
              >
                Quitar
              </motion.button>
            )}
          </div>
          <FeedbackBanner
            message={prevError}
            role="alert"
            className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
          />
        </form>
      </CollapsiblePanel>
    </motion.section>
  );
});
