# Security & Privacy Controls

1. **Authentication & Sessions**:
   - Admin passwords hashed with Node `crypto.scrypt` and unique 16-byte random salts verified via `crypto.timingSafeEqual`.
   - Sessions stored server-side (`UserSession`) using HMAC-SHA256 token hashes, delivered via `HttpOnly`, `SameSite=Lax` cookies, with explicit logout revocation and expiry.
   - Login endpoints protected by `express-rate-limit`.

2. **Server-Side Authorization & Scope**:
   - Every `/api/v1` admin route enforces `requireAuth` and `requirePermission(...)`.
   - `SCHOOL_COORDINATOR` accounts are restricted at query and mutation layers (`assertAcademicScope` / `getScopeFilter`) to their assigned `schoolId` / `departmentId` and cannot publish, revoke, or override university-wide eligibility.

3. **Student Privacy & Non-Enumeration**:
   - Public `/admit-card/lookup` returns a generic verification prompt regardless of whether an identifier exists.
   - Ineligible students receive a generic clearance notice without exposing financial or disciplinary specifics.
   - Public QR verification (`/verify/:qrToken`) returns masked enrollment numbers (`002**0412`) and never exposes photos, phone numbers, or dates of birth.
   - Revoked cards immediately fail QR verification.

4. **File & Input Hardening**:
   - XLSX/CSV uploads verify magic bytes, enforce sheet/row/size limits, preserve identifiers as strings, and sanitize exported CSV cells against formula injection (`=`, `+`, `-`, `@`).
   - Photo uploads validate decoded image headers with `sharp`, strip EXIF metadata, and re-encode images.
   - ZIP photo imports sanitize filenames with `path.basename` and enforce entry-count limits.
   - PDF rendering runs entirely server-side from validated snapshots without evaluating client-supplied HTML or external URLs.
