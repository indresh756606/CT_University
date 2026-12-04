# ADR 001: Local Runtime Stack, Prisma Persistence, and PDF Engine

- **Status:** Accepted for Development & Staging Baseline
- **Context:** The portal targets PostgreSQL + Redis/BullMQ + S3 in CTU-approved cloud hosting (`docker-compose.yml` included). In local developer environments where PostgreSQL/Docker/headless Chromium may not be running, setup friction can block verification and testing.
- **Decision:**
  1. Use Prisma ORM with SQLite (`file:./dev.db`) as the zero-dependency local default, preserving UUID primary keys, foreign keys, unique constraints, indexes, and transactional semantics. Production deploys switch the Prisma datasource provider to `postgresql`.
  2. Implement private object storage via `PrivateStorageService` (`apps/api/storage/`) matching S3 object-key isolation, replaceable with AWS S3 SDK in production.
  3. Render print-ready A4 PDFs server-side using `pdfkit` + `qrcode` + `sharp` so PDF generation is deterministic, fast, immune to SSRF/HTML-injection, and free of external browser binary dependencies.
  4. Execute bulk generation asynchronously via a DB-backed job queue (`GenerationJob` / `GenerationJobItem`) with idempotency keys, cancellation, retry, and partial-failure accounting, ready to delegate to BullMQ/Redis workers at scale.
