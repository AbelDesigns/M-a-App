import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Expense } from '../types/budget';
import {
  formatBs,
  formatRateEs,
  roundMoney,
  validateExpenseInput,
} from '../utils/budget';

interface AddExpenseSheetProps {
  open: boolean;
  todayDate: string;
  exchangeRate?: number;
  onClose: () => void;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
}

const QUICK_AMOUNTS = [2, 5, 10, 20];

export const AddExpenseSheet: React.FC<AddExpenseSheetProps> = ({
  open,
  todayDate,
  exchangeRate = 0,
  onClose,
  onAddExpense,
}) => {
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAmountInput('');
      setDescription('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateExpenseInput(description, amountInput);
    if (!check.valid) {
      setError(check.error || 'Revisa los datos para guardar.');
      return;
    }

    const numeric = roundMoney(Number(amountInput.replace(',', '.')));
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    onAddExpense({
      date: todayDate,
      time: `${hh}:${mm}`,
      description: description.trim(),
      amount: numeric,
    });
    onClose();
  };

  return (
    <div
      className="fixed sm:absolute inset-0 z-50 flex items-end justify-center bg-[#230E24]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-expense-sheet-title"
    >
      <div className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto bg-white dark:bg-[#211A24] rounded-t-[32px] px-5 pt-3 pb-7 space-y-5 border-t border-[#EFE4EE] dark:border-[#362B3C] shadow-2xl">
        {/* Android Bottom Sheet Drag Handle */}
        <div
          aria-hidden="true"
          className="w-10 h-1.5 rounded-full bg-[#E3D6E2] dark:bg-[#43354A] mx-auto"
        />

        <div className="flex items-center justify-between">
          <h2
            id="add-expense-sheet-title"
            className="font-display text-xl font-bold text-[#350D36] dark:text-[#F6EFF6]"
          >
            Anotar gasto
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de anotar gasto"
            className="w-10 h-10 rounded-full bg-[#F7F1F6] dark:bg-[#2D2432] text-[#6B546C] dark:text-[#C5B4C6] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Step 1: Amount with Pink Quick Chips */}
          <div className="space-y-2.5">
            <label
              htmlFor="sheet-amount-input"
              className="block text-sm font-medium text-[#6B546C] dark:text-[#C5B4C6]"
            >
              ¿Cuánto gastaste?
            </label>

            <div className="flex items-center gap-2">
              {QUICK_AMOUNTS.map((amt) => {
                const active = Number(amountInput) === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setAmountInput(String(amt));
                      setError(null);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-sm font-semibold tabular-nums cursor-pointer ${
                      active
                        ? 'bg-[#F5A8F1] text-[#350D36]'
                        : 'bg-[#FBEFFA] text-[#59345A] hover:bg-[#F7DDF6] dark:bg-[#2E2233] dark:text-[#DFCAE0]'
                    }`}
                  >
                    ${amt}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A]">
              <span className="font-display text-2xl font-bold text-[#8E6F8F] dark:text-[#9F88A0]">
                $
              </span>
              <input
                id="sheet-amount-input"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError(null);
                }}
                placeholder="0.00"
                autoFocus
                className="w-full min-h-[44px] bg-transparent font-display text-3xl font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#C8B8C8] dark:placeholder:text-[#564559] focus:outline-none"
              />
            </div>

            {(() => {
              const typed = Number(amountInput.replace(',', '.'));
              const bsPreview =
                Number.isFinite(typed) && typed > 0
                  ? formatBs(typed, exchangeRate)
                  : null;
              if (!bsPreview) return null;
              return (
                <p
                  data-testid="sheet-bs-preview"
                  className="text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6] px-1"
                >
                  Equivale a ≈ {bsPreview} (tasa {formatRateEs(exchangeRate)})
                </p>
              );
            })()}
          </div>

          {/* Step 2: Expense Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="sheet-desc-input"
              className="block text-sm font-medium text-[#6B546C] dark:text-[#C5B4C6]"
            >
              ¿En qué gastaste?
            </label>
            <input
              id="sheet-desc-input"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError(null);
              }}
              placeholder="Ej: Café, panadería o pasaje"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] text-base text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] active:scale-[0.99] text-[#350D36] text-base font-bold transition-transform cursor-pointer"
          >
            Guardar gasto
          </button>
        </form>
      </div>
    </div>
  );
};
