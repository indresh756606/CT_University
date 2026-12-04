# Operations Runbook

- **Health Check:** `GET /api/v1/health` verifies database connectivity.
- **Bulk Job Recovery:** If a worker process restarts during `PROCESSING`, inspect `GenerationJob` items in `QUEUED` or `FAILED` state and trigger `POST /api/v1/generation-jobs/:id/retry` from the Bulk Generation screen.
- **Incident Revocation:** To invalidate a compromised or erroneous admit card immediately, use **Admit Card Repository → Revoke** with an official reason. Both PDF download and public `/verify/:token` checks deny access immediately.
- **Log Hygiene:** Application logs record `requestId` and internal entity UUIDs only; enrollment numbers, DOBs, passwords, and binary assets are excluded from logs.
