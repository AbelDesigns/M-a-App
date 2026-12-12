import { Expense, IncomeEntry } from '../types/budget';
import { roundMoney } from './budget';

export type IndexedHistoryRow =
  | {
      kind: 'expense';
      id: string;
      date: string;
      time: string;
      searchKey: string;
      item: Expense;
    }
  | {
      kind: 'income';
      id: string;
      date: string;
      time: string;
      searchKey: string;
      item: IncomeEntry;
    };

export interface BudgetDataIndex {
  expensesByDate: Map<string, Expense[]>;
  expensesByMonth: Map<string, Expense[]>;
  sortedHistory: IndexedHistoryRow[];
  totalRecordedExpenses: number;
  totalRecordedIncomes: number;
}

/** Strips diacritics and lowercases text so searches like "cafe" match "Café". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function compareDesc(
  a: { date: string; time: string },
  b: { date: string; time: string }
): number {
  if (a.date !== b.date) return b.date.localeCompare(a.date);
  return b.time.localeCompare(a.time);
}

/**
 * Single O(N) pass indexing expenses by date and YYYY-MM month plus pre-normalized
 * unified history rows so views perform O(1) lookups instead of rescanning on every render.
 */
export function buildBudgetDataIndex(
  expenses: Expense[],
  incomeEntries: IncomeEntry[] = []
): BudgetDataIndex {
  const expensesByDate = new Map<string, Expense[]>();
  const expensesByMonth = new Map<string, Expense[]>();
  const sortedHistory: IndexedHistoryRow[] = [];

  let totalExpensesRaw = 0;
  let totalIncomesRaw = 0;

  for (const exp of expenses) {
    totalExpensesRaw += Math.max(0, exp.amount);

    const byDate = expensesByDate.get(exp.date);
    if (byDate) {
      byDate.push(exp);
    } else {
      expensesByDate.set(exp.date, [exp]);
    }

    const monthKey = exp.date.slice(0, 7);
    const byMonth = expensesByMonth.get(monthKey);
    if (byMonth) {
      byMonth.push(exp);
    } else {
      expensesByMonth.set(monthKey, [exp]);
    }

    const rawSearch = [
      exp.description,
      exp.p2pReason || '',
      exp.isP2P ? 'p2p' : '',
    ].join(' ');

    sortedHistory.push({
      kind: 'expense',
      id: exp.id,
      date: exp.date,
      time: exp.time,
      searchKey: normalizeSearchText(rawSearch),
      item: exp,
    });
  }

  for (const inc of incomeEntries) {
    totalIncomesRaw += Math.max(0, inc.amount);
    sortedHistory.push({
      kind: 'income',
      id: `inc-${inc.id}`,
      date: inc.date,
      time: inc.time,
      searchKey: normalizeSearchText(`${inc.description} ingreso`),
      item: inc,
    });
  }

  for (const list of expensesByMonth.values()) {
    list.sort(compareDesc);
  }
  sortedHistory.sort(compareDesc);

  return {
    expensesByDate,
    expensesByMonth,
    sortedHistory,
    totalRecordedExpenses: roundMoney(totalExpensesRaw),
    totalRecordedIncomes: roundMoney(totalIncomesRaw),
  };
}
