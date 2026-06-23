# VoyageOS

AI-powered Travel ERP, CRM, and Operations SaaS for agencies, DMCs, tour operators, and travel consultants.

This repository is a production-oriented starter for the requested platform: a Next.js 15 web app, FastAPI backend, PostgreSQL schema, Docker setup, and product architecture docs.

## Apps

- `apps/web` - Next.js App Router dashboard shell with Tailwind design system.
- `apps/api` - FastAPI service with typed settings, routers, and health checks.
- `infra` - PostgreSQL bootstrap schema.
- `docs` - architecture, API, user flows, wireframes, roadmap, and deployment notes.

## Quick Start

```bash
docker compose up --build
```

Services:

- Web: `http://localhost:3000`
- API: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`

## Local Development

```bash
cd apps/web
npm install
npm run dev
```

```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Status

The first committed slice includes:

- Venture-scale system architecture and module map.
- 38-table PostgreSQL schema with RBAC, CRM, itineraries, quotations, bookings, accounting, suppliers, operations, AI jobs, WhatsApp, white label, and audit logs.
- API specification and FastAPI route skeleton.
- Responsive enterprise dashboard shell.
- Docker Compose for web, API, Postgres, and Redis.
- Implementation roadmap for staged delivery.
