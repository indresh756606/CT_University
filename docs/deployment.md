# Deployment & Operations Guide

## Production Target Topology
- **Frontend (`apps/web`)**: Static build (`npm run build -w @ctu/web`) served via CTU-approved CloudFront/S3 or Netlify behind TLS.
- **API & Queue Worker (`apps/api`)**: Node.js container running behind reverse proxy/ALB with HTTPS, `COOKIE_SECURE=true`, strong `SESSION_SECRET`, PostgreSQL (`docker-compose.yml` or AWS RDS), Redis/BullMQ, and private AWS S3 bucket for photos, signatures, imports, and generated PDFs.

## Backup & Restore Rehearsal
- Database backups must run daily with point-in-time recovery.
- Verify restoration on staging by restoring the database snapshot + private storage prefix and running `/api/v1/health` and QR verification checks against known issued tokens.

## Monitoring & Alerts
- Track `/api/v1/health` (HTTP 200), API latency (student lookup target < 2s), failed login / public rate-limit spikes, and `GenerationJob` failure rates.
