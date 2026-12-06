import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import miaWritingImg from '../illustrations/mia-writing.png';
import { Expense } from '../types/budget';
import {
  formatBs,
  formatRateEs,
  roundMoney,
  validateExpenseInput,
} from '../utils/budget';
import {
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  TAP_SUBTLE,
} from './MotionPrimitives';

interface AddExpenseSheetProps {
  open: boolean;
  todayDate: string;
  exchangeRate?: number;
  onClose: () => void;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
}

const QUICK_AMOUNTS = [2, 5, 10, 20];
const QUICK_DESCRIPTIONS = ['Café', 'Comida', 'Pasaje', 'Mercado', 'Gusto', 'Servicio'];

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
  const dragControls = useDragControls();

  useEffect(() => {
    if (open) {
      setAmountInput('');
      setDescription('');
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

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

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 480) {
      onClose();
    }
  };

  const typed = Number(amountInput.replace(',', '.'));
  const bsPreview =
    Number.isFinite(typed) && typed > 0
      ? formatBs(typed, exchangeRate)
      : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="add-expense-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_FLUID }}
          onClick={onClose}
          className="fixed sm:absolute inset-0 z-50 flex items-end justify-center bg-[#230E24]/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-expense-sheet-title"
        >
          <motion.div
            key="add-expense-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.22, ease: EASE_FLUID } }}
            transition={SPRING_SMOOTH}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.5 }}
            onDragEnd={handleDragEnd}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto bg-white dark:bg-[#211A24] rounded-t-[32px] px-5 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] space-y-5 border-t border-[#EFE4EE] dark:border-[#362B3C] shadow-2xl"
          >
            {/* Android Bottom Sheet Drag Handle */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="py-1 -mt-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div
                aria-hidden="true"
                className="w-10 h-1.5 rounded-full bg-[#E3D6E2] dark:bg-[#43354A] mx-auto"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <motion.img
                  src={miaWritingImg}
                  alt=""
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.85, rotate: -6 }}
                  animate={{ opacity: 1, scale: 1, rotate: [0, -3, 2, 0] }}
                  transition={{
                    opacity: { duration: 0.2, ease: EASE_FLUID },
                    scale: SPRING_SNAPPY,
                    rotate: { duration: 0.7, delay: 0.12, ease: 'easeInOut' },
                  }}
                  className="w-14 h-14 object-contain shrink-0 select-none pointer-events-none"
                />
                <div className="min-w-0">
                  <h2
                    id="add-expense-sheet-title"
                    className="font-display text-xl font-bold leading-tight text-[#350D36] dark:text-[#F6EFF6]"
                  >
                    Anotar gasto
                  </h2>
                  <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC]">
                    Rápido, en segundos
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                onClick={onClose}
                whileHover={{ scale: 1.06 }}
                whileTap={TAP_ICON}
                transition={SPRING_SNAPPY}
                aria-label="Cerrar ventana de anotar gasto"
                className="w-10 h-10 rounded-full bg-[#F7F1F6] hover:bg-[#EFE4EE] dark:bg-[#2D2432] dark:hover:bg-[#382D3F] text-[#6B546C] dark:text-[#C5B4C6] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </motion.button>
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
                      <motion.button
                        key={amt}
                        type="button"
                        whileHover={{ scale: 1.04 }}
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          setAmountInput(String(amt));
                          setError(null);
                        }}
                        className={`relative min-h-[38px] px-3.5 py-1.5 rounded-full text-sm font-semibold tabular-nums cursor-pointer transition-colors ${
                          active
                            ? 'text-[#350D36]'
                            : 'bg-[#FBEFFA] text-[#59345A] hover:bg-[#F7DDF6] dark:bg-[#2E2233] dark:text-[#DFCAE0] dark:hover:bg-[#392A40]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sheet-quick-amount-pill"
                            transition={SPRING_SNAPPY}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-[#F5A8F1]"
                          />
                        )}
                        <span className="relative z-10">${amt}</span>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus-within:border-[#E79CE4] dark:focus-within:border-[#B66AB4] transition-colors">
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

                <CollapsiblePanel open={Boolean(bsPreview)}>
                  {bsPreview && (
                    <p
                      data-testid="sheet-bs-preview"
                      className="text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6] px-1 pt-0.5"
                    >
                      Equivale a ≈ {bsPreview} (tasa {formatRateEs(exchangeRate)})
                    </p>
                  )}
                </CollapsiblePanel>
              </div>

              {/* Step 2: Expense Name with 1-tap quick chips */}
              <div className="space-y-2.5">
                <label
                  htmlFor="sheet-desc-input"
                  className="block text-sm font-medium text-[#6B546C] dark:text-[#C5B4C6]"
                >
                  ¿En qué gastaste?
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_DESCRIPTIONS.map((item) => {
                    const active =
                      description.trim().toLowerCase() === item.toLowerCase();
                    return (
                      <motion.button
                        key={item}
                        type="button"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          setDescription(item);
                          setError(null);
                        }}
                        className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                            : 'bg-[#FAF0FA] text-[#59345A] hover:bg-[#F5E0F5] dark:bg-[#2E2233] dark:text-[#DFCAE0] dark:hover:bg-[#3A2B41]'
                        }`}
                      >
                        {item}
                      </motion.button>
                    );
                  })}
                </div>

                <input
                  id="sheet-desc-input"
                  type="text"
                  enterKeyHint="done"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setError(null);
                  }}
                  placeholder="O escribe otro (ej: panadería, farmacia)"
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus:border-[#E79CE4] dark:focus:border-[#B66AB4] text-base text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5] transition-colors"
                />
              </div>

              <FeedbackBanner
                message={error}
                role="alert"
                className="text-sm font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-4 py-3"
              />

              <motion.button
                type="submit"
                whileHover={{ scale: 1.01 }}
                whileTap={TAP_SUBTLE}
                transition={SPRING_SNAPPY}
                className="w-full min-h-[52px] px-6 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-base font-bold transition-colors cursor-pointer"
              >
                Guardar gasto
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
