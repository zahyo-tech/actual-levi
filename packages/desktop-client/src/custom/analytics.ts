// Pure TypeScript personal-finance analytics powering Custom Insights widgets.
// Operates on Actual Budget's integer-cent transaction convention (e.g. -1599 = -$15.99).

export interface SimpleTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // integer cents (negative = outflow, positive = inflow)
  payeeName: string | null;
  categoryName: string | null;
  accountOffbudget?: number | boolean | null;
}

export interface RecurringCharge {
  payee: string;
  monthlyCents: number;
  annualCents: number;
  monthsDetected: number;
  latestDate: string;
  overAlertThreshold: boolean;
}

export interface SubscriptionRadarSummary {
  items: RecurringCharge[];
  totalMonthlyCents: number;
  totalAnnualCents: number;
}

export interface RunwayAndSavingsSummary {
  liquidBalanceCents: number;
  avgMonthlySpendCents: number;
  avgMonthlyIncomeCents: number;
  netMonthlySavingsCents: number;
  savingsRatePct: number | null;
  runwayMonths: number | null;
  monthsMeasured: number;
  status: 'healthy' | 'watch' | 'critical' | 'empty';
}

export interface CategorySpendItem {
  categoryName: string;
  totalCents: number;
  monthlyAvgCents: number;
  sharePct: number;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: string | null | undefined): boolean {
  return typeof value === 'string' && HEX_COLOR_RE.test(value);
}

export function formatCurrencyCents(
  cents: number,
  currencySymbol = '$',
): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  const sign = safe < 0 ? '-' : '';
  const absDollars = Math.abs(safe) / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: absDollars >= 1000 ? 0 : 2,
    maximumFractionDigits: absDollars >= 1000 ? 0 : 2,
  }).format(absDollars);
  return `${sign}${currencySymbol}${formatted}`;
}

function yearMonthOf(dateStr: string): string | null {
  if (typeof dateStr !== 'string' || dateStr.length < 7) return null;
  const ym = dateStr.slice(0, 7);
  return /^\d{4}-\d{2}$/.test(ym) ? ym : null;
}

function normalizePayee(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isTransferLike(tx: SimpleTransaction): boolean {
  const payee = (tx.payeeName ?? '').toLowerCase();
  const cat = (tx.categoryName ?? '').toLowerCase();
  return (
    payee.startsWith('transfer') ||
    payee.includes('starting balance') ||
    cat.includes('transfer')
  );
}

/**
 * Detects likely recurring monthly subscriptions by finding non-transfer outflows
 * to the same payee across >= 2 distinct calendar months with consistent monthly amounts.
 */
export function detectRecurringSubscriptions(
  transactions: ReadonlyArray<SimpleTransaction>,
  options: { alertThresholdUsd?: number; maxItems?: number } = {},
): SubscriptionRadarSummary {
  const alertThresholdCents = Math.max(
    0,
    Math.round((options.alertThresholdUsd ?? 20) * 100),
  );
  const maxItems = options.maxItems ?? 8;

  const byPayee = new Map<
    string,
    {
      displayName: string;
      monthlyTotals: Map<string, number>;
      latestDate: string;
    }
  >();

  for (const tx of transactions) {
    if (tx.accountOffbudget) continue;
    if (typeof tx.amount !== 'number' || tx.amount >= 0) continue;
    if (!tx.payeeName || !tx.payeeName.trim()) continue;
    if (isTransferLike(tx)) continue;
    const ym = yearMonthOf(tx.date);
    if (!ym) continue;

    const key = normalizePayee(tx.payeeName);
    let bucket = byPayee.get(key);
    if (!bucket) {
      bucket = {
        displayName: tx.payeeName.trim(),
        monthlyTotals: new Map(),
        latestDate: tx.date,
      };
      byPayee.set(key, bucket);
    }
    bucket.monthlyTotals.set(
      ym,
      (bucket.monthlyTotals.get(ym) ?? 0) + Math.abs(tx.amount),
    );
    if (tx.date > bucket.latestDate) {
      bucket.latestDate = tx.date;
    }
  }

  const detected: RecurringCharge[] = [];
  for (const bucket of byPayee.values()) {
    const amounts = [...bucket.monthlyTotals.values()].sort((a, b) => a - b);
    if (amounts.length < 2) continue;

    const median = amounts[Math.floor(amounts.length / 2)]!;
    const min = amounts[0]!;
    const max = amounts[amounts.length - 1]!;
    const spread = max - min;
    // Allow modest price/tax drift (<= 25% of median or <= $5.00), excluding irregular groceries/shopping.
    if (median < 100) continue;
    if (spread > Math.max(500, Math.round(median * 0.25))) continue;

    const avgMonthly = Math.round(
      amounts.reduce((acc, v) => acc + v, 0) / amounts.length,
    );
    detected.push({
      payee: bucket.displayName,
      monthlyCents: avgMonthly,
      annualCents: avgMonthly * 12,
      monthsDetected: amounts.length,
      latestDate: bucket.latestDate,
      overAlertThreshold: avgMonthly >= alertThresholdCents,
    });
  }

  detected.sort((a, b) => b.monthlyCents - a.monthlyCents);
  const totalMonthlyCents = detected.reduce(
    (sum, item) => sum + item.monthlyCents,
    0,
  );

  return {
    items: detected.slice(0, maxItems),
    totalMonthlyCents,
    totalAnnualCents: totalMonthlyCents * 12,
  };
}

/**
 * Computes trailing-3-month average spend, income, savings rate, and liquid runway months.
 */
export function computeRunwayAndSavings(
  transactions: ReadonlyArray<SimpleTransaction>,
  liquidBalanceCents: number,
  options: { targetRunwayMonths?: number; trailingMonths?: number } = {},
): RunwayAndSavingsSummary {
  const targetRunway = Math.max(1, options.targetRunwayMonths ?? 12);
  const trailingMonths = Math.max(1, options.trailingMonths ?? 3);

  const byMonth = new Map<string, { spend: number; income: number }>();
  for (const tx of transactions) {
    if (tx.accountOffbudget) continue;
    if (typeof tx.amount !== 'number' || tx.amount === 0) continue;
    if (isTransferLike(tx)) continue;
    const ym = yearMonthOf(tx.date);
    if (!ym) continue;

    const row = byMonth.get(ym) ?? { spend: 0, income: 0 };
    if (tx.amount < 0) row.spend += Math.abs(tx.amount);
    else row.income += tx.amount;
    byMonth.set(ym, row);
  }

  const recentMonths = [...byMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, trailingMonths);

  if (recentMonths.length === 0) {
    return {
      liquidBalanceCents,
      avgMonthlySpendCents: 0,
      avgMonthlyIncomeCents: 0,
      netMonthlySavingsCents: 0,
      savingsRatePct: null,
      runwayMonths: null,
      monthsMeasured: 0,
      status: 'empty',
    };
  }

  const totalSpend = recentMonths.reduce((acc, [, m]) => acc + m.spend, 0);
  const totalIncome = recentMonths.reduce((acc, [, m]) => acc + m.income, 0);
  const avgMonthlySpendCents = Math.round(totalSpend / recentMonths.length);
  const avgMonthlyIncomeCents = Math.round(totalIncome / recentMonths.length);
  const netMonthlySavingsCents = avgMonthlyIncomeCents - avgMonthlySpendCents;
  const savingsRatePct =
    avgMonthlyIncomeCents > 0
      ? Math.round((netMonthlySavingsCents / avgMonthlyIncomeCents) * 1000) / 10
      : null;

  const runwayMonths =
    avgMonthlySpendCents > 0
      ? Math.max(
          0,
          Math.round((liquidBalanceCents / avgMonthlySpendCents) * 10) / 10,
        )
      : null;

  let status: RunwayAndSavingsSummary['status'] = 'healthy';
  if (runwayMonths === null) {
    status = 'empty';
  } else if (runwayMonths < targetRunway * 0.5) {
    status = 'critical';
  } else if (runwayMonths < targetRunway) {
    status = 'watch';
  }

  return {
    liquidBalanceCents,
    avgMonthlySpendCents,
    avgMonthlyIncomeCents,
    netMonthlySavingsCents,
    savingsRatePct,
    runwayMonths,
    monthsMeasured: recentMonths.length,
    status,
  };
}

/**
 * Summarizes top non-transfer spending categories across recent months.
 */
export function summarizeTopCategories(
  transactions: ReadonlyArray<SimpleTransaction>,
  limit = 5,
): CategorySpendItem[] {
  const totals = new Map<string, number>();
  const months = new Set<string>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.accountOffbudget) continue;
    if (typeof tx.amount !== 'number' || tx.amount >= 0) continue;
    if (isTransferLike(tx)) continue;
    const ym = yearMonthOf(tx.date);
    if (ym) months.add(ym);
    const cat = tx.categoryName?.trim() || 'Uncategorized';
    const spend = Math.abs(tx.amount);
    totals.set(cat, (totals.get(cat) ?? 0) + spend);
    grandTotal += spend;
  }

  if (grandTotal === 0) return [];
  const monthCount = Math.max(1, months.size);

  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([categoryName, totalCents]) => ({
      categoryName,
      totalCents,
      monthlyAvgCents: Math.round(totalCents / monthCount),
      sharePct: Math.round((totalCents / grandTotal) * 1000) / 10,
    }));
}
