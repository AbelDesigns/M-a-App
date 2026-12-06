import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { BudgetState } from '../types/budget';
import { formatMoney, roundMoney } from '../utils/budget';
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
  onComplete: (nextState: BudgetState) => void;
  onLoadDemo: () => void;
  onToggleDarkMode: () => void;
  isReconfiguring?: boolean;
  onCancelReconfigure?: () => void;
}

const SAVINGS_PRESETS = [10, 15, 20, 25];

const wizardStepVariants: Variants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir * 24,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.26, ease: EASE_FLUID },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -18,
    transition: { duration: 0.16, ease: EASE_FLUID },
  }),
};

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialState,
  onComplete,
  onLoadDemo,
  onToggleDarkMode,
  isReconfiguring = false,
  onCancelReconfigure,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [direction, setDirection] = useState<number>(1);
  const [nameInput, setNameInput] = useState<string>(initialState.userName || '');
  const [moneyInput, setMoneyInput] = useState<string>(
    initialState.totalMoney > 0 ? String(initialState.totalMoney) : '240'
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
  const [stepError, setStepError] = useState<string | null>(null);

  const parsedPrevSavings = (() => {
    if (!hasPreviousSavings) return 0;
    const cleaned = previousSavingsInput.trim().replace(',', '.');
    if (cleaned === '') return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? roundMoney(n) : 0;
  })();

  const parsedTotal = Number(moneyInput.replace(',', '.'));
  const totalMoney =
    Number.isFinite(parsedTotal) && parsedTotal > 0
      ? roundMoney(parsedTotal)
      : 0;
  const spendableMoney = roundMoney(Math.max(0, totalMoney - savingsTarget));
  const cleanName = nameInput.trim();

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalMoney <= 0) {
      setStepError('Escribe cuánto dinero tienes para empezar.');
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
    setStep(2);
  };

  const handlePresetPercent = (pct: number) => {
    const val = roundMoney((totalMoney * pct) / 100);
    setSavingsTarget(val);
    setSavingsInput(String(val));
    setStepError(null);
  };

  const handleStep2Finish = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(savingsInput.replace(',', '.'));
    if (!Number.isFinite(num) || num < 0 || num > totalMoney) {
      setStepError('Tu ahorro debe estar entre $0 y el dinero que tienes.');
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
      userName: cleanName,
      totalMoney,
      savingsTarget: roundMoney(num),
      previousSavings: parsedPrevSavings,
    });
  };

  return (
    <div className="min-h-screen w-full bg-[#F3ECEF] dark:bg-[#0D0A0F] sm:py-4 sm:px-4 flex items-stretch sm:items-center justify-center transition-colors duration-300">
      <div className="w-full sm:w-[430px] min-h-screen sm:min-h-0 sm:h-[min(860px,calc(100vh-32px))] flex flex-col bg-[#FAF7F9] dark:bg-[#161119] text-[#2F1030] dark:text-[#F6EFF6] sm:rounded-[36px] sm:border sm:border-[#E8DCE7] dark:sm:border-[#2E2434] sm:shadow-[0_24px_60px_-24px_rgba(53,13,54,0.16)] overflow-hidden transition-colors duration-300">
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

        <main className="flex-1 overflow-y-auto overflow-x-hidden px-5 pt-2 pb-8 flex flex-col justify-between">
          <div className="space-y-6">
            {/* Simple 2-step indicator */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#7A617B] dark:text-[#B9A4BA]">
                <span>Paso {step} de 2</span>
                <span>
                  {step === 1 && 'Tu dinero'}
                  {step === 2 && 'Tu ahorro'}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#EFE4EE] dark:bg-[#2B2130] overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#EE9AF0] to-[#E688E3]"
                  initial={false}
                  animate={{ width: `${(step / 2) * 100}%` }}
                  transition={{ duration: 0.38, ease: EASE_FLUID }}
                />
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false} custom={direction}>
              {/* STEP 1 */}
              {step === 1 && (
                <motion.form
                  key="wizard-step-1"
                  custom={direction}
                  variants={wizardStepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  id="onboarding-step-1"
                  onSubmit={handleStep1Next}
                  className="space-y-5"
                  noValidate
                >
                  <div className="flex flex-col items-center text-center space-y-2 pt-1">
                    <MiaMascot className="w-32 h-32 shrink-0" />
                    <h1 className="font-display text-3xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8] text-balance">
                      Hola, soy Mía
                    </h1>
                    <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC] leading-relaxed max-w-[290px]">
                      Vamos a ordenar tu dinero juntos, con calma y en solo 2 pasos.
                    </p>
                  </div>

                  {/* Friendly Name Input */}
                  <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-2">
                    <label
                      htmlFor="wizard-name-input"
                      className="block text-sm font-medium text-[#6B546C] dark:text-[#BBA9BC]"
                    >
                      ¿Cómo te llamas? (opcional)
                    </label>
                    <input
                      id="wizard-name-input"
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Ej: Sofía, Alex..."
                      className="w-full min-h-[44px] bg-transparent border-b border-[#F1E6F0] dark:border-[#332838] font-display text-xl font-semibold text-[#350D36] dark:text-[#F8F0F8] placeholder:text-[#C8B8C8] dark:placeholder:text-[#564559] focus:outline-none focus:border-[#EE9AF0] transition-colors"
                    />
                  </div>

                  <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-3">
                    <label
                      htmlFor="wizard-money-input"
                      className="block text-sm font-medium text-[#6B546C] dark:text-[#BBA9BC]"
                    >
                      ¿Cuánto dinero o ingresos tienes este mes?
                    </label>
                    <div className="flex items-center gap-2 pb-2 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                      <span className="font-display text-3xl font-bold text-[#9C829D]">
                        $
                      </span>
                      <input
                        id="wizard-money-input"
                        type="text"
                        inputMode="decimal"
                        value={moneyInput}
                        onChange={(e) => {
                          setMoneyInput(e.target.value);
                          setStepError(null);
                        }}
                        placeholder="240"
                        className="w-full min-h-[48px] bg-transparent font-display text-4xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {[100, 240, 400, 600].map((preset) => {
                        const active = totalMoney === preset;
                        return (
                          <motion.button
                            key={preset}
                            type="button"
                            whileHover={{ scale: 1.04 }}
                            whileTap={TAP_SCALE}
                            transition={SPRING_SNAPPY}
                            onClick={() => {
                              setMoneyInput(String(preset));
                              setStepError(null);
                            }}
                            className={`relative min-h-[36px] px-3.5 rounded-full text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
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
                  </div>

                  <FeedbackBanner
                    message={stepError}
                    role="alert"
                    className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
                  />

                  <div className="space-y-3 pt-1">
                    <motion.button
                      type="submit"
                      whileHover={{ scale: 1.01 }}
                      whileTap={TAP_SUBTLE}
                      transition={SPRING_SNAPPY}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-base font-bold cursor-pointer transition-colors"
                    >
                      <span>Siguiente</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </motion.button>

                    {!isReconfiguring && (
                      <motion.button
                        type="button"
                        whileTap={TAP_SCALE}
                        onClick={onLoadDemo}
                        className="w-full min-h-[44px] text-sm font-semibold text-[#6B546C] hover:text-[#350D36] dark:text-[#BBA9BC] dark:hover:text-[#F6EFF6] cursor-pointer transition-colors"
                      >
                        Probar primero con un ejemplo ($240)
                      </motion.button>
                    )}
                  </div>
                </motion.form>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <motion.form
                  key="wizard-step-2"
                  custom={direction}
                  variants={wizardStepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  onSubmit={handleStep2Finish}
                  className="space-y-5"
                  noValidate
                >
                  <div className="space-y-2">
                    <h1 className="font-display text-3xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8] text-balance">
                      {cleanName
                        ? `Genial, ${cleanName}. ¿Cuánto quieres ahorrar?`
                        : '¿Cuánto quieres guardar de ahorro?'}
                    </h1>
                    <p className="text-base text-[#6B546C] dark:text-[#BBA9BC] leading-relaxed">
                      Esto queda guardado aparte para ti. No lo mezclamos con tus gastos del día.
                    </p>
                  </div>

                  <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-4">
                    <p className="text-xs font-semibold text-[#6B546C] dark:text-[#BBA9BC]">
                      De tus ingresos de este mes ({formatMoney(totalMoney)})
                    </p>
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
                            className={`relative min-h-[44px] rounded-full text-sm font-bold cursor-pointer transition-colors ${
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

                    <div className="space-y-1">
                      <label
                        htmlFor="wizard-savings-input"
                        className="block text-xs font-medium text-[#7A617B] dark:text-[#B9A4BA]"
                      >
                        O escribe otro monto para ahorrar este mes
                      </label>
                      <div className="flex items-center gap-2 pb-1.5 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                        <span className="font-display text-2xl font-bold text-[#9C829D]">
                          $
                        </span>
                        <input
                          id="wizard-savings-input"
                          type="text"
                          inputMode="decimal"
                          value={savingsInput}
                          onChange={(e) => {
                            setSavingsInput(e.target.value);
                            const n = Number(e.target.value.replace(',', '.'));
                            if (Number.isFinite(n) && n >= 0) {
                              setSavingsTarget(roundMoney(n));
                            }
                            setStepError(null);
                          }}
                          className="w-full min-h-[44px] bg-transparent font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Dedicated Card: Previous Savings before this month's income */}
                  <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-3.5">
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[#350D36] dark:text-[#F8F0F8]">
                        ¿Ya tenías un ahorro previo antes de este mes?
                      </p>
                      <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC] leading-relaxed">
                        Si ya llevabas dinero guardado aparte, agrégalo aquí para llevar tu total acumulado.
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="¿Ya tenías un ahorro previo?"
                      className="grid grid-cols-2 gap-2"
                    >
                      <motion.button
                        type="button"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          setHasPreviousSavings(false);
                          setPreviousSavingsInput('');
                          setStepError(null);
                        }}
                        aria-pressed={!hasPreviousSavings}
                        className={`relative min-h-[42px] px-3 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                          !hasPreviousSavings
                            ? 'text-white dark:text-[#350D36]'
                            : 'bg-[#FAF0FA] hover:bg-[#F5E0F5] text-[#59345A] dark:bg-[#2D2232] dark:text-[#DFCAE0]'
                        }`}
                      >
                        {!hasPreviousSavings && (
                          <motion.span
                            layoutId="wizard-prev-savings-toggle"
                            transition={SPRING_SNAPPY}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                          />
                        )}
                        <span className="relative z-10">No, empiezo en $0</span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          setHasPreviousSavings(true);
                          setStepError(null);
                        }}
                        aria-pressed={hasPreviousSavings}
                        className={`relative min-h-[42px] px-3 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                          hasPreviousSavings
                            ? 'text-white dark:text-[#350D36]'
                            : 'bg-[#FAF0FA] hover:bg-[#F5E0F5] text-[#59345A] dark:bg-[#2D2232] dark:text-[#DFCAE0]'
                        }`}
                      >
                        {hasPreviousSavings && (
                          <motion.span
                            layoutId="wizard-prev-savings-toggle"
                            transition={SPRING_SNAPPY}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-[#350D36] dark:bg-[#F5A8F1]"
                          />
                        )}
                        <span className="relative z-10">Sí, ya tengo guardado</span>
                      </motion.button>
                    </div>

                    <CollapsiblePanel open={hasPreviousSavings}>
                      <div className="space-y-1 pt-1">
                        <label
                          htmlFor="wizard-prev-savings-input"
                          className="block text-xs font-medium text-[#7A617B] dark:text-[#B9A4BA]"
                        >
                          ¿Cuánto tenías ahorrado antes de los ingresos de este mes?
                        </label>
                        <div className="flex items-center gap-2 pb-1.5 border-b border-[#F1E6F0] dark:border-[#332838] focus-within:border-[#EE9AF0] transition-colors">
                          <span className="font-display text-2xl font-bold text-[#9C829D]">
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
                            className="w-full min-h-[42px] bg-transparent font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8] placeholder:text-[#C8B8C8] dark:placeholder:text-[#564559] focus:outline-none"
                          />
                        </div>
                      </div>
                    </CollapsiblePanel>
                  </div>

                  <div className="text-sm text-[#59345A] dark:text-[#DECADE] bg-[#FCF2FB] dark:bg-[#2B1F2E] rounded-2xl px-4 py-3 space-y-1">
                    <p>
                      Te quedan{' '}
                      <strong className="tabular-nums text-[#350D36] dark:text-white">
                        <AnimatedMoney value={spendableMoney} />
                      </strong>{' '}
                      libres para tus gastos de este mes.
                    </p>
                    <CollapsiblePanel open={parsedPrevSavings > 0}>
                      <p
                        data-testid="wizard-total-saved-preview"
                        className="text-xs text-[#6B546C] dark:text-[#CFAFCE] pt-0.5"
                      >
                        Ahorro total guardado:{' '}
                        <strong className="tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                          <AnimatedMoney
                            value={roundMoney(parsedPrevSavings + savingsTarget)}
                          />
                        </strong>{' '}
                        ({formatMoney(parsedPrevSavings)} previo +{' '}
                        {formatMoney(savingsTarget)} de este mes).
                      </p>
                    </CollapsiblePanel>
                  </div>

                  <FeedbackBanner
                    message={stepError}
                    role="alert"
                    className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
                  />

                  <div className="flex items-center gap-3 pt-1">
                    <motion.button
                      type="button"
                      whileTap={TAP_SCALE}
                      transition={SPRING_SNAPPY}
                      onClick={() => {
                        setStepError(null);
                        setDirection(-1);
                        setStep(1);
                      }}
                      className="min-h-[52px] px-5 rounded-full border border-[#E3D6E2] dark:border-[#3A2E40] hover:bg-[#FAF0FA] dark:hover:bg-[#2D2232] text-sm font-semibold text-[#59345A] dark:text-[#D9C5DA] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Atrás</span>
                    </motion.button>

                    <motion.button
                      type="submit"
                      whileHover={{ scale: 1.01 }}
                      whileTap={TAP_SUBTLE}
                      transition={SPRING_SNAPPY}
                      className="flex-1 inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-base font-bold cursor-pointer transition-colors"
                    >
                      <Check className="w-5 h-5" aria-hidden="true" />
                      <span>Empezar</span>
                    </motion.button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
};
