# NexIA Catalog — AGF Beta Product Sheet

**Product:** AGF — Financial Management Platform
**Release channel:** Public static beta preview
**Repository:** [Joao0298/AGF](https://github.com/Joao0298/AGF)
**Status:** Public static beta is deployed; authenticated MVP remains under evaluation and is not approved for production financial processing.
**Live beta:** [https://agf-beta.d-felip.workers.dev/](https://agf-beta.d-felip.workers.dev/) (Cloudflare Workers project `agf-beta`).

## Product sheet

| Field | Description |
|---|---|
| Category | Business financial management and management analysis |
| Intended audience | Small and growing businesses, finance operators and management teams |
| Primary workflows | Cash flow, configurable management DRE, monthly comparison and indicators |
| Frontend | React, TypeScript, Vite and Tailwind CSS |
| API | FastAPI, Python and SQLAlchemy |
| Data model | Company-scoped financial accounts, categories, transactions and DRE models |
| Public beta | [Live static preview](https://agf-beta.d-felip.workers.dev/); no account creation, API connection or data collection |
| Local evaluation | Authenticated frontend and API with synthetic demo fixtures |

## Problem and value proposition

AGF organizes routine financial-management workflows that are often split across spreadsheets: recording cash movements, structuring a management income statement, applying explicit calculation rules and comparing periods.

The application aims to improve visibility and consistency. It does not guarantee business outcomes or replace professional accounting review.

## Implemented scope

- Dashboard based on recorded transactions.
- Cash-flow accounts, categories and transactions.
- Hierarchical DRE models and accounts.
- Manual monthly values and arithmetic formula lines.
- Configurable management classifications.
- Revenue, deductions, costs, operating and net result indicators.
- Period comparison with nominal and percentage variation.
- XLSX export and browser print / PDF.
- Authenticated company resolution in the API.

## Beta boundaries

The public beta build is a static page. It does not call the API, offer sign-up, accept contact forms, persist user input, or process financial records.

The local MVP is for synthetic test data only. Do not connect a real company database or enter real customer, employee, bank or financial information during evaluation.

## Known limitations

- MVP scope; not a complete ERP, bookkeeping or statutory accounting solution.
- PostgreSQL production-like validation is pending. Tenant isolation is currently enforced in API queries, not by database-level RLS.
- Independent security assessment and penetration testing are pending.
- No production backup/restore drill, monitoring or incident response validation.
- No complete E2E browser suite yet.
- Each user is linked to one company in the current MVP; company switching and membership administration are not implemented. Account recovery, email verification, advanced role administration, rate limiting and bank reconciliation/imports remain out of scope.
- DRE output depends on user-defined account classifications and formulas; professional review is required.

## Operational status

- Frontend lint, TypeScript, unit tests and production build are checked in CI.
- Backend unit tests and Alembic migration consistency are checked in CI.
- Dependency audit is included in CI.
- Public static build is separate from the authenticated application.
- Owner-deployed Cloudflare Workers preview is live at https://agf-beta.d-felip.workers.dev/; HTTP 200, SPA fallback and security headers verified.
- No production deployment or financial-data migration is authorized by this catalog.

## Beta acceptance checklist

- [x] Static preview uses synthetic illustrative content only.
- [x] Static preview contains no login, registration or data submission.
- [x] Static preview is configured to make no API calls.
- [x] Security headers are defined for the static host.
- [x] CI and dependency update automation are configured.
- [x] Owner completed Cloudflare build and browser smoke test; public HTTP, SPA fallback, headers, desktop/mobile layout and GitHub CTA were independently rechecked.
- [x] Desktop 1440px and mobile 390px screenshots reviewed using synthetic demo records.
- [x] Key text/surface color pairs measured at 4.5:1 or higher (WCAG AA normal-text threshold); full keyboard/screen-reader review remains pending.
- [ ] Independent security review completed.
- [ ] PostgreSQL, database-level RLS, backup/restore and tenant-isolation validation completed.
- [ ] Authenticated beta security gate approved separately.

## Disclaimer

AGF is a management and financial-analysis tool. It is not a substitute for an accountant or financial consultant, does not provide regulated investment advice, and does not promise profitability or results. Validate all records, classifications, formulas and outputs before using them in business decisions.
