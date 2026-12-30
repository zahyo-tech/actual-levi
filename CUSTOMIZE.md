# Customizing Actual Budget on Levi (`actual-levi`)

Local-first **personal finance, budgeting, net worth, and cash-flow** app built on [Actual Budget](https://github.com/actualbudget/actual) (MIT). Everything runs privately in your browser (SQLite WASM + IndexedDB) with zero backend required.

**Quick verify (no global Yarn needed):**
`node .yarn/releases/yarn-4.19.0.cjs run test:custom && node .yarn/releases/yarn-4.19.0.cjs run build:levi`
*(Run only `test:custom` and `build:levi` for customizations — upstream Actual's repo-wide `oxlint`/`typecheck` enforce core-only rules like `no-color-literals` and `no-untranslated-strings`.)*

## Safe Files to Customize

Edit **only** the files under `packages/desktop-client/src/custom/` so future upstream Actual Budget updates merge without conflicts:

1. **`packages/desktop-client/src/custom/brand.ts`** — Personal identity, accent color (`#RRGGBB`), currency symbol, welcome note, and personal targets (`runwayMonths`, `savingsRatePct`, `subscriptionAlertMonthlyUsd`).
2. **`packages/desktop-client/src/custom/analytics.ts`** — Pure TypeScript calculations for recurring subscription detection, trailing-3-month burn & runway, savings rate, and category spend summaries.
3. **`packages/desktop-client/src/custom/widgets/**`** — Built-in **Personal Runway & Savings** and **Subscription Radar** cards plus `registry.ts` (`EXTRA_CUSTOM_WIDGETS`) where you can drop in any new custom dashboard widget (e.g., Dining & Coffee Cap, Tax Reserve, Travel Fund, Investment Allocation) with live SQLite transaction data.
4. **`packages/desktop-client/src/custom/analytics.test.ts`** — Unit tests for your brand settings and personal-finance calculations.

## First-Time Install

```bash
node .yarn/releases/yarn-4.19.0.cjs install --immutable
node .yarn/releases/yarn-4.19.0.cjs run test:custom
node .yarn/releases/yarn-4.19.0.cjs run build:levi
```

## Deploying Privately at $0 (Vercel / Static Host)

`vercel.json` is pre-configured with the `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers required for Actual's in-browser SQLite WebAssembly engine. All financial data stays strictly inside your own browser's local storage.
