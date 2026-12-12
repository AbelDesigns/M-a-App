import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  HandCoins,
  Moon,
  Plus,
  Repeat,
  SlidersHorizontal,
  Sun,
  Target,
} from 'lucide-react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import {
  BudgetState,
  ExchangeRateSource,
  LiveRatesSnapshot,
  OptionalFeatures,
} from '../types/budget';
import { formatMoney, formatRateEs, resolveFeatures, roundMoney } from '../utils/budget';
import { getRateForSource } from '../utils/exchangeRates';
import { MiaLogo } from './MiaLogo';
import { MiaMascot } from './MiaMascot';
import {
  AnimatedMoney,
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  TAP_SUBTLE,
} from './MotionPrimitives';

interface OnboardingWizardProps {
  initialState: BudgetState;
  liveRates?: LiveRatesSnapshot | null;
  onComplete: (nextState: BudgetState) => void;
  onLoadDemo: () => void;
  onToggleDarkMode: () => void;
  isReconfiguring?: boolean;
  onCancelReconfigure?: () => void;
}

type WizardStep = 1 | 2 | 3;

const SAVINGS_PRESETS = [10, 15, 20, 25];
const MONEY_PRESETS = [100, 240, 400, 600];

const STEP_LABELS: Record<WizardStep, string> = {
  1: 'Bienvenida',
  2: 'Tu dinero',
  3: 'Tu ahorro',
};

const wizardStepVariants: Variants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir * 22,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.24, ease: EASE_FLUID },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -16,
    transition: { duration: 0.14, ease: EASE_FLUID },
  }),
};

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialState,
  liveRates = null,
  onComplete,
  onLoadDemo,
  onToggleDarkMode,
  isReconfiguring = false,
  onCancelReconfigure,
}) => {
  const [step, setStep] = useState<WizardStep>(1);
  const [direction, setDirection] = useState<number>(1);
  const [nameInput, setNameInput] = useState<string>(initialState.userName || '');
  const [moneyInput, setMoneyInput] = useState<string>(
    initialState.totalMoney > 0 ? String(initialState.totalMoney) : '240'
  );
  const [rateSource, setRateSource] = useState<ExchangeRateSource>(
    initialState.exchangeRateSource || 'bcv'
  );
  const [customRateInput, setCustomRateInput] = useState<string>(
    initialState.exchangeRateSource === 'custom' && initialState.exchangeRate > 0
      ? String(initialState.exchangeRate)
      : ''
  );
  const [savingsTarget, setSavingsTarget] = useState<number>(
    initialState.savingsTarget
  );
  const [savingsInput, setSavingsInput] = useState<string>(
    String(initialState.savingsTarget)
  );
  const [hasPreviousSavings, setHasPreviousSavings] = useState<boolean>(
    initialState.previousSavings > 0
  );
  const [previousSavingsInput, setPreviousSavingsInput] = useState<string>(
    initialState.previousSavings > 0 ? String(initialState.previousSavings) : ''
  );
  const [extrasDrawerOpen, setExtrasDrawerOpen] = useState<boolean>(false);
  const [selectedFeatures, setSelectedFeatures] = useState<OptionalFeatures>(() =>
    resolveFeatures(initialState)
  );
  const [stepError, setStepError] = useState<string | null>(null);

  const enabledExtrasCount =
    Number(selectedFeatures.recurringExpenses) +
    Number(selectedFeatures.savingsGoal) +
    Number(selectedFeatures.p2pTracker) +
    Number(selectedFeatures.debtsTracker);

  const toggleFeature = (key: keyof OptionalFeatures) => {
    setSelectedFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const parsedPrevSavings = (() => {
    if (!hasPreviousSavings) return 0;
    const cleaned = previousSavingsInput.trim().replace(',', '.');
    if (cleaned === '') return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? roundMoney(n) : 0;
  })();

  const parsedTotal = Number(moneyInput.trim().replace(',', '.'));
  const totalMoney =
    Number.isFinite(parsedTotal) && parsedTotal > 0
      ? roundMoney(parsedTotal)
      : 0;
  const spendableMoney = roundMoney(Math.max(0, totalMoney - savingsTarget));
  const cleanName = nameInput.trim();

  const resolvedRate = (() => {
    if (rateSource === 'custom') {
      const cleaned = customRateInput.trim().replace(',', '.');
      if (!cleaned) return 0;
      const n = Number(cleaned);
      return Number.isFinite(n) && n > 0 ? roundMoney(n) : 0;
    }
    return getRateForSource(rateSource, liveRates, initialState.exchangeRate);
  })();

  const goToStep = (next: WizardStep) => {
    setStepError(null);
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    goToStep(2);
  };

  const handleStep2Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalMoney <= 0) {
      setStepError('Escribe un monto mayor a cero para seguir.');
      return;
    }
    if (totalMoney > 1_000_000_000) {
      setStepError('Ese monto parece demasiado alto. Revísalo.');
      return;
    }
    if (rateSource === 'custom' && resolvedRate <= 0) {
      setStepError('Escribe la tasa en bolívares o elige BCV, Euro o Binance.');
      return;
    }
    setStepError(null);
    let nextSavings = savingsTarget;
    if (nextSavings <= 0 || nextSavings >= totalMoney) {
      nextSavings = roundMoney(totalMoney * 0.2);
    }
    setSavingsTarget(nextSavings);
    setSavingsInput(String(nextSavings));
    setDirection(1);
    setStep(3);
  };

  const handlePresetPercent = (pct: number) => {
    const val = roundMoney((totalMoney * pct) / 100);
    setSavingsTarget(val);
    setSavingsInput(String(val));
    setStepError(null);
  };

  const handleStep3Finish = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(savingsInput.trim().replace(',', '.'));
    if (!Number.isFinite(num) || num < 0 || num > totalMoney) {
      setStepError('Tu ahorro debe estar entre $0 y tu dinero del mes.');
      return;
    }
    if (hasPreviousSavings) {
      const prevRaw = previousSavingsInput.trim().replace(',', '.');
      const prevNum = prevRaw === '' ? 0 : Number(prevRaw);
      if (!Number.isFinite(prevNum) || prevNum < 0) {
        setStepError('Tu ahorro previo debe ser $0 o mayor.');
        return;
      }
    }
    setStepError(null);
    onComplete({
      ...initialState,
      onboardingComplete: true,
      tourCompleted: isReconfiguring ? initialState.tourCompleted : false,
      userName: cleanName.slice(0, 60),
      totalMoney,
      savingsTarget: roundMoney(num),
      previousSavings: parsedPrevSavings,
      features: selectedFeatures,
      exchangeRate: resolvedRate > 0 ? resolvedRate : initialState.exchangeRate,
      exchangeRateSource: rateSource,
      rateDisabledByUser: false,
    });
  };

  const activeFormId = `onboarding-step-${step}`;

  return (
    <div className="min-h-screen w-full bg-[#F3ECEF] dark:bg-[#0D0A0F] sm:py-4 sm:px-4 flex items-stretch sm:items-center justify-center transition-colors duration-300">
      <div className="w-full sm:w-[430px] h-[100dvh] sm:h-[min(860px,calc(100vh-32px))] flex flex-col bg-[#FAF7F9] dark:bg-[#161119] text-[#2F1030] dark:text-[#F6EFF6] sm:rounded-[36px] sm:border sm:border-[#E8DCE7] dark:sm:border-[#2E2434] sm:shadow-[0_24px_60px_-24px_rgba(53,13,54,0.16)] overflow-hidden transition-colors duration-300">
        {/* Top bar */}
        <header className="shrink-0 min-h-14 pt-[env(safe-area-inset-top)] px-5 flex items-center justify-between">
          <div className="inline-flex items-center gap-2">
            <MiaLogo className="w-7 h-7 shrink-0" />
            <span className="font-display text-lg font-bold text-[#350D36] dark:text-[#F6EFF6]">
              Mía
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isReconfiguring && onCancelReconfigure && (
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={onCancelReconfigure}
                className="text-xs font-semibold text-[#6B546C] dark:text-[#C5B4C6] px-3 py-2 cursor-pointer"
              >
                Volver
              </motion.button>
            )}
            <motion.button
              type="button"
              onClick={onToggleDarkMode}
              whileHover={{ scale: 1.05 }}
              whileTap={TAP_ICON}
              transition={SPRING_SNAPPY}
              aria-label={
                initialState.darkMode
                  ? 'Cambiar a modo día'
                  : 'Cambiar a modo noche'
              }
              className="w-10 h-10 rounded-full bg-white dark:bg-[#231B27] border border-[#EFE6EE] dark:border-[#34293A] text-[#59345A] dark:text-[#EAD8EB] inline-flex items-center justify-center cursor-pointer transition-colors overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                {initialState.darkMode ? (
                  <motion.span
                    key="wizard-sun"
                    initial={{ rotate: -65, scale: 0.65, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 65, scale: 0.65, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE_FLUID }}
                    className="inline-flex"
                  >
                    <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="wizard-moon"
                    initial={{ rotate: 65, scale: 0.65, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: -65, scale: 0.65, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE_FLUID }}
                    className="inline-flex"
                  >
                    <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </header>

        {/* Compact 3-step progress bar */}
        <div className="shrink-0 px-5 pt-1 pb-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#7A617B] dark:text-[#B9A4BA]">
            <span>Paso {step} de 3</span>
            <span>{STEP_LABELS[step]}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#EFE4EE] dark:bg-[#2B2130] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#EE9AF0] to-[#E688E3]"
              initial={false}
              animate={{ width: `${(step / 3) * 100}%` }}
              transition={{ duration: 0.35, ease: EASE_FLUID }}
            />
          </div>
        </div>

        {/* Scrollable single-question body */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden px-5 py-2">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            {/* STEP 1: Warm welcome + Name only */}
            {step === 1 && (
              <motion.form
                key="wizard-step-1"
                id="onboarding-step-1"
                custom={direction}
                variants={wizardStepVariants}
                initial="enter"
                animate="center"
                exit="exit"
                onSubmit={handleStep1Next}
                className="space-y-5 pt-2"
                noValidate
              >
                <div className="flex flex-col items-center text-center space-y-2">
                  <MiaMascot className="w-24 h-24 shrink-0" />
                  <h1 className="font-display text-3xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8]">
                    Hola, soy Mía
                  </h1>
                  <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC] max-w-[270px]">
                    Ordena tu dinero y aparta tu ahorro en 30 segundos.
                  </p>
                </div>

                <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-2">
                  <label
                    htmlFor="wizard-name-input"
                    className="block text-sm font-semibold text-[#350D36] dark:text-[#F6EFF6]"
                  >
                    ¿Cómo te llamas?{' '}
                    <span className="font-normal text-[#8C778D] dark:text-[#A491A5]">
                      (opcional)
                    </span>
                  </label>
                  <input
                    id="wizard-name-input"
                    type="text"
                    maxLength={60}
                    enterKeyHint="next"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Ej: Sofía, Abel..."
                    className="w-full min-h-[46px] bg-transparent border-b border-[#F1E6F0] dark:border-[#332838] font-display text-2xl font-bold text-[#350D36] dark:text-[#F8F0F8] placeholder:text-[#C8B8C8] dark:placeholder:text-[#564559] focus:outline-none focus:border-[#EE9AF0] transition-colors"
                  />
                </div>
              </motion.form>
            )}

            {/* STEP 2: Monthly Money only */}
            {step === 2 && (
              <motion.form
                key="wizard-step-2"
                id="onboarding-step-2"
                custom={direction}
                variants={wizardStepVariants}
                initial="enter"
                animate="center"
                exit="exit"
                onSubmit={handleStep2Next}
                className="space-y-5 pt-2"
                noValidate
              >
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8] text-balance">
                    {cleanName
                      ? `${cleanName}, ¿cuánto dinero tienes este mes?`
                      : '¿Cuánto dinero tienes este mes?'}
                  </h1>
                  <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC]">
                    Tu sueldo o el monto total disponible. Luego puedes cambiarlo.
                  </p>
                </div>

                <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-4">
                  <label htmlFor="wizard-money-input" className="sr-only">
                    Dinero disponible este mes
                  </label>
                  <div className="flex items-center gap-2 pb-2 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                    <span className="font-display text-3xl font-bold text-[#9C829D]">
                      $
                    </span>
                    <input
                      id="wizard-money-input"
                      type="text"
                      inputMode="decimal"
                      enterKeyHint="next"
                      value={moneyInput}
                      onChange={(e) => {
                        setMoneyInput(e.target.value);
                        setStepError(null);
                      }}
                      placeholder="240"
                      className="w-full min-h-[48px] bg-transparent font-display text-4xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {MONEY_PRESETS.map((preset) => {
                      const active = totalMoney === preset;
                      return (
                        <motion.button
                          key={preset}
                          type="button"
                          whileHover={{ scale: 1.03 }}
                          whileTap={TAP_SCALE}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            setMoneyInput(String(preset));
                            setStepError(null);
                          }}
                          className={`relative min-h-[38px] rounded-full text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                            active
                              ? 'text-[#350D36]'
                              : 'bg-[#FAF0FA] hover:bg-[#F5E0F5] text-[#59345A] dark:bg-[#2D2232] dark:hover:bg-[#3A2B41] dark:text-[#DFCAE0]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="wizard-money-preset"
                              transition={SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-full bg-[#F5A8F1]"
                            />
                          )}
                          <span className="relative z-10">${preset}</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Fixed dollar rate for user's income & savings */}
                  <div className="pt-3 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#59345A] dark:text-[#DECADE]">
                        ¿A qué tasa están tus dólares?
                      </span>
                      {resolvedRate > 0 && (
                        <span className="text-xs font-bold tabular-nums text-[#8E388B] dark:text-[#F5A8F1]">
                          Bs. {formatRateEs(resolvedRate)}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'bcv', label: 'BCV', available: true },
                          { id: 'bcv_euro', label: 'Euro', available: Boolean(liveRates?.bcvEuro) || rateSource === 'bcv_euro' },
                          { id: 'binance', label: 'Binance', available: Boolean(liveRates?.binance) || rateSource === 'binance' },
                          { id: 'custom', label: 'Otra', available: true },
                        ] as const
                      ).map((opt) => {
                        const active = rateSource === opt.id;
                        return (
                          <motion.button
                            key={opt.id}
                            type="button"
                            disabled={!opt.available}
                            whileTap={opt.available ? TAP_SCALE : undefined}
                            transition={SPRING_SNAPPY}
                            onClick={() => {
                              setRateSource(opt.id);
                              setStepError(null);
                            }}
                            aria-pressed={active}
                            className={`relative min-h-[34px] rounded-full text-xs font-bold transition-colors ${
                              !opt.available
                                ? 'opacity-45 cursor-not-allowed bg-[#FAF0FA] dark:bg-[#2D2232] text-[#8C778D]'
                                : active
                                  ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36] cursor-pointer'
                                  : 'bg-[#FAF0FA] hover:bg-[#F5E0F5] text-[#59345A] dark:bg-[#2D2232] dark:hover:bg-[#3A2B41] dark:text-[#DFCAE0] cursor-pointer'
                            }`}
                          >
                            {opt.label}
                          </motion.button>
                        );
                      })}
                    </div>

                    <CollapsiblePanel open={rateSource === 'custom'}>
                      <div className="flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#EE9AF0]">
                        <span className="text-xs font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                          Bs.
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={customRateInput}
                          onChange={(e) => {
                            setCustomRateInput(e.target.value);
                            setStepError(null);
                          }}
                          placeholder="Escribe tu tasa (ej: 100)"
                          aria-label="Tasa personalizada de tus dólares"
                          className="w-full bg-transparent text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:font-normal placeholder:text-[#A491A5] focus:outline-none"
                        />
                      </div>
                    </CollapsiblePanel>

                    <p className="text-[11px] text-[#836A84] dark:text-[#A38FA4]">
                      Esta queda como la tasa fija de tu dinero y tu ahorro. Al anotar un gasto puedes usar otra si te cobran distinto.
                    </p>
                  </div>
                </div>

                <FeedbackBanner
                  message={stepError}
                  role="alert"
                  className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
                />
              </motion.form>
            )}

            {/* STEP 3: Savings Goal + Progressive Disclosure for Previous Savings */}
            {step === 3 && (
              <motion.form
                key="wizard-step-3"
                id="onboarding-step-3"
                custom={direction}
                variants={wizardStepVariants}
                initial="enter"
                animate="center"
                exit="exit"
                onSubmit={handleStep3Finish}
                className="space-y-4 pt-2 pb-2"
                noValidate
              >
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8] text-balance">
                    ¿Cuánto quieres apartar para ahorrar?
                  </h1>
                  <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC]">
                    Queda protegido aparte, sin mezclarse con tus gastos.
                  </p>
                </div>

                <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-4">
                  <div className="grid grid-cols-4 gap-2">
                    {SAVINGS_PRESETS.map((pct) => {
                      const val = roundMoney((totalMoney * pct) / 100);
                      const active = Math.abs(savingsTarget - val) < 0.05;
                      return (
                        <motion.button
                          key={pct}
                          type="button"
                          whileHover={{ scale: 1.03 }}
                          whileTap={TAP_SCALE}
                          transition={SPRING_SNAPPY}
                          onClick={() => handlePresetPercent(pct)}
                          aria-pressed={active}
                          className={`relative min-h-[42px] rounded-full text-sm font-bold cursor-pointer transition-colors ${
                            active
                              ? 'text-[#350D36]'
                              : 'bg-[#FAF0FA] hover:bg-[#F5E0F5] text-[#59345A] dark:bg-[#2D2232] dark:hover:bg-[#3A2B41] dark:text-[#DFCAE0]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="wizard-savings-preset"
                              transition={SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-full bg-[#F5A8F1]"
                            />
                          )}
                          <span className="relative z-10">{pct}%</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pb-1.5 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                    <span className="font-display text-2xl font-bold text-[#9C829D]">
                      $
                    </span>
                    <input
                      id="wizard-savings-input"
                      type="text"
                      inputMode="decimal"
                      enterKeyHint="done"
                      value={savingsInput}
                      onChange={(e) => {
                        setSavingsInput(e.target.value);
                        const n = Number(e.target.value.trim().replace(',', '.'));
                        if (Number.isFinite(n) && n >= 0) {
                          setSavingsTarget(roundMoney(n));
                        }
                        setStepError(null);
                      }}
                      className="w-full min-h-[44px] bg-transparent font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] focus:outline-none"
                    />
                  </div>

                  {/* Live, crystal-clear spendable preview */}
                  <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] px-4 py-3 flex items-center justify-between gap-2 text-sm">
                    <span className="text-[#59345A] dark:text-[#DECADE]">
                      Libres para gastar
                    </span>
                    <strong className="font-display text-base font-bold tabular-nums text-[#350D36] dark:text-white">
                      <AnimatedMoney value={spendableMoney} />
                    </strong>
                  </div>
                </div>

                {/* Optional previous savings — hidden until tapped to cut cognitive load */}
                <div className="bg-white dark:bg-[#211A24] rounded-[24px] px-4 py-3 border border-[#EFE6EE] dark:border-[#322737]">
                  <motion.button
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => {
                      setHasPreviousSavings((prev) => {
                        if (prev) setPreviousSavingsInput('');
                        return !prev;
                      });
                      setStepError(null);
                    }}
                    aria-expanded={hasPreviousSavings}
                    className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-[#6B336A] dark:text-[#F2A8EE] cursor-pointer py-0.5"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Plus
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          hasPreviousSavings ? 'rotate-45' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>Ya tenía dinero ahorrado de antes (opcional)</span>
                    </span>
                    {parsedPrevSavings > 0 && (
                      <span className="tabular-nums font-bold text-[#350D36] dark:text-white">
                        {formatMoney(parsedPrevSavings)}
                      </span>
                    )}
                  </motion.button>

                  <CollapsiblePanel open={hasPreviousSavings}>
                    <div className="pt-3 space-y-2">
                      <label
                        htmlFor="wizard-prev-savings-input"
                        className="block text-xs text-[#7A617B] dark:text-[#B9A4BA]"
                      >
                        Monto ahorrado antes de este mes
                      </label>
                      <div className="flex items-center gap-2 pb-1 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                        <span className="font-display text-xl font-bold text-[#9C829D]">
                          $
                        </span>
                        <input
                          id="wizard-prev-savings-input"
                          type="text"
                          inputMode="decimal"
                          value={previousSavingsInput}
                          onChange={(e) => {
                            setPreviousSavingsInput(e.target.value);
                            setStepError(null);
                          }}
                          placeholder="Ej: 300"
                          className="w-full min-h-[40px] bg-transparent font-display text-2xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] placeholder:text-[#C8B8C8] dark:placeholder:text-[#564559] focus:outline-none"
                        />
                      </div>
                      {parsedPrevSavings > 0 && (
                        <p
                          data-testid="wizard-total-saved-preview"
                          className="text-xs text-[#6B546C] dark:text-[#CFAFCE] tabular-nums"
                        >
                          Ahorro total acumulado:{' '}
                          <strong className="text-[#350D36] dark:text-[#F5A8F1]">
                            {formatMoney(roundMoney(parsedPrevSavings + savingsTarget))}
                          </strong>
                        </p>
                      )}
                    </div>
                  </CollapsiblePanel>
                </div>

                {/* Optional extra modules — OFF by default so first-time UX stays ultra simple */}
                <div className="bg-white dark:bg-[#211A24] rounded-[24px] px-4 py-3 border border-[#EFE6EE] dark:border-[#322737]">
                  <motion.button
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => setExtrasDrawerOpen((open) => !open)}
                    aria-expanded={extrasDrawerOpen}
                    className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-[#6B336A] dark:text-[#F2A8EE] cursor-pointer py-0.5"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Activar funciones extra (opcional)</span>
                    </span>
                    <span className="text-[11px] font-bold text-[#836A84] dark:text-[#BBA7BC]">
                      {enabledExtrasCount > 0 ? `${enabledExtrasCount} activas` : 'Simple'}
                    </span>
                  </motion.button>

                  <CollapsiblePanel open={extrasDrawerOpen}>
                    <div className="pt-3 space-y-2">
                      <p className="text-[11px] text-[#7A617B] dark:text-[#B9A4BA]">
                        Déjalas apagadas si prefieres empezar en modo simple. Luego puedes cambiarlas en Guía.
                      </p>
                      {(
                        [
                          {
                            key: 'recurringExpenses',
                            title: 'Gastos constantes',
                            desc: 'Aparta alquiler, internet o fijos antes del saldo libre.',
                            icon: Repeat,
                          },
                          {
                            key: 'savingsGoal',
                            title: 'Meta de ahorro',
                            desc: 'Ponle nombre y objetivo a tu ahorro (ej. iPhone · $500).',
                            icon: Target,
                          },
                          {
                            key: 'p2pTracker',
                            title: 'Cambios P2P con motivo',
                            desc: 'Registra cuánto cambiaste en P2P y en qué lo usaste.',
                            icon: ArrowLeftRight,
                          },
                          {
                            key: 'debtsTracker',
                            title: 'Deudas pendientes',
                            desc: 'Anota lo que debes o te deben y lleva el control de abonos.',
                            icon: HandCoins,
                          },
                        ] as const
                      ).map((item) => {
                        const Icon = item.icon;
                        const active = selectedFeatures[item.key];
                        return (
                          <button
                            key={item.key}
                            type="button"
                            role="switch"
                            aria-checked={active}
                            onClick={() => toggleFeature(item.key)}
                            className={`w-full text-left rounded-2xl px-3 py-2.5 border flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#FCF2FB] dark:bg-[#2F1F34] border-[#EE9AF0] dark:border-[#9E5BA0]'
                                : 'bg-[#FAF6F9] dark:bg-[#19131C] border-[#EFE6EE] dark:border-[#322737]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 ${
                                  active
                                    ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                                    : 'bg-white dark:bg-[#261D2B] text-[#7A617B] dark:text-[#C5B4C6]'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#350D36] dark:text-[#F6EFF6]">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC] leading-snug">
                                  {item.desc}
                                </p>
                              </div>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 border transition-colors ${
                                active
                                  ? 'bg-[#350D36] border-[#350D36] text-white dark:bg-[#F5A8F1] dark:border-[#F5A8F1] dark:text-[#350D36]'
                                  : 'border-[#D5C3D4] dark:border-[#4A3B52] bg-white dark:bg-[#221A26]'
                              }`}
                            >
                              {active && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </CollapsiblePanel>
                </div>

                <FeedbackBanner
                  message={stepError}
                  role="alert"
                  className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
                />
              </motion.form>
            )}
          </AnimatePresence>
        </main>

        {/* STICKY BOTTOM CTA FOOTER — Always visible above the fold on every phone */}
        <footer className="shrink-0 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-[#FAF7F9]/95 dark:bg-[#161119]/95 backdrop-blur-sm border-t border-[#EFE6EE]/80 dark:border-[#2B2130] space-y-2">
          <div className="flex items-center gap-2.5">
            {step > 1 && (
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                transition={SPRING_SNAPPY}
                onClick={() => goToStep((step - 1) as WizardStep)}
                className="min-h-[52px] px-4 rounded-full border border-[#E3D6E2] dark:border-[#3A2E40] hover:bg-[#FAF0FA] dark:hover:bg-[#2D2232] text-sm font-semibold text-[#59345A] dark:text-[#D9C5DA] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Atrás</span>
              </motion.button>
            )}

            <motion.button
              type="submit"
              form={activeFormId}
              whileHover={{ scale: 1.01 }}
              whileTap={TAP_SUBTLE}
              transition={SPRING_SNAPPY}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-base font-bold cursor-pointer transition-colors shadow-[0_8px_20px_-8px_rgba(214,109,207,0.55)]"
            >
              {step < 3 ? (
                <>
                  <span>Siguiente</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Check className="w-5 h-5" aria-hidden="true" />
                  <span>¡Listo, empezar!</span>
                </>
              )}
            </motion.button>
          </div>

          {step === 1 && !isReconfiguring && (
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={onLoadDemo}
              className="w-full min-h-[36px] text-xs font-semibold text-[#7A617B] hover:text-[#350D36] dark:text-[#BBA9BC] dark:hover:text-[#F6EFF6] cursor-pointer transition-colors"
            >
              O probar primero con un ejemplo ($240)
            </motion.button>
          )}
        </footer>
      </div>
    </div>
  );
};
