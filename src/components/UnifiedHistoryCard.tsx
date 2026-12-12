import React, { startTransition, useDeferredValue, useMemo, useRef, useState } from 'react';
import { Check, Download, Pencil, Search, Trash2, Upload } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import miaOopsImg from '../illustrations/mia-oops.png';
import { BudgetState, Expense } from '../types/budget';
import { formatDateShortEs, formatMoney } from '../utils/budget';
import { BudgetDataIndex, normalizeSearchText } from '../utils/budgetIndex';
import { exportBudgetBackup, parseBudgetState } from '../utils/storage';
import {
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  maskAmountText,
  staggerItemVariants,
  usePrivacyMode,
} from './MotionPrimitives';

type HistoryFilterMode = 'all' | 'expenses' | 'incomes';

const HISTORY_PAGE_SIZE = 30;
const FILTER_TABS: readonly { id: HistoryFilterMode; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'expenses', label: 'Egresos' },
  { id: 'incomes', label: 'Ingresos' },
];

interface UnifiedHistoryCardProps {
  state: BudgetState;
  todayDate: string;
  dataIndex: BudgetDataIndex;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  onDeleteIncomeEntry: (incomeId: string) => void;
  onImportState: (imported: BudgetState) => void;
}

export const UnifiedHistoryCard: React.FC<UnifiedHistoryCardProps> = React.memo(({
  state,
  todayDate,
  dataIndex,
  onEditExpense,
  onDeleteExpense,
  onDeleteIncomeEntry,
  onImportState,
}) => {
  const isPrivate = usePrivacyMode();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterMode>('all');
  const [visibleCount, setVisibleCount] = useState(HISTORY_PAGE_SIZE);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const filteredHistory = useMemo(() => {
    const q = normalizeSearchText(deferredQuery);
    return dataIndex.sortedHistory.filter((row) => {
      if (historyFilter === 'expenses' && row.kind !== 'expense') return false;
      if (historyFilter === 'incomes' && row.kind !== 'income') return false;
      if (!q) return true;
      return row.searchKey.includes(q);
    });
  }, [dataIndex.sortedHistory, deferredQuery, historyFilter]);

  const visibleRows = useMemo(
    () => filteredHistory.slice(0, visibleCount),
    [filteredHistory, visibleCount]
  );

  const handleExportJson = () => {
    setBackupError(null);
    void exportBudgetBackup(state, todayDate)
      .then((mode) => {
        setBackupMessage(
          mode === 'shared'
            ? 'Copia lista para guardar o compartir.'
            : 'Copia (.json) descargada.'
        );
        window.setTimeout(() => setBackupMessage(null), 2600);
      })
      .catch(() => {
        setBackupError('No se pudo exportar la copia en este momento.');
      });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBudgetState(text);
      if (!parsed) {
        setBackupError('Ese archivo no parece ser una copia válida de Mía.');
        return;
      }
      setBackupError(null);
      onImportState(parsed);
      setBackupMessage('Copia restaurada correctamente.');
      window.setTimeout(() => setBackupMessage(null), 2600);
    } catch {
      setBackupError('No se pudo leer el archivo seleccionado.');
    }
  };

  return (
    <motion.section
      variants={staggerItemVariants}
      aria-labelledby="history-heading"
      className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-4 transition-colors duration-300"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2
          id="history-heading"
          className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]"
        >
          Historial
        </h2>
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
            aria-hidden="true"
          />
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={TAP_SCALE}
            transition={SPRING_SNAPPY}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-full border border-[#EFE4EE] dark:border-[#3A2E40] hover:bg-[#FAF6F9] dark:hover:bg-[#2A212F] text-xs font-semibold text-[#59345A] dark:text-[#E2CDE3] cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restaurar</span>
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={TAP_SCALE}
            transition={SPRING_SNAPPY}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-full bg-[#FAF0FA] hover:bg-[#F5E0F5] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-xs font-semibold text-[#59345A] dark:text-[#E2CDE3] cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Copia (.json)</span>
          </motion.button>
        </div>
      </div>

      <FeedbackBanner
        message={backupError}
        role="alert"
        className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-3.5 py-2.5"
      />

      <FeedbackBanner
        message={backupMessage}
        role="status"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE]"
      >
        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{backupMessage}</span>
      </FeedbackBanner>

      <div className="space-y-2.5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#9B839C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="history-search-input" className="sr-only">
            Buscar movimiento
          </label>
          <input
            id="history-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(HISTORY_PAGE_SIZE);
            }}
            placeholder="Buscar ingreso o gasto..."
            className="w-full min-h-[42px] pl-10 pr-4 rounded-full bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus:border-[#E79CE4] dark:focus:border-[#B66AB4] text-sm text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5] transition-colors"
          />
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div
            role="group"
            aria-label="Filtrar historial por tipo"
            className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#FAF0FA] dark:bg-[#2D2232]"
          >
            {FILTER_TABS.map((tab) => {
              const active = historyFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    startTransition(() => {
                      setHistoryFilter(tab.id);
                      setVisibleCount(HISTORY_PAGE_SIZE);
                    })
                  }
                  aria-pressed={active}
                  className={`min-h-[28px] px-3 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                      : 'text-[#6B546C] dark:text-[#C5B4C6]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] font-semibold tabular-nums flex items-center gap-2">
            {dataIndex.totalRecordedIncomes > 0 && (
              <span className="text-[#1D6B4B] dark:text-[#6EE7B7]">
                +{maskAmountText(formatMoney(dataIndex.totalRecordedIncomes), isPrivate)}
              </span>
            )}
            <span className="text-[#6B546C] dark:text-[#C5B4C6]">
              -{maskAmountText(formatMoney(dataIndex.totalRecordedExpenses), isPrivate)}
            </span>
          </div>
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="py-4 text-center space-y-2">
          <motion.img
            src={miaOopsImg}
            alt=""
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.88, rotate: -6 }}
            animate={{ opacity: 1, scale: 1, rotate: [0, -5, 3, 0] }}
            transition={{
              opacity: { duration: 0.2 },
              scale: SPRING_SNAPPY,
              rotate: { duration: 0.6, ease: 'easeInOut' },
            }}
            className="w-16 h-16 object-contain mx-auto select-none pointer-events-none"
          />
          <p className="text-sm text-[#7A617B] dark:text-[#BBA7BC]">
            {historyFilter === 'incomes'
              ? 'Aún no hay ingresos registrados en el historial.'
              : 'No hay movimientos que coincidan.'}
          </p>
        </div>
      ) : (
        <>
          <ul
            data-testid="history-expense-list"
            className="divide-y divide-[#F3EAF2] dark:divide-[#2E2434]"
          >
            <AnimatePresence initial={false}>
              {visibleRows.map((entry) => {
                if (entry.kind === 'income') {
                  const inc = entry.item;
                  return (
                    <motion.li
                      key={entry.id}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.18, ease: EASE_FLUID },
                      }}
                      exit={{
                        opacity: 0,
                        x: 18,
                        height: 0,
                        paddingTop: 0,
                        paddingBottom: 0,
                        transition: { duration: 0.16, ease: EASE_FLUID },
                      }}
                      className="py-2.5 flex items-center justify-between gap-3 overflow-hidden"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-full bg-[#E8F7F0] dark:bg-[#173629] text-[10px] font-bold text-[#1D6B4B] dark:text-[#6EE7B7] shrink-0">
                            Ingreso
                          </span>
                          <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                            {inc.description}
                          </p>
                        </div>
                        <p className="text-xs text-[#836A84] dark:text-[#A38FA4] tabular-nums">
                          {formatDateShortEs(inc.date)} · {inc.time}
                          {inc.savedAmount && inc.savedAmount > 0
                            ? ` · Ahorro ${maskAmountText(formatMoney(inc.savedAmount), isPrivate)}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-sm font-bold tabular-nums text-[#1D6B4B] dark:text-[#6EE7B7]">
                          +{maskAmountText(formatMoney(inc.amount), isPrivate)}
                        </span>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.08 }}
                          whileTap={TAP_ICON}
                          transition={SPRING_SNAPPY}
                          onClick={() => onDeleteIncomeEntry(inc.id)}
                          aria-label={`Eliminar ingreso ${inc.description}`}
                          className="w-8 h-8 rounded-full text-[#9B839C] hover:text-[#8C4D16] hover:bg-[#FAF1F9] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </motion.button>
                      </div>
                    </motion.li>
                  );
                }

                const exp = entry.item;
                return (
                  <motion.li
                    key={entry.id}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.18, ease: EASE_FLUID },
                    }}
                    exit={{
                      opacity: 0,
                      x: 18,
                      height: 0,
                      paddingTop: 0,
                      paddingBottom: 0,
                      transition: { duration: 0.16, ease: EASE_FLUID },
                    }}
                    className="py-2.5 flex items-center justify-between gap-3 overflow-hidden"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {exp.isP2P && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FCE8FB] dark:bg-[#3A2240] text-[10px] font-bold text-[#8E388B] dark:text-[#F5A8F1] shrink-0">
                            P2P
                          </span>
                        )}
                        <p className="text-sm font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                          {exp.isP2P && exp.p2pReason
                            ? `Cambio P2P · ${exp.p2pReason}`
                            : exp.description}
                        </p>
                      </div>
                      <p className="text-xs text-[#836A84] dark:text-[#A38FA4]">
                        {formatDateShortEs(exp.date)} · {exp.time}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className="text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] mr-1">
                        -{maskAmountText(formatMoney(exp.amount), isPrivate)}
                      </span>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={TAP_ICON}
                        transition={SPRING_SNAPPY}
                        onClick={() => onEditExpense(exp)}
                        aria-label={`Editar gasto ${exp.description}`}
                        className="w-8 h-8 rounded-full text-[#9B839C] hover:text-[#6B336A] hover:bg-[#FAF1F9] dark:hover:text-[#F5A8F1] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={TAP_ICON}
                        transition={SPRING_SNAPPY}
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={`Eliminar gasto ${exp.description}`}
                        className="w-8 h-8 rounded-full text-[#9B839C] hover:text-[#8C4D16] hover:bg-[#FAF1F9] dark:hover:bg-[#2D2332] inline-flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </motion.button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>

          {filteredHistory.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + HISTORY_PAGE_SIZE)}
              className="w-full min-h-[40px] rounded-full bg-[#FAF0FA] hover:bg-[#F5E0F5] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-xs font-bold text-[#6B336A] dark:text-[#F2A8EE] cursor-pointer transition-colors"
            >
              Ver más ({filteredHistory.length - visibleCount} restantes)
            </button>
          )}
        </>
      )}
    </motion.section>
  );
});
