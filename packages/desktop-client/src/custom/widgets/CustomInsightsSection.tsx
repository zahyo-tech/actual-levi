import React, { useEffect, useMemo, useState } from 'react';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';

import { aqlQuery } from '#queries/aqlQuery';

import {
  computeRunwayAndSavings,
  detectRecurringSubscriptions,
  formatCurrencyCents,
  type SimpleTransaction,
} from '../analytics';
import { BRAND_CONFIG } from '../brand';

import { EXTRA_CUSTOM_WIDGETS } from './registry';

const cardBaseStyle = {
  backgroundColor: theme.tableBackground,
  borderRadius: 8,
  border: `1px solid ${theme.tableBorder}`,
  padding: '16px 18px',
  display: 'flex',
  flexDirection: 'column' as const,
  gap: 10,
  minWidth: 0,
};

export function CustomInsightsSection() {
  const [transactions, setTransactions] = useState<SimpleTransaction[]>([]);
  const [liquidBalanceCents, setLiquidBalanceCents] = useState<number>(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const sixMonthsAgo = monthUtils.subDays(monthUtils.currentDay(), 180);
        const [txRes, balRes] = await Promise.all([
          aqlQuery(
            q('transactions')
              .filter({
                date: { $gte: sixMonthsAgo },
                transfer_id: null,
                is_parent: false,
                'account.offbudget': false,
              })
              .select([
                'id',
                'date',
                'amount',
                { payeeName: 'payee.name' },
                { categoryName: 'category.name' },
                { accountOffbudget: 'account.offbudget' },
              ])
              .limit(2000),
          ),
          aqlQuery(
            q('transactions')
              .filter({
                'account.offbudget': false,
                'account.closed': false,
              })
              .calculate({ $sum: '$amount' }),
          ),
        ]);

        if (!active) return;
        const rows = Array.isArray(txRes?.data)
          ? (txRes.data as SimpleTransaction[])
          : [];
        const bal = typeof balRes?.data === 'number' ? balRes.data : 0;
        setTransactions(rows);
        setLiquidBalanceCents(bal);
      } catch {
        // Never disrupt Actual's core Reports dashboard if a budget isn't loaded yet.
      } finally {
        if (active) setLoaded(true);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const fmt = useMemo(
    () => (cents: number) =>
      formatCurrencyCents(cents, BRAND_CONFIG.currencySymbol),
    [],
  );

  const runway = useMemo(
    () =>
      computeRunwayAndSavings(transactions, liquidBalanceCents, {
        targetRunwayMonths: BRAND_CONFIG.targets.runwayMonths,
      }),
    [transactions, liquidBalanceCents],
  );

  const radar = useMemo(
    () =>
      detectRecurringSubscriptions(transactions, {
        alertThresholdUsd: BRAND_CONFIG.targets.subscriptionAlertMonthlyUsd,
        maxItems: 5,
      }),
    [transactions],
  );

  if (!loaded) return null;

  const statusColor =
    runway.status === 'healthy'
      ? theme.noticeTextLight
      : runway.status === 'critical'
        ? theme.errorText
        : theme.warningText;

  return (
    <View
      data-testid="levi-custom-insights"
      style={{
        margin: '0 15px 14px 15px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
        gap: 14,
      }}
    >
      <View style={cardBaseStyle}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'baseline',
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: theme.pageTextSubdued,
            }}
          >
            Personal Runway & Savings
          </Text>
          <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
            Target: {BRAND_CONFIG.targets.runwayMonths} mo
          </Text>
        </View>

        {runway.status === 'empty' ? (
          <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
            Add or import transactions to see your runway and savings rate.
          </Text>
        ) : (
          <>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <Text
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: statusColor,
                }}
              >
                {runway.runwayMonths !== null
                  ? `${runway.runwayMonths} mo`
                  : '—'}
              </Text>
              <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
                {fmt(runway.liquidBalanceCents)} liquid cash ·{' '}
                {fmt(runway.avgMonthlySpendCents)}/mo avg spend
              </Text>
            </View>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                borderTop: `1px solid ${theme.tableBorder}`,
                paddingTop: 8,
                fontSize: 12,
                color: theme.pageTextLight,
              }}
            >
              <Text>
                Savings rate:{' '}
                <strong style={{ color: theme.pageText }}>
                  {runway.savingsRatePct !== null
                    ? `${runway.savingsRatePct}%`
                    : '—'}
                </strong>{' '}
                (goal {BRAND_CONFIG.targets.savingsRatePct}%)
              </Text>
              <Text>{runway.monthsMeasured}-mo avg</Text>
            </View>
          </>
        )}
      </View>

      <View style={cardBaseStyle}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'baseline',
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: theme.pageTextSubdued,
            }}
          >
            Subscription Radar
          </Text>
          <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
            {radar.items.length > 0
              ? `${fmt(radar.totalAnnualCents)}/yr`
              : 'Auto-detected'}
          </Text>
        </View>

        {radar.items.length === 0 ? (
          <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
            No repeating monthly charges detected in the last 6 months yet.
          </Text>
        ) : (
          <>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                gap: 10,
              }}
            >
              <Text
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: theme.pageText,
                }}
              >
                {fmt(radar.totalMonthlyCents)}/mo
              </Text>
              <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
                across {radar.items.length} recurring payees
              </Text>
            </View>
            <View
              style={{
                borderTop: `1px solid ${theme.tableBorder}`,
                paddingTop: 8,
                gap: 4,
              }}
            >
              {radar.items.slice(0, 4).map(item => (
                <View
                  key={item.payee}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    fontSize: 12,
                  }}
                >
                  <Text
                    style={{
                      color: theme.pageText,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: '68%',
                    }}
                  >
                    {item.payee}
                  </Text>
                  <Text
                    style={{
                      fontWeight: 600,
                      color: item.overAlertThreshold
                        ? theme.warningText
                        : theme.pageTextLight,
                    }}
                  >
                    {fmt(item.monthlyCents)}/mo
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </View>

      {EXTRA_CUSTOM_WIDGETS.map(({ id, title, Component }) => (
        <View key={id} data-testid={`custom-widget-${id}`} style={cardBaseStyle}>
          <Text
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: theme.pageTextSubdued,
            }}
          >
            {title}
          </Text>
          <Component
            transactions={transactions}
            liquidBalanceCents={liquidBalanceCents}
            formatCurrency={fmt}
          />
        </View>
      ))}
    </View>
  );
}
