export interface PersonalFinanceTargets {
  /** Target liquid cash runway in months (e.g. 12 for 1 year of expenses). */
  runwayMonths: number;
  /** Target net savings rate percentage (0-100). */
  savingsRatePct: number;
  /** Highlight detected recurring subscriptions at or above this monthly USD amount. */
  subscriptionAlertMonthlyUsd: number;
}

export interface BrandConfig {
  /** Shown in the browser tab and on the Welcome screen. */
  appName: string;
  /** Short subtitle shown on the Welcome screen. */
  tagline: string;
  /** Optional #RRGGBB hex accent override (null keeps Actual Budget's default accent). */
  accentColor: string | null;
  /** Optional short personal note or financial mantra shown on the Welcome screen. */
  welcomeNote: string | null;
  /** Currency symbol used in Custom Insights cards. */
  currencySymbol: string;
  /** Personal finance targets used by the Runway & Subscription Radar widgets. */
  targets: PersonalFinanceTargets;
}

export const BRAND_CONFIG: BrandConfig = {
  appName: 'Actual',
  tagline: 'Your finances — private, local-first, and customizable',
  accentColor: null,
  welcomeNote: null,
  currencySymbol: '$',
  targets: {
    runwayMonths: 12,
    savingsRatePct: 25,
    subscriptionAlertMonthlyUsd: 20,
  },
};
