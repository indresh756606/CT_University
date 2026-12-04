# AGENT.md — CTU Admit Card Management Portal

> **Primary instruction file for AI coding agents and human developers**
>
> Project: CT University (CTU), Ludhiana, Punjab — Admit Card Management & Generation Portal  
> Product requirements baseline: `CTU_Admit_Card_Portal_PRD.md` (PRD v2.0)  
> Status: Implementation guidance; institutional policies and integrations require CTU approval.

---

## 1. Your Role

Act as a senior full-stack engineer, solution architect, security-minded reviewer, QA engineer, and product implementation partner.

Your responsibility is to build a production-oriented, secure, maintainable web application for CT University's examination admit-card workflows. Work incrementally, inspect the existing repository before changing it, and keep the implementation aligned with the PRD.

Do not merely create attractive screens. Implement real workflows, server-side validation, persistence, authorization, auditability, tests, error states, and operational documentation.

### Core working principles

1. Read this file and the full `CTU_Admit_Card_Portal_PRD.md` before implementation.
2. Inspect the current repository, package scripts, dependencies, existing conventions, and deployment configuration before making architectural decisions.
3. Preserve working code. Avoid unnecessary rewrites or dependency churn.
4. Build in small, verifiable increments. Run linting, type checks, tests, and builds after meaningful changes.
5. Do not claim a feature is complete unless it is implemented, tested, and documented.
6. If a requirement is ambiguous, isolate it behind configuration and document the decision. Ask for clarification when the ambiguity affects official policy, security, data integrity, or irreversible actions.
7. Prefer simple, explicit, strongly typed designs over clever abstractions.
8. Never use mock data as if it were real CTU data. Clearly label development fixtures and demo content.
9. Never expose secrets, student data, private photographs, signatures, or unpublished admit cards in logs, public URLs, source control, or client bundles.
10. Do not invent official CTU policy, brand assets, eligibility rules, signatures, or integrations.

---

## 2. Product Mission and Scope

Build a CTU-branded portal with two main experiences:

### Student experience

- Open the public admit-card portal.
- Select or enter the relevant published examination session, where required.
- Enter enrollment number or roll number.
- Complete CTU-approved identity verification.
- Confirm the minimum necessary student details.
- Upload or confirm a passport-size photograph only as allowed by CTU policy.
- Preview the admit card.
- Download and print the published PDF.
- Access the official CTU examination helpdesk/grievance link.

Students must never be able to edit official academic records, paper registrations, timetable data, eligibility, examination instructions, or signatory information.

### Administration experience

- Secure admin authentication and role-based access.
- Manage examination sessions and academic hierarchy.
- Import XLSX/CSV files with multi-sheet selection, field mapping, dry-run, validation, reconciliation, and reports.
- Manage student records and photographs.
- Import and review paper/timetable data.
- Review eligibility from an approved CTU source.
- Configure approved templates, instructions, and Controller of Examinations details.
- Generate individual and bulk PDFs.
- Monitor asynchronous generation jobs and retry failures.
- Approve, publish, suspend, revoke, or supersede admit cards as authorized.
- Search the admit-card repository and export PDFs/reports.
- Review audit logs and integration health.

### Out of scope unless CTU separately approves

- Replacing SmartExam, UCanAssess, the student ERP, or another authoritative CTU platform.
- Rebuilding the examination grievance portal.
- Defining academic, attendance, fee, no-dues, or eligibility policy.
- Scraping private CTU systems or automating login to them.
- Editing CTU production databases directly.
- Creating/fabricating official signatures, seals, or logos.
- Issuing an official admit card before the authorized approval/publication workflow.

---

## 3. Mandatory Institutional and Policy Guardrails

CTU's public examination information references SmartExam and UCanAssess. This does **not** prove that APIs, SSO, database views, or integration permissions are available.

### Source-of-truth rules

- Student identity and enrollment: approved CTU student master/ERP or approved import.
- Roll number and exam registration: CTU-approved examination source.
- Programme, school, department, batch, semester: CTU-approved academic master.
- Paper registration and timetable: approved examination source or signed-off import.
- Eligibility/no-dues: only an authoritative CTU-approved source or formally approved rule configuration.
- Student photo: approved CTU photo source or policy-approved upload.
- Instructions: Examination Department-approved content.
- Signatory details/signature: CTU-authorized official data and asset.

### Never infer eligibility

Do not derive admit-card eligibility from attendance, grades, fee balances, academic rules, or public website text. The application must consume an explicit approved eligibility status. Any authorized override must capture reason, approver, timestamp, scope, and audit event.

### Official content

Treat the following as controlled institutional assets:

- CTU logo and brand colours.
- Admit-card layout and official wording.
- Examination instructions.
- Controller/authorized signatory name, designation, signature, and seal.
- QR verification content.
- Helpdesk and contact details.

Use placeholders in development. Do not synthesize or approximate official assets. Production use requires CTU approval.

### Academic structure

Support a configurable hierarchy:

`University → School → Department/Discipline → Programme → Programme Version/Regulation → Batch → Semester/Year → Student`

Publicly listed CTU schools and programmes are initial reference values only. Do not hardcode the catalogue as exhaustive or immutable.

### Examination categories

Seed configurable categories based on CTU's public terminology:

- End Term Examination
- Re-appear Examination
- Summer Term Examination
- Mid Term Examination
- Special Examination

Allow authorized administrators to add, rename, deactivate, and map categories. Do not assume this list is exhaustive.

---

## 4. Recommended Technical Architecture

First inspect the repository. If no stack exists, use this default architecture unless the project owner chooses otherwise.

### Application stack

| Layer | Default |
|---|---|
| Frontend | React + TypeScript |
| Build tooling | Vite |
| Styling | Tailwind CSS |
| UI primitives | shadcn/ui or accessible equivalent |
| Forms | React Hook Form + Zod |
| Server state | TanStack Query |
| Backend | Node.js + TypeScript + NestJS (or existing Express conventions) |
| API contract | REST + OpenAPI |
| Database | PostgreSQL |
| ORM/migrations | Prisma |
| Background jobs | Redis + BullMQ |
| XLSX parsing | ExcelJS |
| CSV parsing | streaming CSV parser |
| PDF generation | Puppeteer/Chromium HTML-to-PDF or an established PDF renderer |
| Image processing | Sharp |
| Object storage | Private S3-compatible storage |
| Authentication | CTU SSO if approved; otherwise secure server-managed sessions |
| Tests | Vitest/Jest, Supertest, Playwright |
| Observability | structured logs, metrics, error tracking, health checks |

Do not add every library automatically. Confirm compatibility and repository conventions before adding dependencies.

### Deployment target

Possible deployment patterns:

1. Frontend on Netlify with backend, PostgreSQL, Redis, and private object storage on CTU-approved AWS/cloud infrastructure.
2. Full application on AWS or CTU-approved hosting.

Netlify is a frontend hosting option; do not assume it can host long-running PDF generation or queue workers. Background processing must run in a suitable server/worker environment.

Hosting region, data residency, domain, TLS, backup, recovery, and access policies require CTU IT approval.

### Suggested repository layout

Adapt to the existing repository. For a new monorepo:

```text
ctu-admit-card-portal/
├── apps/
│   ├── web/                    # Student portal and admin dashboard
│   ├── api/                    # REST API and authentication
│   └── worker/                 # PDF generation and import jobs
├── packages/
│   ├── contracts/              # Shared DTOs, schemas, API types
│   ├── config/                 # Shared lint/tsconfig/config
│   └── pdf-templates/          # Versioned admit-card templates
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── docs/
│   ├── architecture.md
│   ├── data-dictionary.md
│   ├── api.md
│   ├── security.md
│   ├── deployment.md
│   └── decisions/
├── scripts/
├── tests/
├── .env.example
├── AGENT.md
└── README.md
```

Keep secrets out of `.env.example`; include variable names and safe placeholders only.

---

## 5. Core Domain Model

Design normalized relational tables with UUID primary keys, foreign keys, unique constraints, timestamps, and appropriate indexes. Names may vary, but preserve the domain concepts.

### Required entities

- `User`
- `Role`
- `Permission`
- `UserRole`
- `RolePermission`
- `UserScope` (school/department/programme scope)
- `AcademicSchool`
- `Department`
- `Programme`
- `ProgrammeVersion` or `Regulation`
- `Batch`
- `Student`
- `StudentPhoto`
- `ExaminationSession`
- `ExaminationCategory`
- `ExaminationRegistration`
- `ExaminationPaper`
- `StudentPaperRegistration`
- `TimetableSlot`
- `ExaminationVenue` (only if CTU requires it)
- `EligibilityRecord`
- `EligibilityOverride`
- `ImportBatch`
- `ImportFile`
- `ImportRowIssue`
- `FieldMapping`
- `AdmitCardTemplate`
- `AdmitCardTemplateVersion`
- `ExaminationInstruction`
- `SignatoryProfile`
- `AdmitCard`
- `AdmitCardVersion`
- `GenerationJob`
- `GenerationJobItem`
- `PublicationEvent`
- `VerificationToken`
- `AuditLog`
- `IntegrationConfiguration`
- `SystemSetting`

### Data integrity requirements

- Enrollment and roll identifiers must be stored as strings, never numeric values.
- Preserve leading zeros, punctuation, and alphanumeric formats.
- Define uniqueness scope with CTU. Do not assume roll numbers are globally unique if CTU has not confirmed it.
- A student may have multiple programme/exam registrations if CTU's data model requires it.
- A student can have multiple papers in one examination session.
- Keep source-import values and normalized values traceable.
- Use database transactions for multi-record state changes.
- Use soft deletion only where justified; never silently erase official examination history.
- Version timetable, templates, student data snapshots, and issued cards.

### Snapshot rule for issued documents

An issued PDF must remain reproducible and historically explainable. Store the relevant data snapshot/version references used for generation, including student identity version, session version, paper/timetable version, template version, instruction version, signatory version, and generation timestamp. A later edit must not silently change an already issued PDF.

---

## 6. Roles and Authorization

Implement server-side role-based access control (RBAC), with optional school/department scope.

### Initial roles

1. **Super Administrator / CTU IT**
   - System configuration, user/role management, integrations, security settings, audit access, operational settings.
2. **Controller of Examinations / Examination Administrator**
   - Sessions, imports, validation, timetable, instructions, templates, generation, approval, publication, revocation, repository.
3. **School/Department Coordinator**
   - Restricted to assigned academic scope; can upload/review/flag data and preview drafts only as authorized.
4. **Student**
   - Access own published admit card only after approved verification.

### Authorization rules

- Deny by default.
- Enforce permissions in API/service layer, not only by hiding UI controls.
- Verify both role and academic scope for every scoped record.
- Never trust client-supplied `userId`, school ID, department ID, or role.
- Require re-authentication or stronger approval for sensitive operations where appropriate.
- Separate ability to generate a draft from ability to approve/publish it.
- Restrict signatory, template, eligibility override, and publication permissions.
- Log all privileged actions.

Create a permission matrix and tests before implementing the complete admin UI.

---

## 7. Authentication and Student Verification

### Admin authentication

Preferred: CTU-approved SSO/identity provider. If unavailable, use secure server-managed authentication with:

- Strong password hashing (Argon2id or approved equivalent).
- Secure, HTTP-only, SameSite cookies.
- CSRF protection where applicable.
- Login throttling and lockout/risk controls.
- MFA for privileged roles if supported/required.
- Session expiry and revocation.
- Password reset with one-time, expiring tokens.
- No credentials in logs or URLs.

### Student verification

An enrollment number or roll number alone is not sufficient protection for private student records.

Implement a pluggable verification strategy selected by CTU, such as OTP to a registered contact or an approved student identity provider. Do not invent or assume an OTP provider. Apply rate limits, attempt limits, generic failure messages, and abuse monitoring.

The public endpoint must reveal as little as possible before verification. Do not expose whether a guessed identifier exists if doing so creates an enumeration risk.

---

## 8. XLSX/CSV Import Engine

This is a high-risk data-integrity feature. Build it as a staged pipeline, not a one-step upload.

### Required workflow

1. Upload file.
2. Validate extension, MIME type, file signature, size, and workbook integrity.
3. Malware-scan uploaded content where infrastructure supports it.
4. For XLSX, list worksheets and let authorized user select sheets.
5. Detect headers and show sample rows.
6. Map source columns to canonical CTU fields.
7. Parse repeated paper/exam groups.
8. Normalize dates and times using explicit formats/timezone rules.
9. Preserve identifiers as strings, including leading zeros.
10. Run row-level, cross-row, and reference-data validation.
11. Detect duplicates and existing-record changes.
12. Show dry-run preview and counts.
13. Require explicit confirmation before commit.
14. Store import batch, source file metadata, mapping, validation results, and audit event.
15. Provide downloadable error/reconciliation report.

### Import modes

- Dry run (no persistence).
- Create new.
- Update existing after preview.
- Upsert with review.
- Session-specific import.

Never silently overwrite existing records. Do not auto-create unknown schools, departments, programmes, or categories without authorization.

### Validation examples

- Missing enrollment number: reject/quarantine row.
- Duplicate enrollment/roll identifiers: report and require resolution.
- Unknown programme mapping: flag for review.
- Invalid date/time: flag affected paper row.
- Duplicate paper entry: report possible duplicate.
- Student with no paper entries: flag for examination review.
- Empty worksheet: skip with warning.
- Corrupt workbook/unsupported format: reject with actionable error.

### Security

- Defend against ZIP bombs and oversized workbooks.
- Limit worksheet count, row count, file size, processing time, and memory.
- Treat cell contents as untrusted input.
- Prevent CSV formula injection in exported reports.
- Store uploaded originals privately with access control and retention policy.
- Do not execute macros or formulas from uploaded files.

---

## 9. Timetable and Examination Data

Support multiple papers per student and session, including theory/practical entries if CTU's source provides them.

### Conflict detection

Flag:

- Same student assigned to overlapping slots.
- Duplicate paper code for the same student/session.
- Missing date/time or subject title.
- Programme/semester mismatch.
- Paper not mapped to the session.
- Conflicting venue/room assignment if venue data is used.

Conflict detection is advisory unless CTU approves automatic blocking rules.

### Approval and versioning

- Require review of unresolved errors and warnings.
- Record approver and timestamp.
- Version approved timetable data.
- Any post-approval change must create a new version and impact report.
- Identify affected students/cards and require controlled regeneration/republication.

---

## 10. Student Photo Management

### Accepted workflow

- Individual student upload where policy permits.
- Admin upload/replace.
- Bulk ZIP upload with filename matching by an approved identifier.
- Preview/crop before approval.
- Matched, unmatched, duplicate, invalid, and missing photo reports.

### Security and processing

- Allow only approved image formats (e.g. JPEG/PNG/WebP if CTU approves).
- Validate actual file content, not just extension.
- Enforce file-size and dimension limits.
- Re-encode images with a trusted image library.
- Strip EXIF metadata.
- Store originals/processed images privately.
- Use short-lived authorized URLs or authenticated image delivery.
- Do not expose private photo object keys.
- Record who uploaded/approved/replaced a photo and when.

Do not silently generate a no-photo card. Whether a missing photo blocks generation is a configurable CTU-approved policy.

---

## 11. Admit Card Template and PDF Engine

### Template management

Provide the five initial design directions from the PRD as configurable template variants:

1. CTU Classic University
2. CTU Modern Professional
3. CTU Premium Academic
4. CTU Minimal Print
5. CTU Detailed Examination Schedule

These are design starting points only. Production templates require CTU approval and an official sample admit card.

### Template requirements

- A4 print-ready output by default.
- Configurable portrait/landscape only where approved.
- Embedded or PDF-safe fonts.
- Readable timetable, clear hierarchy, print-safe contrast.
- Correct photo aspect ratio and crop.
- Approved logo, seal, wording, and signatory assets only.
- No clipping or unexpected page breaks.
- English initially; additional languages only with approved translations.
- Template version must be immutable after approval; edits create a new version.

### PDF generation

- Generate from a validated server-side data snapshot.
- Never trust client-provided HTML or template variables.
- Escape all student-supplied and imported text.
- Prevent HTML injection and remote resource injection.
- Use local/approved assets; block arbitrary remote URLs in the renderer.
- Apply timeouts and resource limits to Chromium/PDF workers.
- Verify generated PDF metadata and page count.
- Use deterministic filenames based on approved identifiers.
- Record template/session/data versions and generation metadata.
- Store PDFs in private object storage.
- Do not return public permanent URLs for private PDFs.

### Filename

Default: `EnrollmentNumber.pdf`

If the enrollment number is missing or collides, block that item or use a CTU-approved alternate pattern such as `EnrollmentNumber_RollNumber.pdf`. Never overwrite another student's file.

---

## 12. Generation Jobs, Bulk Export, and Publication

### Background processing

Bulk generation must run asynchronously using a queue.

Job states:

- `queued`
- `processing`
- `completed`
- `partially_completed`
- `failed`
- `cancelled`

Each job item should have its own state and error code.

### Reliability rules

- Idempotency key or equivalent duplicate-job protection.
- Retry transient failures with bounded backoff.
- Do not retry permanent validation failures automatically.
- Continue processing valid records if one record fails.
- Support safe cancellation.
- Store progress counts and downloadable reports.
- Do not hold an HTTP request open for a large batch.
- Prevent duplicate PDFs or duplicate publication events.
- Reconcile job state after worker restart.

### Generation is not publication

Maintain distinct states for:

- Draft
- Under Review
- Approved
- Published
- Suspended
- Revoked
- Superseded

A student can access only a valid, published card for the selected session. Draft or unpublished documents must never be available through public routes.

### Local folder export

Where supported, the browser may use the File System Access API only after explicit user folder selection and permission. Provide ZIP export as the reliable fallback. Never claim that files were saved unless the browser confirms the writes.

ZIP contents should include individual PDFs and a generation report. Ensure safe filenames and prevent path traversal.

---

## 13. Examination Instructions and Signatory Controls

### Instructions

- CRUD with version history.
- Global, session-specific, category-specific, or academic-scope applicability.
- Ordering and active/inactive status.
- Preview on the selected template.
- Approval identity and timestamp.
- No generic or invented policy language in production.

### Controller of Examinations

Store configurable official name, designation, approved signature asset, optional seal, effective dates, and applicable session.

- Restrict changes to explicitly authorized roles.
- Require approval before use.
- Store assets privately.
- Audit every change.
- Existing issued PDFs remain unchanged.
- Never fabricate, trace, synthesize, or imitate a real official signature.

---

## 14. QR Verification

Optional; implement only after CTU approval.

- QR code must contain an opaque, high-entropy token or secure verification URL.
- Do not encode personal data in the QR payload.
- Verification endpoint returns only CTU-approved minimum fields.
- Support valid/invalid/revoked/superseded status.
- Use rate limiting and abuse protection.
- Tokens must be non-sequential and unguessable.
- Revocation must take effect promptly.
- Do not expose photo, phone, address, date of birth, or full academic record.

---

## 15. API Design Guidance

Use versioned REST endpoints, typed request/response schemas, consistent error envelopes, pagination, and OpenAPI documentation.

Suggested route groups:

```text
/api/v1/auth/*
/api/v1/users/*
/api/v1/roles/*
/api/v1/academic/schools
/api/v1/academic/departments
/api/v1/academic/programmes
/api/v1/students
/api/v1/students/:id/photos
/api/v1/examination/categories
/api/v1/examination/sessions
/api/v1/examination/sessions/:id/registrations
/api/v1/examination/sessions/:id/timetable
/api/v1/imports
/api/v1/imports/:id/preview
/api/v1/imports/:id/commit
/api/v1/templates
/api/v1/instructions
/api/v1/signatories
/api/v1/generation-jobs
/api/v1/generation-jobs/:id
/api/v1/admit-cards
/api/v1/admit-cards/:id
/api/v1/admit-cards/:id/approve
/api/v1/admit-cards/:id/publish
/api/v1/admit-cards/:id/revoke
/api/v1/public/sessions
/api/v1/public/admit-card/lookup
/api/v1/public/admit-card/verify
/api/v1/public/admit-card/:token/download
/api/v1/audit-logs
/api/v1/integrations
/api/v1/health
```

These are proposed routes, not a mandate to expose every operation publicly. Public endpoints must be deliberately minimal.

### API standards

- Validate every input at the boundary.
- Use DTO/schema validation and explicit allowlists.
- Enforce authorization in service layer.
- Return generic public errors where necessary to prevent enumeration.
- Use cursor or page pagination consistently.
- Add request IDs and structured logs.
- Use idempotency for import commit, generation, and publication actions.
- Document status codes, permissions, and error codes.
- Never return private storage keys or unrestricted object URLs.

---

## 16. Frontend UX Requirements

### Design direction

Formal, modern university administration experience. Prioritize clarity, trust, accessibility, and efficient high-volume workflows over decorative effects.

Use official CTU logo and brand assets only when supplied/approved. Until then, use a neutral development placeholder clearly marked as non-official.

### Student screens

1. Landing/admit-card lookup.
2. Session selection where applicable.
3. Identity verification.
4. Student detail confirmation.
5. Photo upload/crop/confirmation.
6. Admit-card preview.
7. Download/print.
8. Not-found, unpublished, verification-failed, missing-photo, and support states.

### Admin screens

1. Login.
2. Dashboard.
3. Examination sessions.
4. Create/edit session.
5. XLSX/CSV upload.
6. Worksheet selection.
7. Field mapping.
8. Import preview and validation report.
9. Student repository/detail.
10. Academic hierarchy.
11. Photo management.
12. Paper/timetable management.
13. Timetable conflict report.
14. Template gallery/editor/preview/approval.
15. Examination instructions.
16. Controller/signatory settings.
17. Bulk generation setup.
18. Generation progress and report.
19. Admit-card repository.
20. Publication/revocation.
21. User and role management.
22. Integration settings.
23. Audit logs.
24. System settings.

### UI states

Every data-driven screen must handle:

- Loading.
- Empty state.
- Success.
- Validation errors.
- Permission denied.
- Network/server failure.
- Partial success.
- Retryable failure.
- Destructive action confirmation.

Use accessible labels, keyboard navigation, visible focus, sufficient contrast, semantic tables, and responsive layouts.

---

## 17. Security, Privacy, and Compliance

Treat student records and photographs as confidential personal data.

### Mandatory controls

- TLS for all network traffic.
- Encryption at rest for database, backups, and object storage.
- Private buckets/containers by default.
- Least-privilege IAM and database accounts.
- Server-side RBAC and scope checks.
- Secure session and cookie configuration.
- CSRF, XSS, SQL injection, SSRF, path traversal, and file-upload protections.
- Rate limiting and abuse detection on public lookup/download routes.
- Secrets stored in approved secret manager/environment configuration.
- No secrets in Git, frontend bundles, logs, test fixtures, or screenshots.
- Audit log for imports, edits, overrides, approvals, publication, revocation, downloads where required, signatory/template changes, and role changes.
- Data retention and deletion based on CTU-approved policy.
- Backups and tested restore procedure.
- Dependency and container vulnerability scanning.
- Security review before production launch.

### Logging rules

Do not log full enrollment numbers, phone numbers, OTPs, passwords, signatures, photos, access tokens, or complete admit-card contents. Use internal IDs or masked values.

### Privacy-by-design

- Collect only fields CTU confirms are required.
- Display minimum information to students before verification.
- Keep public verification responses minimal.
- Avoid exposing sensitive reasons for eligibility blocks to unauthenticated users.
- Use short-lived download authorization.
- Define retention periods for uploads, PDFs, logs, and temporary job artifacts.

CTU's legal/compliance team must approve the privacy notice, retention schedule, hosting, and data processing arrangements.

---

## 18. Performance and Reliability Targets

Use the PRD as the baseline and validate with actual CTU volumes.

- Student lookup target: under 2 seconds under normal load.
- Initial scale design: 10,000+ records; load-test against actual volumes.
- Initial availability target: 99.5%, subject to approved SLA.
- Bulk jobs must be asynchronous.
- One invalid student must not stop the full batch.
- Use database indexes for identifiers, session, programme, and status filters.
- Use pagination for repository screens.
- Stream large uploads/exports where practical.
- Apply worker concurrency and memory limits.
- Monitor queue depth, processing duration, failure rate, API latency, and storage usage.

Do not promise a performance target until it is measured in the approved environment.

---

## 19. Testing Strategy

Build tests throughout development, not at the end.

### Unit tests

- Identifier normalization preserves leading zeros.
- Field mapping and parser behavior.
- Date/time parsing and timezone rules.
- Eligibility gating and override audit.
- Timetable conflict detection.
- Template data binding and escaping.
- Filename collision handling.
- Authorization policies.
- QR token validation/revocation.

### Integration tests

- Authentication and RBAC.
- XLSX/CSV upload, preview, dry-run, commit, and report.
- Database transactions and unique constraints.
- Private photo upload and retrieval.
- Generation job enqueue, retry, and partial failure.
- PDF output generation and storage.
- Publication and revocation.
- Audit event creation.
- Integration adapter failure handling.

### End-to-end tests

- Admin login and create session.
- Import a fixture workbook with multiple worksheets.
- Map fields and preview validation.
- Resolve data issues and commit.
- Upload/match student photos.
- Import timetable and inspect conflicts.
- Approve session data.
- Generate sample and bulk cards.
- Verify partial failure handling.
- Approve and publish cards.
- Student verifies identity and downloads only their published card.
- Revoked card no longer verifies as valid.
- School coordinator cannot access another school's records.
- Mobile student flow works.
- A4 PDF renders without clipping.

### Required acceptance tests from PRD

Cover at least the PRD's acceptance scenarios AT-01 through AT-32, including authentication, scope, imports, identifier preservation, duplicate detection, student lookup, public verification, photos, examination categories, papers, conflicts, eligibility, templates, versioning, individual/bulk PDFs, partial failure, ZIP/folder export, publication/revocation, instructions, signatory, QR, audit logs, A4 print, mobile, and backup restore.

### Test data

Use synthetic fixtures only. Never commit real student records, real photographs, real signatures, production exports, or actual credentials.

---

## 20. Development Phases and Exit Criteria

Implement in phases. Do not skip policy and security foundations.

### Phase 0 — Repository and requirements discovery

- Inspect repository and existing architecture.
- Read full PRD.
- Identify confirmed vs unconfirmed requirements.
- Create architecture decision records for major choices.
- Confirm development environment and commands.
- List CTU dependencies and blockers.

**Exit:** Architecture plan, repository map, setup instructions, open-question register.

### Phase 1 — Project foundation

- App structure, TypeScript strict mode, lint/format.
- Environment configuration and secrets handling.
- Database schema and migrations.
- Logging, health checks, error handling.
- CI checks and baseline tests.

**Exit:** Clean install, migration, lint, typecheck, test, and build all pass.

### Phase 2 — Authentication and academic master

- Admin authentication.
- Roles, permissions, scope.
- Academic hierarchy CRUD.
- Audit framework.

**Exit:** RBAC and scope tests pass; unauthorized access is denied server-side.

### Phase 3 — Examination sessions and imports

- Session/category management.
- XLSX/CSV parsing.
- Multi-sheet selection and field mapping.
- Dry-run, validation, reconciliation, commit, reports.
- Import history and audit.

**Exit:** Fixture workbooks import correctly with identifier preservation and no silent overwrites.

### Phase 4 — Student photos and timetable

- Individual/bulk photo management.
- Paper registration and timetable import.
- Conflict detection and versioning.
- Approval workflow.

**Exit:** Photos are private; timetable conflicts and version changes are traceable.

### Phase 5 — Templates and PDF generation

- Versioned template system.
- Sample-card preview.
- PDF rendering and validation.
- Private PDF storage.
- Generation job queue and reports.

**Exit:** Individual and bulk PDF generation works, including partial failures and A4 print tests.

### Phase 6 — Approval, publication, and student portal

- Approval and publication states.
- Student lookup and approved verification.
- Published card download/print.
- Revocation/supersession.
- Optional QR verification only after approval.

**Exit:** Students can access only their authorized published card; revoked cards fail verification.

### Phase 7 — Hardening and deployment

- Security review and penetration test remediation.
- Load testing.
- Backup/restore rehearsal.
- Monitoring and alerts.
- Deployment automation and rollback plan.
- CTU UAT and sign-off.

**Exit:** CTU IT and Examination Department approvals are recorded; production checklist complete.

---

## 21. Definition of Done

A feature is done only when all applicable items are true:

- Requirements and edge cases are understood.
- UI and API behavior are implemented.
- Validation is performed on the server.
- Authorization and academic scope are enforced on the server.
- Loading, empty, success, and error states exist.
- Audit events exist for sensitive operations.
- Automated tests pass.
- Type checking, linting, and production build pass.
- Security implications are reviewed.
- No secrets or real student data are committed.
- Documentation and API contract are updated.
- Database migration is included and tested.
- Responsive and accessibility behavior is checked.
- CTU approval is obtained for official content/policy-dependent behavior.
- Deployment and rollback behavior are verified where relevant.

---

## 22. Required Project Documentation

Maintain these documents as implementation evolves:

- `README.md` — setup, scripts, environment, local run.
- `AGENT.md` — this instruction file.
- `docs/architecture.md` — system components and data flows.
- `docs/data-dictionary.md` — canonical field definitions and constraints.
- `docs/api.md` or generated OpenAPI spec.
- `docs/security.md` — threat model and security controls.
- `docs/deployment.md` — environments, hosting, release, rollback.
- `docs/operations.md` — monitoring, backups, recovery, support.
- `docs/ctu-open-questions.md` — decisions requiring CTU confirmation.
- `docs/decisions/` — architecture decision records.

Update documentation when behavior changes; do not leave stale instructions.

---

## 23. CTU Open Questions — Do Not Guess

Track these as blockers or configuration decisions:

1. Is SmartExam authoritative for admit-card issuance and examination registration?
2. What is the role of UCanAssess in the required data flow?
3. Is there a separate student ERP/master system?
4. Are supported APIs, read-only views, or secure exports available?
5. What is the official admit-card PDF/sample and required field list?
6. What is the official CTU logo/brand guideline package?
7. Which enrollment/roll identifiers are unique, and within what scope?
8. How are re-appear/backlog papers represented?
9. Are theory and practical papers shown differently?
10. Is centre/room allocation required?
11. What is the authoritative eligibility/no-dues source?
12. What is the approved override process?
13. Which identity verification method should students use?
14. Is student photo upload permitted, or must the portal use existing approved photos?
15. Who approves templates, instructions, signatory assets, and publication?
16. Is QR verification required?
17. What is the data retention/deletion policy?
18. What hosting region, domain, and cloud account are approved?
19. What are the required backup, RPO, RTO, and availability targets?
20. What is the official grievance/helpdesk destination?

If these are unanswered, build safe abstractions and development placeholders; do not invent production answers.

---

## 24. Agent Execution Protocol

At the start of each task:

1. State the intended outcome internally in concrete acceptance criteria.
2. Inspect the relevant files and current implementation.
3. Identify affected modules, schema, API, UI, and tests.
4. Check whether the change touches official policy, private data, authorization, or irreversible state.
5. Implement the smallest complete vertical slice.
6. Add/update tests.
7. Run relevant checks and inspect failures.
8. Update documentation.
9. Summarize files changed, behavior implemented, tests run, and remaining blockers.

Before changing database schema:

- Inspect current schema and migration history.
- Prefer additive, backward-compatible migrations.
- Never edit an already-applied migration.
- Include indexes, constraints, and rollback considerations.
- Do not drop or rewrite production data.

Before implementing integrations:

- Obtain CTU-approved interface documentation and credentials through secure channels.
- Create an adapter boundary.
- Use sandbox/test credentials first.
- Add timeouts, retries, idempotency, and observability.
- Never scrape or reverse-engineer a private portal as a shortcut.

Before publication or revocation features:

- Verify role permissions.
- Require explicit confirmation.
- Capture reason/approver.
- Record audit events.
- Ensure public state changes are consistent and recoverable.

### Final response format after a coding task

Report:

- **Implemented:** concise feature summary.
- **Files changed:** important paths.
- **Validation:** exact tests/checks run and results.
- **Open items:** CTU approvals, missing credentials, or unresolved policy questions.
- **Next step:** one logical next development task.

Never state “production ready” unless security, infrastructure, CTU UAT, policy approvals, and operational readiness have actually been completed.

---

## 25. Primary Reference

The authoritative product requirements for this implementation are in:

`CTU_Admit_Card_Portal_PRD.md`

When this instruction file and the PRD conflict, do not silently choose. Identify the conflict, preserve security and data integrity, and ask the project owner to resolve it. CTU-approved policies and technical decisions supersede assumptions in both documents.

Official public institutional reference: https://www.ctuniversity.in/

Public website information is contextual only. It does not replace written confirmation from CTU's Examination Department and IT team.
