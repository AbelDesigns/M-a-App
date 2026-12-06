import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBudgetOverview,
  computeExpenseBreakdown,
  computeMonthlySummaries,
  convertUsdToBs,
  formatBs,
  getFriendlyGreeting,
  validateExpenseInput,
} from './budget';
import { createDemoState, createEmptyOnboardingState } from './storage';

test('fresh onboarding starts clean with zero previous savings and zero expenses', () => {
  const fresh = createEmptyOnboardingState();
  assert.equal(fresh.onboardingComplete, false);
  assert.equal(fresh.tourCompleted, false);
  assert.equal(fresh.previousSavings, 0);
  assert.equal(fresh.exchangeRate, 0);
  assert.deepEqual(fresh.expenses, []);
});

test('computes free remaining, accumulated totalSaved (previous + current), monthly summaries, and grouped expense breakdown', () => {
  const today = '2026-12-06';
  const state = createDemoState(today);
  const overview = computeBudgetOverview(state, today);

  assert.equal(overview.totalMoney, 240);
  assert.equal(overview.savingsTarget, 48);
  assert.equal(overview.previousSavings, 300);
  assert.equal(overview.totalSaved, 348);
  assert.equal(overview.spendableTotal, 192);
  assert.equal(overview.totalSpent, 34.2);
  assert.equal(overview.spentLast7Days, 34.2);
  assert.equal(overview.freeRemaining, 157.8);
  assert.equal(overview.spentToday, 3.5);
  assert.equal(overview.zeroSpendDaysCount, 1);
  assert.equal(overview.recentDays.length, 7);
  assert.equal(overview.recentMonths.length, 6);

  const dec = overview.recentMonths[overview.recentMonths.length - 1];
  assert.equal(dec.monthKey, '2026-12');
  assert.equal(dec.labelShort, 'Dic');
  assert.equal(dec.isCurrentMonth, true);
  assert.equal(dec.spent, 34.2);

  const breakdown = computeExpenseBreakdown(state.expenses);
  assert.equal(breakdown[0].name, 'Mercado básico');
  assert.equal(breakdown[0].spent, 11.5);
  const pasaje = breakdown.find((b) => b.name === 'Pasaje');
  assert.ok(pasaje);
  assert.equal(pasaje.spent, 4);
  assert.equal(pasaje.count, 2);
});

test('aggregates monthly summaries across multiple months and rolls extra slices into Otros gastos', () => {
  const expenses = [
    { id: '1', date: '2026-10-15', time: '10:00', description: 'Zapatos', amount: 40 },
    { id: '2', date: '2026-12-01', time: '10:00', description: 'Café', amount: 10 },
    { id: '3', date: '2026-12-02', time: '11:00', description: 'café', amount: 5 },
    { id: '4', date: '2026-12-03', time: '12:00', description: 'Pan', amount: 8 },
    { id: '5', date: '2026-12-04', time: '13:00', description: 'Agua', amount: 4 },
    { id: '6', date: '2026-12-05', time: '14:00', description: 'Pasaje', amount: 3 },
  ];
  const months = computeMonthlySummaries(expenses, '2026-12-06', 6);
  const oct = months.find((m) => m.monthKey === '2026-10');
  const dec = months.find((m) => m.monthKey === '2026-12');
  assert.ok(oct && dec);
  assert.equal(oct.spent, 40);
  assert.equal(dec.spent, 30);

  const breakdown = computeExpenseBreakdown(expenses, 4);
  assert.equal(breakdown.length, 4);
  assert.equal(breakdown[0].name, 'Zapatos');
  assert.equal(breakdown[1].name, 'Café');
  assert.equal(breakdown[1].spent, 15);
  assert.equal(breakdown[3].name, 'Otros gastos');
  assert.equal(breakdown[3].spent, 7);
});

test('validates simple expense inputs cleanly', () => {
  assert.equal(validateExpenseInput('', '10').valid, false);
  assert.equal(validateExpenseInput('Pan', '0').valid, false);
  assert.equal(validateExpenseInput('Pan', '-5').valid, false);
  assert.equal(validateExpenseInput('Pan', '3.5').valid, true);
  assert.equal(validateExpenseInput('Pan', '3,5').valid, true);
});

test('converts dollars to bolivares only when exchange rate is active and formats personal greetings', () => {
  assert.equal(convertUsdToBs(10, 54.5), 545);
  assert.equal(convertUsdToBs(10, 0), 0);
  assert.equal(formatBs(10, 0), null);
  assert.ok(formatBs(10, 54.5)?.startsWith('Bs. '));

  assert.equal(getFriendlyGreeting('Sofía', 9), 'Buenos días, Sofía');
  assert.equal(getFriendlyGreeting('Alex', 15), 'Buenas tardes, Alex');
  assert.equal(getFriendlyGreeting('Luna', 21), 'Buenas noches, Luna');
  assert.equal(getFriendlyGreeting('', 10), 'Buenos días');
});
