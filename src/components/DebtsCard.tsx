import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, HandCoins, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { DebtDirection, DebtItem } from '../types/budget';
import { formatBs, formatMoney, roundMoney } from '../utils/budget';
import {
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  maskAmountText,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';

interface DebtsCardProps {
  debts: DebtItem[];
  exchangeRate: number;
  showInBs: boolean;
  onAddDebt: (debt: {
    person: string;
    note?: string;
    direction: DebtDirection;
    totalAmount: number;
  }) => void;
  onPayDebt: (debtId: string, paymentUsd: number, reflectInBalance: boolean) => void;
  onDeleteDebt: (debtId: string) => void;
}

export const DebtsCard: React.FC<DebtsCardProps> = React.memo(({
  debts,
  exchangeRate,
  showInBs,
  onAddDebt,
  onPayDebt,
  onDeleteDebt,
}) => {
  const isPrivate = usePrivacyMode();
  const hasRate = exchangeRate > 0;

  const [addOpen, setAddOpen] = useState(false);
  const [direction, setDirection] = useState<DebtDirection>('owe');
  const [personDraft, setPersonDraft] = useState('');
  const [amountDraft, setAmountDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmountDraft, setPayAmountDraft] = useState('');
  const [reflectInBalance, setReflectInBalance] = useState(true);
  const [payError, setPayError] = useState<string | null>(null);

  const [settledOpen, setSettledOpen] = useState(false);

  const { pendingDebts, settledDebts, totalIOwe, totalOwedToMe } = useMemo(() => {
    const pending: DebtItem[] = [];
    const settled: DebtItem[] = [];
    let oweRaw = 0;
    let owedRaw = 0;
    for (const d of debts) {
      const rem = Math.max(0, d.totalAmount - d.paidAmount);
      if (rem > 0.005) {
        pending.push(d);
        if (d.direction === 'owe') {
          oweRaw += rem;
        } else {
          owedRaw += rem;
        }
      } else {
        settled.push(d);
      }
    }
    return {
      pendingDebts: pending,
      settledDebts: settled,
      totalIOwe: roundMoney(oweRaw),
      totalOwedToMe: roundMoney(owedRaw),
    };
  }, [debts]);

  const formatAmt = (usd: number) => {
    if (showInBs && hasRate) {
      const bs = formatBs(usd, exchangeRate);
      if (bs) return maskAmountText(bs, isPrivate);
    }
    return maskAmountText(formatMoney(usd), isPrivate);
  };

  const handleCreateDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPerson = personDraft.trim().slice(0, 48);
    const parsed = Number(amountDraft.trim().replace(',', '.'));
    if (!cleanPerson) {
      setFormError('Escribe a quién le debes o quién te debe.');
      return;
    }
    if (!Number.isFinite(parsed) || roundMoney(parsed) < 0.01 || parsed > 1_000_000_000) {
      setFormError('Escribe un monto válido de al menos $0.01.');
      return;
    }
    onAddDebt({
      person: cleanPerson,
      note: noteDraft.trim().slice(0, 60) || undefined,
      direction,
      totalAmount: roundMoney(parsed),
    });
    setPersonDraft('');
    setAmountDraft('');
    setNoteDraft('');
    setFormError(null);
    setAddOpen(false);
  };

  const handleConfirmPayment = (debt: DebtItem, e: React.FormEvent) => {
    e.preventDefault();
    const remaining = roundMoney(Math.max(0, debt.totalAmount - debt.paidAmount));
    const parsed = Number(payAmountDraft.trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || roundMoney(parsed) < 0.01) {
      setPayError('Escribe un abono de al menos $0.01.');
      return;
    }
    const clamped = roundMoney(Math.min(remaining, parsed));
    if (clamped < 0.01) {
      setPayError('El abono mínimo es $0.01.');
      return;
    }
    onPayDebt(debt.id, clamped, reflectInBalance);
    setPayingId(null);
    setPayAmountDraft('');
    setPayError(null);
  };

  return (
    <motion.section
      variants={staggerItemVariants}
      aria-label="Deudas pendientes"
      className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[26px] p-5 space-y-3 transition-colors duration-300"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <HandCoins
              className="w-4 h-4 text-[#8E388B] dark:text-[#F5A8F1] shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]">
              Deudas pendientes
            </h2>
          </div>
          <p className="text-xs text-[#755B76] dark:text-[#BBA7BC] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2">
            {pendingDebts.length === 0 ? (
              <span>Sin deudas pendientes. Anota lo que debes o te deben.</span>
            ) : (
              <>
                {totalIOwe > 0 && (
                  <span className="font-semibold text-[#8C4D16] dark:text-[#F0C086]">
                    Debes {formatAmt(totalIOwe)}
                  </span>
                )}
                {totalIOwe > 0 && totalOwedToMe > 0 && <span aria-hidden="true">·</span>}
                {totalOwedToMe > 0 && (
                  <span className="font-semibold text-[#1D6B4B] dark:text-[#6EE7B7]">
                    Te deben {formatAmt(totalOwedToMe)}
                  </span>
                )}
              </>
            )}
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={() => {
            setFormError(null);
            setAddOpen((o) => !o);
          }}
          className="text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline whitespace-nowrap cursor-pointer shrink-0 pt-0.5"
        >
          {addOpen ? 'Cerrar' : '+ Agregar'}
        </motion.button>
      </div>

      <CollapsiblePanel open={addOpen}>
        <form
          onSubmit={handleCreateDebt}
          className="pt-2.5 border-t border-[#F3EAF2] dark:border-[#2E2434] space-y-2.5"
          noValidate
        >
          <div
            role="group"
            aria-label="Tipo de deuda"
            className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#FAF0FA] dark:bg-[#2D2232]"
          >
            {(
              [
                { id: 'owe', label: 'Yo debo' },
                { id: 'owed_to_me', label: 'Me deben' },
              ] as const
            ).map((opt) => {
              const active = direction === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDirection(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[32px] rounded-full text-xs font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                      : 'text-[#6B546C] dark:text-[#C5B4C6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={48}
              value={personDraft}
              onChange={(e) => {
                setPersonDraft(e.target.value);
                setFormError(null);
              }}
              placeholder={direction === 'owe' ? '¿A quién? (ej: Carlos, Tarjeta)' : '¿Quién te debe? (ej: Luis)'}
              aria-label="Persona o entidad"
              className="w-full px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus:border-[#E79CE4] text-sm font-medium text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#A491A5] focus:outline-none"
            />
            <div className="flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#E79CE4]">
              <span className="text-sm font-bold text-[#8E6F8F]">$</span>
              <input
                type="text"
                inputMode="decimal"
                value={amountDraft}
                onChange={(e) => {
                  setAmountDraft(e.target.value);
                  setFormError(null);
                }}
                placeholder="Monto (ej: 25)"
                aria-label="Monto de la deuda en dólares"
                className="w-full bg-transparent text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:font-normal placeholder:text-[#A491A5] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={60}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Motivo opcional (ej: almuerzo, préstamo)"
              aria-label="Motivo de la deuda"
              className="flex-1 px-3 min-h-[38px] rounded-xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus:border-[#E79CE4] text-xs font-medium text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#A491A5] focus:outline-none"
            />
            <motion.button
              type="submit"
              whileTap={TAP_SCALE}
              transition={SPRING_SNAPPY}
              className="min-h-[38px] px-4 rounded-full bg-[#350D36] hover:bg-[#49144A] text-white dark:bg-[#F5A8F1] dark:hover:bg-[#EE94EA] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
            >
              Guardar
            </motion.button>
          </div>

          <FeedbackBanner
            message={formError}
            role="alert"
            className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
          />
        </form>
      </CollapsiblePanel>

      {pendingDebts.length > 0 && (
        <ul className="divide-y divide-[#F3EAF2] dark:divide-[#2E2434]">
          {pendingDebts.map((debt) => {
            const remaining = roundMoney(Math.max(0, debt.totalAmount - debt.paidAmount));
            const pct =
              debt.totalAmount > 0
                ? Math.min(100, Math.round((debt.paidAmount / debt.totalAmount) * 100))
                : 0;
            const isPaying = payingId === debt.id;
            const isOwe = debt.direction === 'owe';

            return (
              <li key={debt.id} className="py-3 first:pt-1 last:pb-0 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isOwe
                            ? 'bg-[#FCF4EA] dark:bg-[#2F2316] text-[#8C4D16] dark:text-[#F0C086]'
                            : 'bg-[#E8F7F0] dark:bg-[#173629] text-[#1D6B4B] dark:text-[#6EE7B7]'
                        }`}
                      >
                        {isOwe ? 'Debo' : 'Me deben'}
                      </span>
                      <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                        {debt.person}
                      </p>
                    </div>
                    <p className="text-[11px] text-[#836A84] dark:text-[#A38FA4] tabular-nums">
                      {debt.note ? `${debt.note} · ` : ''}
                      {debt.paidAmount > 0
                        ? `Abonado ${formatAmt(debt.paidAmount)} de ${formatAmt(debt.totalAmount)}`
                        : `Total ${formatAmt(debt.totalAmount)}`}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        isOwe
                          ? 'text-[#8C4D16] dark:text-[#F0C086]'
                          : 'text-[#1D6B4B] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {formatAmt(remaining)}
                    </span>
                    <div className="flex items-center justify-end gap-2 mt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPayError(null);
                          if (isPaying) {
                            setPayingId(null);
                          } else {
                            setPayingId(debt.id);
                            setPayAmountDraft(String(remaining));
                            setReflectInBalance(true);
                          }
                        }}
                        className="text-[11px] font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline cursor-pointer"
                      >
                        {isPaying ? 'Cancelar' : 'Abonar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onPayDebt(debt.id, remaining, false)}
                        className="text-[11px] font-semibold text-[#6B546C] dark:text-[#C5B4C6] hover:underline cursor-pointer"
                      >
                        Saldar
                      </button>
                      <motion.button
                        type="button"
                        whileTap={TAP_ICON}
                        onClick={() => onDeleteDebt(debt.id)}
                        aria-label={`Eliminar deuda con ${debt.person}`}
                        className="text-[#9B839C] hover:text-[#8C4D16] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </motion.button>
                    </div>
                  </div>
                </div>

                {debt.paidAmount > 0 && (
                  <div className="h-1.5 w-full rounded-full bg-[#F3ECF3] dark:bg-[#2F2434] overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-[#F0A4EE] to-[#E688E3]"
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.4, ease: EASE_FLUID }}
                    />
                  </div>
                )}

                <CollapsiblePanel open={isPaying}>
                  <form
                    onSubmit={(e) => handleConfirmPayment(debt, e)}
                    className="rounded-2xl bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] p-3 space-y-2"
                    noValidate
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex-1 flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-white dark:bg-[#231B27] border border-[#EDE2EC] dark:border-[#3A2E40]">
                        <span className="text-xs font-bold text-[#8E6F8F]">$</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={payAmountDraft}
                          onChange={(e) => {
                            setPayAmountDraft(e.target.value);
                            setPayError(null);
                          }}
                          aria-label="Monto del abono en dólares"
                          className="w-full bg-transparent text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] focus:outline-none"
                        />
                      </div>
                      <motion.button
                        type="submit"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        className="min-h-[36px] px-3.5 rounded-full bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Registrar abono
                      </motion.button>
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-[#6B546C] dark:text-[#C5B4C6] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reflectInBalance}
                        onChange={(e) => setReflectInBalance(e.target.checked)}
                        className="accent-[#8E388B] rounded"
                      />
                      <span>
                        {isOwe
                          ? 'Descontar también como gasto de mi saldo libre'
                          : 'Sumar también como ingreso a mi saldo libre'}
                      </span>
                    </label>
                    <FeedbackBanner
                      message={payError}
                      role="alert"
                      className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
                    />
                  </form>
                </CollapsiblePanel>
              </li>
            );
          })}
        </ul>
      )}

      {settledDebts.length > 0 && (
        <div className="pt-2 border-t border-[#F3EAF2] dark:border-[#2E2434]">
          <button
            type="button"
            onClick={() => setSettledOpen((o) => !o)}
            aria-expanded={settledOpen}
            className="w-full flex items-center justify-between text-xs font-semibold text-[#836A84] dark:text-[#BBA7BC] cursor-pointer py-0.5"
          >
            <span className="inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-[#1D6B4B] dark:text-[#6EE7B7]" aria-hidden="true" />
              <span>Saldadas ({settledDebts.length})</span>
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                settledOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <CollapsiblePanel open={settledOpen}>
            <ul className="pt-2 space-y-1.5">
              {settledDebts.map((debt) => (
                <li
                  key={debt.id}
                  className="flex items-center justify-between gap-2 text-xs text-[#836A84] dark:text-[#A38FA4]"
                >
                  <span className="truncate line-through">
                    {debt.person} ({formatAmt(debt.totalAmount)})
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteDebt(debt.id)}
                    aria-label={`Borrar deuda saldada con ${debt.person}`}
                    className="p-1 hover:text-[#8C4D16] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </CollapsiblePanel>
        </div>
      )}
    </motion.section>
  );
});
