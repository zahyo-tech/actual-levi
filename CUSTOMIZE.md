# Customizing Actual Budget on Levi (`actual-levi`)

This repository is a local-first **personal finance, budgeting, net worth, and cash-flow** project built on [Actual Budget](https://github.com/actualbudget/actual) (MIT) and verified automatically by Levi ([view project on Levi](https://levi.zahyo.tech/projects/github/zahyo-tech/actual-levi)).

Everything runs privately in your browser (local SQLite via WebAssembly + IndexedDB) with zero backend required — and you can optionally connect a self-hosted sync server or bank sync later.

## Safe Files to Customize

Edit **only** the files under `packages/desktop-client/src/custom/` so future upstream Actual Budget updates merge without conflicts:

1. **`packages/desktop-client/src/custom/brand.ts`** — Personal identity, accent color (`#RRGGBB`), currency symbol, welcome note, and personal targets (`runwayMonths`, `savingsRatePct`, `subscriptionAlertMonthlyUsd`).
2. **`packages/desktop-client/src/custom/analytics.ts`** — Pure TypeScript calculations for recurring subscription detection, trailing-3-month burn & runway, savings rate, and category spend summaries.
3. **`packages/desktop-client/src/custom/widgets/**`** — Built-in **Personal Runway & Savings** and **Subscription Radar** cards plus `registry.ts` (`EXTRA_CUSTOM_WIDGETS`) where you can drop in any new custom dashboard widget (e.g., Dining & Coffee Cap, Tax Reserve, Travel Fund, Investment Allocation) with live SQLite transaction data.
4. **`packages/desktop-client/src/custom/analytics.test.ts`** — Unit tests for your brand settings and personal-finance calculations.

## Running & Verifying Locally

Actual bundles its own Yarn 4 binary (`.yarn/releases/yarn-4.19.0.cjs`), so you don't need a global Yarn install:

```bash
node .yarn/releases/yarn-4.19.0.cjs install --immutable
node .yarn/releases/yarn-4.19.0.cjs run test:custom
node .yarn/releases/yarn-4.19.0.cjs run build:levi
```

*(If `yarn` is installed on your machine, `yarn run test:custom` and `yarn run build:levi` work identically.)*

## Deploying Privately at $0 (Vercel / Static Host)

`vercel.json` is pre-configured with the `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers required for Actual's in-browser SQLite WebAssembly engine. All financial data stays strictly inside your own browser's local storage.
