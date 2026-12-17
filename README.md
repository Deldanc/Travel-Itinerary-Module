# VoyageOS

VoyageOS is an actively developed travel-agency CRM and operations MVP. It brings enquiry management, customer records, itinerary planning, supplier services, quotations, and booking operations into one workspace.

**Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, FastAPI, SQLAlchemy, Alembic, PostgreSQL, and Redis.

## What is implemented

- Customer and enquiry workflows, including lead capture and status tracking.
- Day-by-day itinerary creation and editing, with hotel, transport, meal, and activity costing.
- Hotel, supplier, vehicle, and package catalog screens and API modules.
- INR-based quotation building, sharing, and printable/PDF output.
- Booking records with create, edit, delete, search, filters, supplier details, voucher links, and status tracking. Itinerary items can be used to create supplier booking records.
- Payment and invoice workflows, reports, customer portal, and an AI workbench.
- PostgreSQL schema managed through Alembic migrations; spreadsheet import scripts are in `scripts/imports/`.

This is an MVP, not a claim of production readiness. The booking module currently tracks booking records; it does not represent a fully automated reservation, supplier inventory, or payment-reconciliation system. AI, email, and payment integrations require configuration and should be verified in the target environment. Review authentication, tenant isolation, authorization, and payment handling before deploying with real customer data.

## Run with Docker Compose

Prerequisites: Docker Desktop (or another Docker Compose installation).

```bash
cp .env.example .env
docker compose up --build
```

The Compose stack starts PostgreSQL, Redis, the API, and the web app. The API container applies Alembic migrations at startup.

- Web app: <http://localhost:3000>
- API: <http://localhost:8000>
- OpenAPI docs: <http://localhost:8000/docs>

The Compose database credentials are for local development only. Do not reuse them in a deployed environment. Set `OPENAI_API_KEY` in the local root `.env` to enable configured OpenAI-backed features. Stripe and SMTP settings are optional and must use your own test credentials to exercise those integrations.

## Run services separately

Start PostgreSQL and Redis first, then configure the API environment using `apps/api/.env.example` as a reference. From the repository root:

```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

In another terminal:

```bash
cd apps/web
npm install
npm run dev
```

The web app reads its API URL from `apps/web/.env.example`. Never commit local `.env` files or real credentials.

## Useful commands

From `apps/web/`:

```bash
npm run typecheck
npm run lint
npm run build
```

Automated application test coverage is not yet established. Verify critical workflows against a disposable development database before relying on them.

## Repository layout

```text
apps/
  api/       FastAPI routes, schemas, services, SQLAlchemy models, migrations
  web/       Next.js application, pages, components, and API clients
docs/        API and architecture documentation
infra/       Database/bootstrap assets
scripts/     Spreadsheet import utilities (source data is not included)
```

## Data and credentials

Environment templates are provided as `.env.example` files. Imported spreadsheets, local environment files, virtual environments, and generated build artifacts are intentionally excluded from version control. Use synthetic or explicitly authorized data for demos and development.
