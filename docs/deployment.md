# Deployment Setup

## Environments

- Local: Docker Compose.
- Preview: Vercel preview deployments and backend preview service.
- Production: Vercel frontend, managed FastAPI backend, managed PostgreSQL, managed Redis, R2 or S3 storage.

## Required Environment Variables

Frontend:

```text
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
```

Backend:

```text
APP_ENV=
DATABASE_URL=
REDIS_URL=
ALLOWED_ORIGINS=
CLERK_SECRET_KEY=
OBJECT_STORAGE_ENDPOINT=
OBJECT_STORAGE_BUCKET=
OBJECT_STORAGE_ACCESS_KEY_ID=
OBJECT_STORAGE_SECRET_ACCESS_KEY=
AI_PROVIDER_API_KEY=
WHATSAPP_PROVIDER_TOKEN=
```

## Release Checklist

- Run backend tests.
- Run frontend lint and type checks.
- Apply Alembic migrations.
- Verify health endpoint.
- Verify tenant isolation smoke tests.
- Verify webhook signatures.
- Verify object storage signed URL policy.
- Enable error monitoring and structured logs.
