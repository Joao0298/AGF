# AGF — Financial Management Platform

> **Product status:** MVP / beta preview. The public beta is a static product preview only: it does not create accounts, collect submissions, connect to a financial API, or accept real financial data.

AGF is a business financial-management workspace for organizing cash flow, building configurable management income statements (DRE), and reviewing management indicators across company-scoped records.

![AGF beta preview](docs/assets/agf-beta-desktop.png)
## Screenshots

All screenshots below were captured from the local MVP using synthetic demo records only.

| Screen | Desktop 1440px | Mobile 390px |
|---|---|---|
| Dashboard | ![Dashboard desktop](docs/assets/agf-dashboard-desktop.png) | ![Dashboard mobile](docs/assets/agf-dashboard-mobile.png) |
| Cash flow | ![Cash flow desktop](docs/assets/agf-cashflow-desktop.png) | ![Cash flow mobile](docs/assets/agf-cashflow-mobile.png) |
| Dynamic DRE | ![DRE desktop](docs/assets/agf-dre-desktop.png) | ![DRE mobile](docs/assets/agf-dre-mobile.png) |
| Settings | ![Settings desktop](docs/assets/agf-settings-desktop.png) | ![Settings mobile](docs/assets/agf-settings-mobile.png) |


## Why AGF

Small and growing businesses often spread financial operations across spreadsheets and disconnected tools. AGF brings core management routines into one application while keeping the underlying records and calculation rules explicit.

## Product capabilities

- **Cash flow:** company-scoped financial accounts, categories, receivables/payables and recorded transactions.
- **Dynamic management DRE:** hierarchical account models, monthly input values, safe arithmetic formulas and configurable classifications.
- **Management indicators:** revenue, deductions, costs, operating result, net result and margins based on the configured DRE classifications.
- **Period comparison:** nominal and percentage variation between monthly periods.
- **Exports:** DRE spreadsheet export (XLSX) and browser print / save-to-PDF.
- **Company isolation:** authenticated API derives the tenant from the user record rather than trusting a client-supplied company identifier. The current MVP binds each user to one company; company switching and membership administration are not implemented.
- **Accessible contrast:** key primary, neutral and semantic text/surface pairs were measured at 4.5:1 or higher; a complete keyboard and screen-reader audit remains pending.

Feature availability and limitations are described in [NEXIA_CATALOG.md](docs/NEXIA_CATALOG.md).

## Public beta

**Live preview:** [https://agf-beta.d-felip.workers.dev/](https://agf-beta.d-felip.workers.dev/)

Deployed by the repository owner to Cloudflare Workers (agf-beta). This is a static frontend preview only: it does not connect to the backend or financial APIs, collect submissions, create accounts, or process/store real financial data. The authenticated application and API remain for local synthetic-data evaluation only until deployment controls and an independent security review are complete.

## Architecture

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Redux Toolkit, Tailwind CSS |
| API | Python 3.13, FastAPI, Pydantic |
| Persistence | SQLAlchemy, Alembic; SQLite for local tests, PostgreSQL for optional local validation |
| Authentication | JWT session cookie (HttpOnly), CSRF protection, Argon2 password hashing |
| Quality | ESLint, TypeScript, Vitest, pytest, Alembic checks, GitHub Actions |
| Static beta | Cloudflare Workers static assets |

## Quickstart

Requirements: Node.js 22.12–24.x, Python 3.13 and Git. Docker is optional for PostgreSQL validation.

### 1. Start the local API

~~~powershell
cd ".\Aplicativo de Gestão financeira\backend"
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:APP_ENV = "development"
$env:DATABASE_URL = "sqlite:///./agf.db"
$env:ENABLE_DEMO_ACCOUNT = "true"
$env:DEMO_PASSWORD = Read-Host "Set a local-only demo password"
python -m alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 5000
~~~

The local API is available at http://127.0.0.1:5000. The demo account and seeded ledger are synthetic and must never be enabled in a shared or production environment.

### 2. Start the frontend

~~~powershell
cd ".\Aplicativo de Gestão financeira"
npm ci
npm run dev
~~~

Open http://127.0.0.1:3000/login. Vite proxies /api requests to the local API.

### 3. Build the public static preview

~~~powershell
cd ".\Aplicativo de Gestão financeira"
npm ci
npm run build:beta
~~~

The beta build is static and intentionally does not enable login, registration, or API access.

## Quality checks

Frontend:

~~~powershell
npm run lint
npx tsc --noEmit
npm test -- --run
npm run build
npm run build:beta
npm audit --audit-level=high
~~~

Backend:

~~~powershell
python -m alembic upgrade head
python -m alembic check
python -m pytest -q
python -m pip install pip-audit
python -m pip_audit -r requirements.txt
~~~

GitHub Actions runs the frontend and backend checks on pushes and pull requests. Dependabot monitors npm, pip and GitHub Actions dependencies.

## Security and privacy

- Browser sessions use an HttpOnly cookie; mutating cookie-authenticated requests require CSRF validation.
- The API resolves the company from the authenticated user in the database.
- Passwords are hashed with Argon2.
- Local environment files, databases, virtual environments, dependency directories and build outputs are excluded from version control.
- The public beta is a static preview; it does not accept user data or connect to a production backend.
- Use synthetic fixtures only in tests and demonstrations. Do not upload real company, customer, employee or financial records.

See [SECURITY.md](SECURITY.md) and [REPO_HYGIENE.md](docs/REPO_HYGIENE.md).

## Honest limitations

- This is an MVP, not a production-ready accounting or ERP system.
- PostgreSQL integration still requires a full environment validation. Tenant isolation is enforced in API queries, not by PostgreSQL row-level security (RLS); database-level tenant policies and least-privilege roles remain a production gate.
- No independent penetration test, external security audit, backup/restore drill or production observability review has been completed.
- Account recovery, email verification, rate limiting, advanced role/membership administration, bank reconciliation, bank imports and complete statutory accounting reports are not implemented.
- DRE classifications and formulas are configurable management inputs; they are not a substitute for accounting review.
- The static beta does not provide interactive access to the authenticated financial workspace.

## Roadmap

1. Complete independent security review and tenant-isolation verification.
2. Validate PostgreSQL migrations and backup/restore.
3. Add end-to-end browser tests for cash flow, DRE and exports.
4. Improve access administration, recovery, rate limiting and observability.
5. Only then evaluate a separately secured authenticated beta.

## Disclaimer

AGF is a management and financial-analysis tool. It does not replace an accountant or financial consultant, does not provide regulated investment advice, and does not promise profitability or financial results. Users remain responsible for validating source data, classifications and business decisions.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Security issues should be reported privately as described in [SECURITY.md](SECURITY.md).

**Beta preview:** [AGF on GitHub](https://github.com/Joao0298/AGF)
