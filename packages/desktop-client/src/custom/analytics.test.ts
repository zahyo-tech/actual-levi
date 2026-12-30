import assert from 'node:assert/strict';
import test from 'node:test';

import {
  computeRunwayAndSavings,
  detectRecurringSubscriptions,
  formatCurrencyCents,
  isValidHexColor,
  summarizeTopCategories,
  type SimpleTransaction,
} from './analytics.ts';
import { BRAND_CONFIG } from './brand.ts';

test('BRAND_CONFIG satisfies safe customization invariants', () => {
  assert.ok(BRAND_CONFIG.appName.trim().length > 0, 'appName must be non-empty');
  assert.ok(BRAND_CONFIG.tagline.trim().length > 0, 'tagline must be non-empty');
  if (BRAND_CONFIG.accentColor !== null) {
    assert.ok(
      isValidHexColor(BRAND_CONFIG.accentColor),
      `accentColor "${BRAND_CONFIG.accentColor}" must be a #RRGGBB hex color`,
    );
  }
  assert.ok(
    Number.isFinite(BRAND_CONFIG.targets.runwayMonths) &&
      BRAND_CONFIG.targets.runwayMonths > 0,
    'targets.runwayMonths must be positive',
  );
  assert.ok(
    Number.isFinite(BRAND_CONFIG.targets.savingsRatePct) &&
      BRAND_CONFIG.targets.savingsRatePct >= 0 &&
      BRAND_CONFIG.targets.savingsRatePct <= 100,
    'targets.savingsRatePct must be between 0 and 100',
  );
  assert.ok(
    Number.isFinite(BRAND_CONFIG.targets.subscriptionAlertMonthlyUsd) &&
      BRAND_CONFIG.targets.subscriptionAlertMonthlyUsd >= 0,
    'targets.subscriptionAlertMonthlyUsd must be non-negative',
  );
});

test('detectRecurringSubscriptions finds steady monthly charges and ignores irregular spend or transfers', () => {
  const txs: SimpleTransaction[] = [
    { id: '1', date: '2026-10-05', amount: -2000, payeeName: 'OpenAI', categoryName: 'Software' },
    { id: '2', date: '2026-11-05', amount: -2000, payeeName: 'OpenAI', categoryName: 'Software' },
    { id: '3', date: '2026-12-05', amount: -2000, payeeName: 'OpenAI', categoryName: 'Software' },
    { id: '4', date: '2026-11-12', amount: -1199, payeeName: 'Spotify', categoryName: 'Entertainment' },
    { id: '5', date: '2026-12-12', amount: -1199, payeeName: 'Spotify', categoryName: 'Entertainment' },
    // Irregular grocery spend should NOT be flagged as a subscription
    { id: '6', date: '2026-11-03', amount: -4200, payeeName: 'Trader Joes', categoryName: 'Groceries' },
    { id: '7', date: '2026-12-03', amount: -19500, payeeName: 'Trader Joes', categoryName: 'Groceries' },
    // Transfer should be ignored
    { id: '8', date: '2026-11-01', amount: -100000, payeeName: 'Transfer: Savings', categoryName: null },
    { id: '9', date: '2026-12-01', amount: -100000, payeeName: 'Transfer: Savings', categoryName: null },
  ];

  const summary = detectRecurringSubscriptions(txs, { alertThresholdUsd: 15 });
  assert.equal(summary.items.length, 2);
  assert.equal(summary.items[0]!.payee, 'OpenAI');
  assert.equal(summary.items[0]!.overAlertThreshold, true);
  assert.equal(summary.items[1]!.payee, 'Spotify');
  assert.equal(summary.items[1]!.overAlertThreshold, false);
  assert.equal(summary.totalMonthlyCents, 3199);
  assert.equal(summary.totalAnnualCents, 3199 * 12);
});

test('computeRunwayAndSavings calculates runway months, savings rate, and health status', () => {
  const txs: SimpleTransaction[] = [
    { id: 'i1', date: '2026-10-01', amount: 800000, payeeName: 'Payroll', categoryName: 'Income' },
    { id: 'e1', date: '2026-10-10', amount: -400000, payeeName: 'Rent & Food', categoryName: 'Living' },
    { id: 'i2', date: '2026-11-01', amount: 800000, payeeName: 'Payroll', categoryName: 'Income' },
    { id: 'e2', date: '2026-11-10', amount: -400000, payeeName: 'Rent & Food', categoryName: 'Living' },
  ];

  const healthy = computeRunwayAndSavings(txs, 6000000, { targetRunwayMonths: 12 });
  assert.equal(healthy.avgMonthlySpendCents, 400000);
  assert.equal(healthy.avgMonthlyIncomeCents, 800000);
  assert.equal(healthy.savingsRatePct, 50);
  assert.equal(healthy.runwayMonths, 15);
  assert.equal(healthy.status, 'healthy');

  const critical = computeRunwayAndSavings(txs, 1200000, { targetRunwayMonths: 12 });
  assert.equal(critical.runwayMonths, 3);
  assert.equal(critical.status, 'critical');
});

test('summarizeTopCategories and formatCurrencyCents work cleanly', () => {
  const txs: SimpleTransaction[] = [
    { id: 'c1', date: '2026-12-01', amount: -250000, payeeName: 'Landlord', categoryName: 'Housing' },
    { id: 'c2', date: '2026-12-04', amount: -50000, payeeName: 'Market', categoryName: 'Groceries' },
  ];
  const top = summarizeTopCategories(txs);
  assert.equal(top[0]!.categoryName, 'Housing');
  assert.equal(top[0]!.sharePct, 83.3);
  assert.equal(formatCurrencyCents(250000), '$2,500');
  assert.equal(formatCurrencyCents(1999), '$19.99');
});
