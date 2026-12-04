# REST API Reference (`/api/v1`)

## Public Endpoints
- `GET /api/v1/health` — Database & API health probe
- `GET /api/v1/public/sessions` — Published examination sessions & branding metadata
- `POST /api/v1/public/admit-card/lookup` — Non-enumerating verification challenge
- `POST /api/v1/public/admit-card/verify` — Verifies identity and returns short-lived token + snapshot
- `POST /api/v1/public/admit-card/:token/photo` — Policy-gated student photo upload
- `GET /api/v1/public/admit-card/:token/photo` — Private photo delivery for verified token
- `GET /api/v1/public/admit-card/:token/download` — Streams published A4 PDF (`EnrollmentNumber.pdf`)
- `GET /api/v1/public/verify-qr/:qrToken` — Minimal public QR status verification

## Authenticated Admin Endpoints
- `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `POST /api/v1/auth/change-password`
- `GET /api/v1/dashboard` — KPIs, sessions, recent bulk jobs, recent audits
- `GET/POST /api/v1/academic/schools`, `GET/POST /api/v1/academic/programmes`
- `GET/POST /api/v1/examination/categories`, `GET/POST /api/v1/examination/sessions`, `POST /api/v1/examination/sessions/:id/transition`
- `GET /api/v1/examination/sessions/:id/timetable`, `POST /api/v1/examination/sessions/:id/timetable/approve`, `POST /api/v1/examination/registrations/:registrationId/papers`
- `GET /api/v1/imports`, `POST /api/v1/imports/upload`, `POST /api/v1/imports/:id/inspect-sheet`, `POST /api/v1/imports/:id/preview`, `POST /api/v1/imports/:id/commit`, `GET /api/v1/imports/:id/report`
- `GET /api/v1/students`, `GET /api/v1/students/:id`, `POST /api/v1/eligibility/override`
- `POST /api/v1/students/:id/photos`, `POST /api/v1/photos/:photoId/approve`, `GET /api/v1/students/:id/photo-image`, `POST /api/v1/photos/bulk-zip`
- `GET/PATCH /api/v1/templates`, `POST /api/v1/templates/:id/default`, `GET/POST/PATCH /api/v1/instructions`, `GET/POST /api/v1/signatories`
- `POST /api/v1/admit-cards/generate`, `GET/POST /api/v1/generation-jobs`, `GET /api/v1/generation-jobs/:id`, `POST /api/v1/generation-jobs/:id/retry`, `POST /api/v1/generation-jobs/:id/cancel`, `GET /api/v1/generation-jobs/:id/report`, `GET /api/v1/generation-jobs/:id/export`
- `GET /api/v1/admit-cards`, `GET /api/v1/admit-cards/:id/download`, `POST /api/v1/admit-cards/:id/approve`, `POST /api/v1/admit-cards/:id/publish`, `POST /api/v1/admit-cards/publish-session`, `POST /api/v1/admit-cards/:id/revoke`
- `GET/POST /api/v1/users`, `GET /api/v1/audit-logs`, `GET /api/v1/integrations`, `POST /api/v1/integrations/:providerCode/test-boundary`
