import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDebtPayment,
  applyExtraIncome,
  applyMonthRollover,
  applyWithdrawFromSavings,
  computeBudgetOverview,
  computeExpenseBreakdown,
  computeMonthRolloverSummary,
  computeMonthlySummaries,
  computeSavingsGoalMetrics,
  computeSavingsProjection,
  convertBsToUsd,
  convertChargedUsdToBaseUsd,
  convertUsdToBs,
  formatBs,
  formatBsRaw,
  formatDateLongEs,
  getFriendlyGreeting,
  isValidDateKey,
  validateExpenseInput,
} from './budget';
import {
  buildBudgetDataIndex,
  normalizeSearchText,
} from './budgetIndex';
import {
  createDemoState,
  createEmptyOnboardingState,
  mergeWidgetExpenses,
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

test('rolls over savings to previousSavings on new month while preserving all past expenses', () => {
  const decState = createDemoState('2026-12-06');
  const summary = computeMonthRolloverSummary(decState, '2027-01');

  assert.equal(summary.previousMonthKey, '2026-12');
  assert.equal(summary.nextMonthKey, '2027-01');
  assert.equal(summary.previousSpent, 34.2);
  assert.equal(summary.previousSavingsTarget, 48);
  assert.equal(summary.previousLeftover, 157.8);
  assert.equal(summary.newPreviousSavingsBase, 348);
  assert.equal(summary.newPreviousSavingsWithLeftover, 505.8);

  const janState = applyMonthRollover(decState, '2027-01', {
    rollLeftoverToSavings: true,
    nextTotalMoney: 240,
    nextSavingsTarget: 48,
  });

  // History stays intact, previousSavings grew, and January starts fresh!
  assert.equal(janState.activeMonth, '2027-01');
  assert.equal(janState.expenses.length, decState.expenses.length);
  assert.equal(janState.previousSavings, 505.8);

  const janOverview = computeBudgetOverview(janState, '2027-01-02');
  assert.equal(janOverview.totalSpent, 0);
  assert.equal(janOverview.freeRemaining, 192);
  assert.equal(janOverview.totalSaved, 553.8);
});

test('adds extra income with optional savings percentage cleanly', () => {
  const base = createDemoState('2026-12-06');
  const withBonus = applyExtraIncome(base, 100, 20);
  assert.equal(withBonus.totalMoney, 340);
  assert.equal(withBonus.savingsTarget, 68);

  const overview = computeBudgetOverview(withBonus, '2026-12-06');
  assert.equal(overview.freeRemaining, 237.8);
  assert.equal(overview.totalSaved, 368);

  const withZeroSave = applyExtraIncome(base, 50, 0);
  assert.equal(withZeroSave.totalMoney, 290);
  assert.equal(withZeroSave.savingsTarget, 48);
});

test('withdraws emergency money from savings into free spendable cleanly', () => {
  const base = createDemoState('2026-12-06');
  // Base has previousSavings=300, savingsTarget=48, freeRemaining=157.8

  // 1) Withdraw $50 (comes strictly from previousSavings)
  const afterSmall = applyWithdrawFromSavings(base, 50);
  assert.equal(afterSmall.previousSavings, 250);
  assert.equal(afterSmall.savingsTarget, 48);
  assert.equal(afterSmall.totalMoney, 290);
  const smallOverview = computeBudgetOverview(afterSmall, '2026-12-06');
  assert.equal(smallOverview.freeRemaining, 207.8);
  assert.equal(smallOverview.totalSaved, 298);

  // 2) Withdraw $320 (drains previousSavings=300 and takes $20 from savingsTarget=48)
  const afterLarge = applyWithdrawFromSavings(base, 320);
  assert.equal(afterLarge.previousSavings, 0);
  assert.equal(afterLarge.savingsTarget, 28);
  assert.equal(afterLarge.totalMoney, 540);
  const largeOverview = computeBudgetOverview(afterLarge, '2026-12-06');
  assert.equal(largeOverview.freeRemaining, 477.8);
  assert.equal(largeOverview.totalSaved, 28);

  // 3) Clamping when trying to withdraw more than totalSaved (348)
  const afterMax = applyWithdrawFromSavings(base, 999);
  assert.equal(afterMax.previousSavings, 0);
  assert.equal(afterMax.savingsTarget, 0);
  const maxOverview = computeBudgetOverview(afterMax, '2026-12-06');
  assert.equal(maxOverview.totalSaved, 0);
  assert.equal(maxOverview.freeRemaining, 505.8);
});

test('converts cross-rate charges (BCV vs Euro vs Binance) accurately against user base rate', () => {
  // User earns at BCV (100 Bs/$), charged $10 at Euro (110 Bs/€) -> pays Bs. 1,100 -> deducts $11 BCV
  const bcvToEuro = convertChargedUsdToBaseUsd(10, 110, 100);
  assert.equal(bcvToEuro.amountBs, 1100);
  assert.equal(bcvToEuro.amountUsdBase, 11);

  // User earns at BCV (100 Bs/$), charged $10 at Binance (130 Bs/USDT) -> pays Bs. 1,300 -> deducts $13 BCV
  const bcvToBinance = convertChargedUsdToBaseUsd(10, 130, 100);
  assert.equal(bcvToBinance.amountBs, 1300);
  assert.equal(bcvToBinance.amountUsdBase, 13);

  // User earns at Binance (130 Bs/USDT), charged $10 at BCV (100 Bs/$) -> pays Bs. 1,000 -> deducts $7.69 USDT
  const binanceToBcv = convertChargedUsdToBaseUsd(10, 100, 130);
  assert.equal(binanceToBcv.amountBs, 1000);
  assert.equal(binanceToBcv.amountUsdBase, 7.69);

  // Direct Bs. payment (Bs. 1,100) deducted against user base BCV (100) keeps Bs. persistent: 20,000 - 1,100 = 18,900
  const deductedUsd = convertBsToUsd(1100, 100);
  assert.equal(deductedUsd, 11);
  assert.equal(convertUsdToBs(200 - deductedUsd, 100), 18900);
});

test('computes real savings goal percentage and surplus when exceeding 100%', () => {
  // Partial progress: $348 of $500 -> 70%, $152 remaining
  const partial = computeSavingsGoalMetrics(348, 500);
  assert.equal(partial.rawPercent, 70);
  assert.equal(partial.barPercent, 70);
  assert.equal(partial.isReached, false);
  assert.equal(partial.surplusAmount, 0);
  assert.equal(partial.surplusPercent, 0);
  assert.equal(partial.remainingAmount, 152);

  // Exceeded goal (tester screenshot case): $1,825 of $500 -> 365%, +265% extra, +$1,325 surplus
  const exceeded = computeSavingsGoalMetrics(1825, 500);
  assert.equal(exceeded.rawPercent, 365);
  assert.equal(exceeded.barPercent, 100);
  assert.equal(exceeded.isReached, true);
  assert.equal(exceeded.surplusAmount, 1325);
  assert.equal(exceeded.surplusPercent, 265);
  assert.equal(exceeded.remainingAmount, 0);
});

test('separates constant recurring expenses before free spendable, supports negative balance, and preserves optional modules on parse', () => {
  const base = createEmptyOnboardingState('2026-12-11');
  // New users start minimal with all optional modules OFF
  assert.equal(base.features?.savingsGoal, false);
  assert.equal(base.features?.recurringExpenses, false);
  assert.equal(base.features?.p2pTracker, false);

  const withRecurring = {
    ...base,
    onboardingComplete: true,
    totalMoney: 500,
    savingsTarget: 70,
    features: {
      savingsGoal: true,
      recurringExpenses: true,
      p2pTracker: true,
      debtsTracker: false,
    },
    recurringExpenses: [
      { id: 'r1', name: 'Alquiler', amount: 120, paidMonths: ['2026-12'] },
      { id: 'r2', name: 'Internet', amount: 30, paidMonths: [] },
    ],
    expenses: [
      {
        id: 'p1',
        date: '2026-12-11',
        time: '11:16',
        description: 'Cambio P2P · Víveres',
        amount: 50,
        isP2P: true,
        p2pReason: 'Víveres',
      },
    ],
  };

  // 500 total - 150 recurring = 350 afterRecurring; 350 - 70 savings = 280 spendable; 280 - 50 spent = 230 free
  const overview = computeBudgetOverview(withRecurring, '2026-12-11');
  assert.equal(overview.recurringTotal, 150);
  assert.equal(overview.recurringPaidTotal, 120);
  assert.equal(overview.recurringPaidCount, 1);
  assert.equal(overview.recurringCount, 2);
  assert.equal(overview.afterRecurringTotal, 350);
  assert.equal(overview.spendableTotal, 280);
  assert.equal(overview.freeRemaining, 230);

  // Overspending produces an honest negative freeRemaining
  const overspent = {
    ...withRecurring,
    expenses: [
      ...withRecurring.expenses,
      { id: 'e2', date: '2026-12-11', time: '18:13', description: 'Pasaje', amount: 500 },
    ],
  };
  const negOverview = computeBudgetOverview(overspent, '2026-12-11');
  assert.equal(negOverview.freeRemaining, -270);

  // Parse preserves P2P metadata and recurring expenses cleanly
  const roundTripped = parseBudgetState(JSON.stringify(withRecurring));
  assert.ok(roundTripped);
  assert.equal(roundTripped?.features?.p2pTracker, true);
  assert.equal(roundTripped?.recurringExpenses?.length, 2);
  assert.equal(roundTripped?.expenses[0].isP2P, true);
  assert.equal(roundTripped?.expenses[0].p2pReason, 'Víveres');

  // Legacy state with a goal but no `features` object auto-enables savingsGoal
  const legacyParsed = parseBudgetState(
    JSON.stringify({
      onboardingComplete: true,
      totalMoney: 200,
      savingsTarget: 40,
      savingsGoalName: 'Teléfono',
      savingsGoalAmount: 500,
      expenses: [],
    })
  );
  assert.equal(legacyParsed?.features?.savingsGoal, true);
  assert.equal(legacyParsed?.features?.recurringExpenses, false);
});

test('projects savings milestones and estimated months to reach a goal cleanly', () => {
  // Saved $348, saving $48/month, goal $500 -> remaining $152 -> ceil(152/48) = 4 months (Apr 2027)
  const proj = computeSavingsProjection(348, 48, 500, '2026-12-11');
  assert.equal(proj.monthsToGoal, 4);
  assert.equal(proj.estimatedMonthLabel, 'abr 2027');
  assert.equal(proj.milestones.length, 3);
  assert.equal(proj.milestones[0].projectedTotal, 492); // 348 + 48*3
  assert.equal(proj.milestones[1].projectedTotal, 636); // 348 + 48*6
  assert.equal(proj.milestones[2].projectedTotal, 924); // 348 + 48*12

  // Already reached goal -> 0 months
  const done = computeSavingsProjection(600, 50, 500, '2026-12-11');
  assert.equal(done.monthsToGoal, 0);
  assert.equal(done.estimatedMonthLabel, null);
});

test('applies partial/full debt payments with clamping and defaults debtsTracker to off', () => {
  const fresh = createEmptyOnboardingState('2026-12-11');
  assert.equal(fresh.features?.debtsTracker, false);
  assert.deepEqual(fresh.debts, []);

  const debt = {
    id: 'd1',
    person: 'Carlos',
    note: 'Almuerzo',
    direction: 'owe' as const,
    totalAmount: 50,
    paidAmount: 0,
    createdDate: '2026-12-11',
  };

  const afterPartial = applyDebtPayment(debt, 20);
  assert.equal(afterPartial.paidAmount, 20);

  const afterOverpay = applyDebtPayment(afterPartial, 99);
  assert.equal(afterOverpay.paidAmount, 50);

  const parsed = parseBudgetState(
    JSON.stringify({
      ...fresh,
      onboardingComplete: true,
      features: { ...fresh.features, debtsTracker: true },
      debts: [afterPartial],
    })
  );
  assert.equal(parsed?.features?.debtsTracker, true);
  assert.equal(parsed?.debts?.length, 1);
  assert.equal(parsed?.debts?.[0].paidAmount, 20);
});

test('indexes expenses by date/month in O(1), strips accents in search, merges widget expenses, and rejects sub-cent inputs', () => {
  const index = buildBudgetDataIndex(
    [
      { id: 'e1', date: '2026-12-10', time: '09:00', description: 'Café con pan', amount: 3.5 },
      { id: 'e2', date: '2026-12-11', time: '14:30', description: 'Pasaje', amount: 2 },
      { id: 'e3', date: '2026-11-28', time: '19:00', description: 'Víveres', amount: 18 },
    ],
    [
      { id: 'i1', date: '2026-12-11', time: '08:00', description: 'Quincena', amount: 120 },
    ]
  );

  assert.equal(index.expensesByDate.get('2026-12-10')?.length, 1);
  assert.equal(index.expensesByMonth.get('2026-12')?.length, 2);
  assert.equal(index.expensesByMonth.get('2026-12')?.[0].id, 'e2');
  assert.equal(index.totalRecordedExpenses, 23.5);
  assert.equal(index.totalRecordedIncomes, 120);
  assert.equal(index.sortedHistory.length, 4);
  assert.equal(index.sortedHistory[0].id, 'e2');
  assert.ok(index.sortedHistory[2].searchKey.includes(normalizeSearchText('cafe')));
  assert.ok(index.sortedHistory[3].searchKey.includes(normalizeSearchText('viveres')));

  // Sub-cent inputs must not pass validation and create $0 expenses
  assert.equal(validateExpenseInput('Pan', '0.004').valid, false);
  assert.equal(validateExpenseInput('Pan', '0.01').valid, true);

  // Resume merge adds external widget expenses without clobbering newer in-memory state
  const current = {
    ...createEmptyOnboardingState('2026-12-11'),
    userName: 'Abel Actualizado',
    zeroSpendDates: ['2026-12-11'],
    expenses: [
      { id: 'e-local', date: '2026-12-10', time: '10:00', description: 'Almuerzo', amount: 6 },
    ],
  };
  const fromStorage = {
    ...createEmptyOnboardingState('2026-12-11'),
    userName: 'Abel Viejo',
    expenses: [
      { id: 'e-local', date: '2026-12-10', time: '10:00', description: 'Almuerzo', amount: 6 },
      { id: 'widget-1', date: '2026-12-11', time: '15:00', description: 'Café widget', amount: 2.5 },
    ],
  };
  const merged = mergeWidgetExpenses(current, fromStorage);
  assert.equal(merged.userName, 'Abel Actualizado');
  assert.equal(merged.expenses.length, 2);
  assert.equal(merged.expenses[1].id, 'widget-1');
  assert.deepEqual(merged.zeroSpendDates, []);
});
