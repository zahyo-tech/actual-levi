import type { ComponentType } from 'react';

import type { SimpleTransaction } from '../analytics';

export type CustomInsightWidgetProps = {
  transactions: ReadonlyArray<SimpleTransaction>;
  liquidBalanceCents: number;
  formatCurrency: (cents: number) => string;
};

export type CustomInsightWidgetDef = {
  id: string;
  title: string;
  Component: ComponentType<CustomInsightWidgetProps>;
};

/**
 * Drop-in registry for custom personal finance dashboard widgets.
 * Add a widget TSX file in `packages/desktop-client/src/custom/widgets/`
 * and append it here — zero core Actual Budget files need to be modified.
 */
export const EXTRA_CUSTOM_WIDGETS: CustomInsightWidgetDef[] = [];
