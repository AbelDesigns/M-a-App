import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBudgetOverview,
  computeExpenseBreakdown,
  computeMonthlySummaries,
  convertBsToUsd,
  convertUsdToBs,
  formatBs,
  formatBsRaw,
  formatDateLongEs,
  getFriendlyGreeting,
  isValidDateKey,
  validateExpenseInput,
} from './budget';
import {
  createDemoState,
  createEmptyOnboardingState,
  parseBudgetState,
} from './storage';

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
  assert.equal(convertBsToUsd(935.48, 935.48), 1);
  assert.equal(convertBsToUsd(4677.4, 935.48), 5);
  assert.equal(convertBsToUsd(500, 0), 0);
  assert.ok(formatBsRaw(1080.5).startsWith('Bs. '));
  assert.equal(formatBs(10, 0), null);
  assert.ok(formatBs(10, 54.5)?.startsWith('Bs. '));

  assert.equal(getFriendlyGreeting('Sofía', 9), 'Buenos días, Sofía');
  assert.equal(getFriendlyGreeting('Alex', 15), 'Buenas tardes, Alex');
  assert.equal(getFriendlyGreeting('Luna', 21), 'Buenas noches, Luna');
  assert.equal(getFriendlyGreeting('', 10), 'Buenos días');
});

test('sanitizes corrupted backup JSON, invalid dates, and out-of-bounds savings safely', () => {
  assert.equal(isValidDateKey('2026-12-06'), true);
  assert.equal(isValidDateKey('2026-02-31'), false);
  assert.equal(isValidDateKey('invalid'), false);
  assert.ok(!formatDateLongEs('not-a-date').includes('undefined'));
  assert.ok(!formatDateLongEs('not-a-date').includes('NaN'));

  assert.equal(parseBudgetState('not-json'), null);
  assert.equal(parseBudgetState(JSON.stringify({ totalMoney: -50, expenses: [] })), null);

  const parsed = parseBudgetState(
    JSON.stringify({
      onboardingComplete: true,
      totalMoney: 200,
      savingsTarget: 999,
      previousSavings: -10,
      expenses: [
        { id: 'ok', date: '2026-12-06', time: '09:00', description: 'Café', amount: 3.5 },
        { id: 'bad-date', date: 'bad', time: '09:00', description: 'X', amount: 5 },
        { id: 'bad-amt', date: '2026-12-06', time: '09:00', description: 'Y', amount: -2 },
      ],
      zeroSpendDates: ['2026-12-05', 'not-a-date'],
    })
  );

  assert.ok(parsed);
  assert.equal(parsed?.savingsTarget, 200);
  assert.equal(parsed?.previousSavings, 0);
  assert.equal(parsed?.expenses.length, 1);
  assert.equal(parsed?.expenses[0].id, 'ok');
  assert.deepEqual(parsed?.zeroSpendDates, ['2026-12-05']);
});
