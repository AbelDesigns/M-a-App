import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Moon, Sun } from 'lucide-react';
import { BudgetState } from '../types/budget';
import { formatMoney, roundMoney } from '../utils/budget';
import { MiaLogo } from './MiaLogo';
import { MiaMascot } from './MiaMascot';

interface OnboardingWizardProps {
  initialState: BudgetState;
  onComplete: (nextState: BudgetState) => void;
  onLoadDemo: () => void;
  onToggleDarkMode: () => void;
  isReconfiguring?: boolean;
  onCancelReconfigure?: () => void;
}

const SAVINGS_PRESETS = [10, 15, 20, 25];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialState,
  onComplete,
  onLoadDemo,
  onToggleDarkMode,
  isReconfiguring = false,
  onCancelReconfigure,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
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
    <div className="min-h-screen w-full bg-[#F3ECEF] dark:bg-[#0D0A0F] sm:py-4 sm:px-4 flex items-stretch sm:items-center justify-center">
      <div className="w-full sm:w-[430px] min-h-screen sm:min-h-0 sm:h-[min(860px,calc(100vh-32px))] flex flex-col bg-[#FAF7F9] dark:bg-[#161119] text-[#2F1030] dark:text-[#F6EFF6] sm:rounded-[36px] sm:border sm:border-[#E8DCE7] dark:sm:border-[#2E2434] sm:shadow-[0_24px_60px_-24px_rgba(53,13,54,0.16)] overflow-hidden">
        {/* Top bar */}
        <header className="shrink-0 h-14 px-5 flex items-center justify-between">
          <div className="inline-flex items-center gap-2">
            <MiaLogo className="w-7 h-7 shrink-0" />
            <span className="font-display text-lg font-bold text-[#350D36] dark:text-[#F6EFF6]">
              Mía
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isReconfiguring && onCancelReconfigure && (
              <button
                type="button"
                onClick={onCancelReconfigure}
                className="text-xs font-semibold text-[#6B546C] dark:text-[#C5B4C6] px-3 py-2 cursor-pointer"
              >
                Volver
              </button>
            )}
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={
                initialState.darkMode
                  ? 'Cambiar a modo día'
                  : 'Cambiar a modo noche'
              }
              className="w-10 h-10 rounded-full bg-white dark:bg-[#231B27] border border-[#EFE6EE] dark:border-[#34293A] text-[#59345A] dark:text-[#EAD8EB] inline-flex items-center justify-center cursor-pointer"
            >
              {initialState.darkMode ? (
                <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-5 pt-2 pb-8 flex flex-col justify-between">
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
                <div
                  className="h-full rounded-full bg-[#EE9AF0] transition-all duration-200"
                  style={{ width: `${(step / 2) * 100}%` }}
                />
              </div>
            </div>

            {/* STEP 1 */}
            {step === 1 && (
              <form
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
                    className="w-full min-h-[44px] bg-transparent border-b border-[#F1E6F0] dark:border-[#332838] font-display text-xl font-semibold text-[#350D36] dark:text-[#F8F0F8] placeholder:text-[#C8B8C8] dark:placeholder:text-[#564559] focus:outline-none focus:border-[#EE9AF0]"
                  />
                </div>

                <div className="bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE6EE] dark:border-[#322737] space-y-3">
                  <label
                    htmlFor="wizard-money-input"
                    className="block text-sm font-medium text-[#6B546C] dark:text-[#BBA9BC]"
                  >
                    ¿Cuánto dinero o ingresos tienes este mes?
                  </label>
                  <div className="flex items-center gap-2 pb-2 border-b border-[#F1E6F0] dark:border-[#332838]">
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
                    {[100, 240, 400, 600].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setMoneyInput(String(preset));
                          setStepError(null);
                        }}
                        className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold tabular-nums cursor-pointer ${
                          totalMoney === preset
                            ? 'bg-[#F5A8F1] text-[#350D36]'
                            : 'bg-[#FAF0FA] text-[#59345A] dark:bg-[#2D2232] dark:text-[#DFCAE0]'
                        }`}
                      >
                        ${preset}
                      </button>
                    ))}
                  </div>
                </div>

                {stepError && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
                  >
                    {stepError}
                  </p>
                )}

                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-base font-bold cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {!isReconfiguring && (
                    <button
                      type="button"
                      onClick={onLoadDemo}
                      className="w-full min-h-[44px] text-sm font-semibold text-[#6B546C] hover:text-[#350D36] dark:text-[#BBA9BC] dark:hover:text-[#F6EFF6] cursor-pointer"
                    >
                      Probar primero con un ejemplo ($240)
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <form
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
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handlePresetPercent(pct)}
                          aria-pressed={active}
                          className={`min-h-[44px] rounded-full text-sm font-bold cursor-pointer ${
                            active
                              ? 'bg-[#F5A8F1] text-[#350D36]'
                              : 'bg-[#FAF0FA] text-[#59345A] dark:bg-[#2D2232] dark:text-[#DFCAE0]'
                          }`}
                        >
                          {pct}%
                        </button>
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
                    <div className="flex items-center gap-2 pb-1.5 border-b border-[#F1E6F0] dark:border-[#332838]">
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
                    <button
                      type="button"
                      onClick={() => {
                        setHasPreviousSavings(false);
                        setPreviousSavingsInput('');
                        setStepError(null);
                      }}
                      aria-pressed={!hasPreviousSavings}
                      className={`min-h-[42px] px-3 rounded-full text-xs font-bold cursor-pointer ${
                        !hasPreviousSavings
                          ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                          : 'bg-[#FAF0FA] text-[#59345A] dark:bg-[#2D2232] dark:text-[#DFCAE0]'
                      }`}
                    >
                      No, empiezo en $0
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHasPreviousSavings(true);
                        setStepError(null);
                      }}
                      aria-pressed={hasPreviousSavings}
                      className={`min-h-[42px] px-3 rounded-full text-xs font-bold cursor-pointer ${
                        hasPreviousSavings
                          ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                          : 'bg-[#FAF0FA] text-[#59345A] dark:bg-[#2D2232] dark:text-[#DFCAE0]'
                      }`}
                    >
                      Sí, ya tengo guardado
                    </button>
                  </div>

                  {hasPreviousSavings && (
                    <div className="space-y-1 pt-1">
                      <label
                        htmlFor="wizard-prev-savings-input"
                        className="block text-xs font-medium text-[#7A617B] dark:text-[#B9A4BA]"
                      >
                        ¿Cuánto tenías ahorrado antes de los ingresos de este mes?
                      </label>
                      <div className="flex items-center gap-2 pb-1.5 border-b border-[#F1E6F0] dark:border-[#332838]">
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
                  )}
                </div>

                <div className="text-sm text-[#59345A] dark:text-[#DECADE] bg-[#FCF2FB] dark:bg-[#2B1F2E] rounded-2xl px-4 py-3 space-y-1">
                  <p>
                    Te quedan{' '}
                    <strong className="tabular-nums text-[#350D36] dark:text-white">
                      {formatMoney(spendableMoney)}
                    </strong>{' '}
                    libres para tus gastos de este mes.
                  </p>
                  {parsedPrevSavings > 0 && (
                    <p
                      data-testid="wizard-total-saved-preview"
                      className="text-xs text-[#6B546C] dark:text-[#CFAFCE]"
                    >
                      Ahorro total guardado:{' '}
                      <strong className="tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                        {formatMoney(
                          roundMoney(parsedPrevSavings + savingsTarget)
                        )}
                      </strong>{' '}
                      ({formatMoney(parsedPrevSavings)} previo +{' '}
                      {formatMoney(savingsTarget)} de este mes).
                    </p>
                  )}
                </div>

                {stepError && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
                  >
                    {stepError}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStepError(null);
                      setStep(1);
                    }}
                    className="min-h-[52px] px-5 rounded-full border border-[#E3D6E2] dark:border-[#3A2E40] text-sm font-semibold text-[#59345A] dark:text-[#D9C5DA] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Atrás</span>
                  </button>

                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-base font-bold cursor-pointer"
                  >
                    <Check className="w-5 h-5" aria-hidden="true" />
                    <span>Empezar</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
