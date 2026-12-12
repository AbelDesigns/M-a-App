import React, { useState } from 'react';
import { Check, Repeat, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { RecurringExpense } from '../types/budget';
import {
  convertUsdToBs,
  formatBs,
  formatBsRaw,
  formatMoney,
  roundMoney,
} from '../utils/budget';
import {
  AnimatedMoney,
  CollapsiblePanel,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  maskAmountText,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';

const QUICK_RECURRING_CHIPS = ['Alquiler', 'Internet', 'Luz', 'Teléfono', 'Gym'];

interface RecurringExpensesCardProps {
  items: RecurringExpense[];
  activeMonthKey: string;
  recurringTotal: number;
  recurringPaidCount: number;
  exchangeRate: number;
  showInBs: boolean;
  onAddRecurringExpense: (name: string, amountUsd: number) => void;
  onToggleRecurringPaid: (id: string) => void;
  onDeleteRecurringExpense: (id: string) => void;
}

export const RecurringExpensesCard: React.FC<RecurringExpensesCardProps> = React.memo(({
  items,
  activeMonthKey,
  recurringTotal,
  recurringPaidCount,
  exchangeRate,
  showInBs,
  onAddRecurringExpense,
  onToggleRecurringPaid,
  onDeleteRecurringExpense,
}) => {
  const isPrivate = usePrivacyMode();
  const hasRate = exchangeRate > 0;

  const [editorOpen, setEditorOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [amountDraft, setAmountDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameDraft.trim().slice(0, 48);
    const parsed = Number(amountDraft.trim().replace(',', '.'));
    if (!cleanName) {
      setError('Escribe o elige el nombre del gasto constante.');
      return;
    }
    if (!Number.isFinite(parsed) || roundMoney(parsed) < 0.01 || parsed > 1_000_000_000) {
      setError('Escribe un monto válido de al menos $0.01.');
      return;
    }
    onAddRecurringExpense(cleanName, roundMoney(parsed));
    setNameDraft('');
    setAmountDraft('');
    setError(null);
    setEditorOpen(false);
  };

  return (
    <motion.section
      variants={staggerItemVariants}
      aria-label="Gastos constantes"
      className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[26px] p-5 space-y-3 transition-colors duration-300"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Repeat
              className="w-4 h-4 text-[#8E388B] dark:text-[#F5A8F1] shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]">
              Gastos constantes
            </h2>
          </div>
          <p className="text-xs text-[#755B76] dark:text-[#BBA7BC] mt-0.5 tabular-nums">
            {items.length > 0
              ? `${recurringPaidCount} de ${items.length} pagados este mes · Apartados antes del saldo libre`
              : 'Aparta alquiler, internet o servicios fijos de tu mes.'}
          </p>
        </div>
        <div className="text-right shrink-0">
          <span
            data-testid="home-recurring-total"
            className="text-base font-display font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]"
          >
            {showInBs ? (
              <AnimatedMoney
                value={convertUsdToBs(recurringTotal, exchangeRate)}
                formatter={formatBsRaw}
              />
            ) : (
              <AnimatedMoney value={recurringTotal} />
            )}
          </span>
          <div>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => {
                setError(null);
                setEditorOpen((o) => !o);
              }}
              className="text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline cursor-pointer"
            >
              {editorOpen ? 'Cerrar' : '+ Agregar'}
            </motion.button>
          </div>
        </div>
      </div>

      <CollapsiblePanel open={editorOpen}>
        <form
          onSubmit={handleSave}
          className="pt-2.5 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2.5"
          noValidate
        >
          <div className="flex flex-wrap gap-1.5">
            {QUICK_RECURRING_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setNameDraft(chip);
                  setError(null);
                }}
                className="px-2.5 py-1 rounded-full bg-[#FAF0FA] hover:bg-[#F4DFF4] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-[11px] font-semibold text-[#6B336A] dark:text-[#DFCAE0] cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={48}
              value={nameDraft}
              onChange={(e) => {
                setNameDraft(e.target.value);
                setError(null);
              }}
              placeholder="Ej: Alquiler, Internet..."
              aria-label="Nombre del gasto constante"
              className="w-full px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus:border-[#E79CE4] text-sm font-medium text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#A491A5] focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#E79CE4]">
                <span className="text-sm font-bold text-[#8E6F8F]">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountDraft}
                  onChange={(e) => {
                    setAmountDraft(e.target.value);
                    setError(null);
                  }}
                  placeholder="Ej: 30"
                  aria-label="Monto mensual del gasto constante"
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
            </div>
          </div>
          <FeedbackBanner
            message={error}
            role="alert"
            className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
          />
        </form>
      </CollapsiblePanel>

      {items.length > 0 && (
        <ul className="divide-y divide-[#F3EAF2] dark:divide-[#2E2434]">
          {items.map((item) => {
            const isPaid = item.paidMonths.includes(activeMonthKey);
            const itemBs = hasRate && showInBs ? formatBs(item.amount, exchangeRate) : null;
            return (
              <li
                key={item.id}
                className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => onToggleRecurringPaid(item.id)}
                  aria-pressed={isPaid}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                >
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 border transition-colors ${
                      isPaid
                        ? 'bg-[#350D36] border-[#350D36] text-white dark:bg-[#F5A8F1] dark:border-[#F5A8F1] dark:text-[#350D36]'
                        : 'border-[#D5C3D4] dark:border-[#4A3B52] bg-[#FAF6F9] dark:bg-[#19131C]'
                    }`}
                  >
                    {isPaid && <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate transition-colors ${
                        isPaid
                          ? 'line-through text-[#9B839C] dark:text-[#7E6B80]'
                          : 'text-[#2F1030] dark:text-[#F6EFF6]'
                      }`}
                    >
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[#836A84] dark:text-[#A38FA4]">
                      {isPaid ? 'Pagado este mes' : 'Pendiente · toca para marcar pagado'}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      isPaid
                        ? 'text-[#9B839C] dark:text-[#7E6B80]'
                        : 'text-[#350D36] dark:text-[#F6EFF6]'
                    }`}
                  >
                    {showInBs && itemBs
                      ? maskAmountText(itemBs, isPrivate)
                      : maskAmountText(formatMoney(item.amount), isPrivate)}
                  </span>
                  <motion.button
                    type="button"
                    whileTap={TAP_ICON}
                    onClick={() => onDeleteRecurringExpense(item.id)}
                    aria-label={`Eliminar gasto constante ${item.name}`}
                    className="w-8 h-8 rounded-full text-[#9B839C] hover:text-[#8C4D16] hover:bg-[#FAF1F9] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </motion.section>
  );
});
