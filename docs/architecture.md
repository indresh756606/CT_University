# Architecture Overview — CTU Admit Card Portal

## Components

1. **Web Client (`apps/web`)**: React 18 + Vite + TypeScript + Tailwind CSS using the exact Stitch design palette (`#781F00` primary, `#FBF9F5` surface, `Outfit` / `Source Sans 3` / `JetBrains Mono` typography).
   - **Public Student Portal (`/`)**: Rate-limited lookup, identity verification, read-only detail confirmation, policy-gated photo upload, live HTML A4 preview, PDF download, and print.
   - **QR Verification Page (`/verify/:token`)**: Displays minimal CTU-approved validity status (`PUBLISHED`, `REVOKED`, `INVALID`) with masked enrollment identifiers.
   - **Admin Console (`/admin/*`)**: Role-scoped operations for Examination Sessions, XLSX/CSV Import Wizard, Student Records & Eligibility Overrides, Timetable Conflict Analysis, Photo Management (individual & bulk ZIP), 5 Admit Card Templates + Instructions + Signatory, Async Bulk Generation (ZIP + File System Access API folder export), Repository & Publication/Revocation, SmartExam/UCanAssess Boundary Settings, and Audit Logs.

2. **Backend API (`apps/api`)**: Node.js + Express + TypeScript + Prisma.
   - **Authentication & RBAC**: HTTP-only `SameSite=Lax` signed server sessions, `scrypt` password hashing, server-side permission matrix (`@ctu/contracts`), and `SCHOOL_COORDINATOR` school/department isolation.
   - **XLSX/CSV Staged Importer**: Magic-byte verification, ExcelJS string-preserving extraction (`00260412` never coerced to numeric), worksheet selection, canonical field mapping, repeating paper groups, dry-run validation/quarantine, transactional commit, and formula-safe CSV error reports.
   - **Private Object Storage**: Local private storage (`apps/api/storage/`) abstracted behind `PrivateStorageService` (S3-ready in production). Student photos and issued PDFs are never exposed at public static URLs.
   - **Image Pipeline**: `sharp` validates real image formats, strips EXIF metadata, and normalizes to `300x360` JPEG.
   - **PDF & Bulk Worker**: `pdfkit` renders deterministic A4 PDFs (`EnrollmentNumber.pdf`) from immutable server-side snapshots across all 5 CTU template styles, embedding photos, timetables, instructions, signatory details, and QR tokens.
