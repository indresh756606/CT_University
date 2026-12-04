# CT University Admit Card Management & Generation Portal

## Product Requirements Document (PRD)

**Institution:** CT University (CTU), Ludhiana, Punjab, India\
**Product name:** CTU Admit Card Management Portal\
**Document version:** 2.0\
**Document status:** Requirements baseline for discovery and
development\
**Prepared for:** CT University\
**Primary domain:** Examination administration and student admit card
generation\
**Reference website:** https://www.ctuniversity.in/\
**Research date:** 4 December 2026

------------------------------------------------------------------------

## 1. Purpose of This Document

This PRD defines the requirements for a CT University-branded web portal
that imports student and examination information from Excel/CSV files,
generates individual and bulk admit cards, and enables students to
retrieve their admit cards online.

This version is adapted to CT University's publicly documented academic
and examination context. It uses official CTU terminology where
available and distinguishes verified public information from
implementation assumptions that must be confirmed by CTU's Examination
Department and IT team.

The portal is intended to support CTU's examination operations. It must
not be assumed to replace CT University's existing examination
platforms, student information systems, or official admit-card release
processes. Integration with existing systems is a discovery and approval
requirement.

## 2. Institutional Context: CT University

### 2.1 Verified institutional identity

  Item               Publicly listed information
  ------------------ ---------------------------------------------------------
  Institution        CT University
  Abbreviation       CTU
  Location           NH-5, Ferozepur Road, Ludhiana, Punjab -- 142024, India
  Official website   https://www.ctuniversity.in/
  General email      info@ctuniversity.in
  Public helpline    +91-9914511016
  Toll-free number   1800-137-7777

The institution's official website identifies CT University at NH-5,
Ferozepur Road, Ludhiana, Punjab. Contact details must be reconfirmed
with the university before being hardcoded into production PDFs or
portal footers.

### 2.2 Publicly listed academic schools

CT University's website lists the following schools/academic areas:

1.  School of Engineering and Technology
2.  Computer Science and Engineering & Computer Applications
3.  Civil Engineering
4.  Mechanical Engineering
5.  Applied Sciences
6.  School of Management Studies
7.  School of Hotel Management, Airlines and Tourism
8.  School of Law
9.  School of Design and Innovation
10. School of Pharmaceutical Sciences
11. School of Allied and Healthcare
12. School of Social Sciences and Liberal Arts

The university website also groups academic areas and programme
offerings into diploma, undergraduate, postgraduate, certificate, and
doctoral/research pathways.

**Product rule:** These names are initial reference values, not a
permanently hardcoded course catalogue. The portal must allow
CTU-authorized administrators to maintain the current official school,
department, programme, course, and programme-version hierarchy.

### 2.3 CTU examination ecosystem and implications

CTU's public Examination and Results page describes an examination
ecosystem involving **SmartExam** and **UCanAssess**. The page describes
functions across examination activities, including online examinations,
question bank management, examination forms, admit card release,
results, marksheets, digital evaluation, on-screen marking, and question
paper distribution.

This creates an important system-design requirement:

-   The proposed portal must be treated as a CTU-specific admit card
    workflow or approved supporting module.
-   During discovery, CTU IT must confirm whether SmartExam, UCanAssess,
    the University Management System, or another internal system is the
    authoritative source for student eligibility, enrollment numbers,
    examination registration, paper registration, timetable, photograph,
    and admit-card status.
-   The project must investigate whether supported APIs, database views,
    secure exports, or approved integration mechanisms exist.
-   No API, database access, SSO, or integration capability is assumed
    to exist until CTU confirms it in writing.
-   If integration is unavailable or not approved, controlled XLSX/CSV
    import is the initial supported workflow.

### 2.4 Examination types and notices visible on CTU's website

CTU's public Examination Notices page lists notices/categories
including:

-   End Term Examination.
-   Re-appear Examination.
-   Summer Term Examination.
-   Examination Form Notice.
-   Mid Term Examination.
-   Rechecking and Re-evaluation.
-   Special Examination.
-   Question Paper Setting.
-   Guidelines for Mid Term Question Papers.
-   Reappear/Backlog circulars.

The portal must support configurable examination categories and must not
assume that every examination is a standard end-term semester
examination.

### 2.5 Examination policy context

CTU's public Examination and Results page describes internal and
external assessment components, theory and practical assessment,
grading, attendance-related rules, summer-semester provisions, and other
academic evaluation information.

These policies are context for the institution, but most of them are not
admit-card fields. The portal must not calculate eligibility, passing
status, attendance eligibility, fee clearance, or examination permission
by inferring rules from public webpage text.

**Eligibility must come from an authoritative CTU-approved source or a
formally approved rule configuration.** Any rule affecting whether a
student can receive an admit card must be confirmed by the Examination
Department and approved by the appropriate university authority.

### 2.6 Existing examination grievance workflow

CTU publicly describes an Examination Grievances Portal where students
register and log in to raise examination-related concerns and see
assignment/resolution information. The admit card portal should provide
a link to the official grievance channel or the currently approved
examination helpdesk. It should not recreate the grievance workflow
unless separately requested.

## 3. Product Vision

Create a secure, reliable, CTU-branded admit card portal that enables
the Examination Department to prepare and distribute accurate
examination admit cards efficiently across CTU's schools, programmes,
departments, batches, semesters, and examination types.

The system should support: - Student self-service lookup and download. -
Administrator-controlled data import and validation. - Multiple
examination sessions and categories. - Course/department-aware
examination schedules. - Student photograph management. - Multiple
university-approved admit card templates. - Individual and bulk PDF
generation. - Search, export, print, and controlled regeneration. -
Examination instructions and Controller of Examinations details. -
Auditability and secure handling of student information. - Future
integration with CTU's approved examination/student information systems.

## 4. Product Goals and Success Metrics

### 4.1 Goals

1.  Reduce manual preparation of individual admit cards.
2.  Provide students with a reliable self-service download experience.
3.  Support multi-school, multi-programme and multi-examination
    operations.
4.  Import student and examination data from XLSX/CSV.
5.  Preserve the accuracy of student and paper-registration information.
6.  Generate consistent, print-ready PDFs.
7.  Support large bulk generation jobs without blocking the admin
    interface.
8.  Provide administrators with transparent validation and generation
    reports.
9.  Allow authorized officials to manage templates, instructions,
    signatures and publication.
10. Establish a clear path to integration with CTU's existing
    examination ecosystem.

### 4.2 Initial success metrics

  -----------------------------------------------------------------------
  Metric                              Target
  ----------------------------------- -----------------------------------
  Student lookup                      Under 2 seconds under normal
                                      operating load

  Student self-service flow           Under 1 minute when verification
                                      and photo are ready

  Import transparency                 Preview and validation report
                                      before committing data

  Bulk generation                     Process eligible records
                                      asynchronously

  Partial failure handling            One invalid record must not stop
                                      the complete job

  PDF accuracy                        All verified student and
                                      examination fields match approved
                                      source data

  Print output                        A4 print-ready PDF without clipping

  Security                            No public exposure of private
                                      student photos or PDFs

  Auditability                        All important admin changes and
                                      publication actions are logged

  Availability                        Initial target 99.5%, subject to
                                      approved infrastructure and SLA
  -----------------------------------------------------------------------

Targets must be validated by load testing and the final infrastructure
plan.

## 5. Stakeholders and User Roles

### 5.1 Stakeholder groups

-   Controller of Examinations / Examination Department.
-   Registrar or other authorized university approver, where applicable.
-   CTU IT / ERP / application support team.
-   School/Department examination coordinators.
-   Authorized data-entry or examination operations staff.
-   Students.
-   University management and compliance stakeholders.

The exact reporting structure, titles, and approval delegation must be
confirmed by CTU.

### 5.2 Roles

#### A. Student

-   Enter Enrollment Number or Roll Number.
-   Complete identity verification.
-   View limited matching student details.
-   Upload or confirm a passport-size photograph if required.
-   Preview admit card.
-   Download and print the published admit card.
-   Access the official examination helpdesk/grievance link.

Students must not be able to edit their academic record, course, paper
registration, examination schedule, eligibility status, or official
instructions.

#### B. Super Administrator / CTU IT Administrator

-   Manage system configuration and admin accounts.
-   Configure integrations and security settings.
-   Manage role permissions.
-   Configure institution branding.
-   View audit logs and system health.
-   Manage retention and backup configuration.

#### C. Controller of Examinations / Examination Administrator

-   Create and manage examination sessions.
-   Import student and examination data.
-   Validate and approve data.
-   Manage examination instructions.
-   Configure controller details and signature.
-   Select templates.
-   Generate individual and bulk admit cards.
-   Approve and publish admit cards.
-   Revoke or supersede cards where authorized.
-   Search, download, export, and regenerate cards.

#### D. School/Department Examination Coordinator

Optional role, subject to CTU approval: - View students and examination
records for assigned school/department only. - Upload or validate
assigned data. - Review student photos and timetable entries. - Flag
discrepancies for Examination Department review. - Preview draft
cards. - No university-wide publication or template changes unless
explicitly granted.

#### E. Controller signature identity

The Controller of Examinations' name, designation and signature are
configurable official document data. A separate login for the Controller
is optional and must be approved by CTU.

## 6. Application Structure

The application consists of:

1.  Public Student Admit Card Portal.
2.  Secure Admin Dashboard.
3.  Optional School/Department Coordinator workspace.
4.  Public Admit Card Verification page, if QR verification is approved.

### 6.1 Public student portal

The student-facing page should display: - Official CT University logo
and approved branding. - CT University name. - Examination/session name
when published. - Admit Card Download heading. - Enrollment Number /
Roll Number field. - Approved verification flow. - Photograph upload or
confirmation. - Generate/Download Admit Card action. - Examination
helpdesk/grievance link. - Official footer/contact details approved by
CTU.

The portal must not display draft examination sessions or unpublished
admit cards.

### 6.2 Student workflow

1.  Student opens the official CTU admit card portal.
2.  Student selects the active examination session if more than one is
    published, or the session is preselected.
3.  Student enters Enrollment Number or Roll Number.
4.  System performs a rate-limited lookup.
5.  Student completes the configured verification step.
6.  System displays only the minimum student details needed for
    confirmation.
7.  Student uploads a photograph if no approved photograph exists or if
    CTU policy requires a fresh upload.
8.  The system validates and previews the photo.
9.  System displays the admit card preview.
10. Student generates/downloads the PDF.
11. Student can print the PDF.
12. System records the download/generation event according to CTU
    retention policy.

### 6.3 Admin navigation

Recommended navigation: 1. Dashboard 2. Examination Sessions 3. Import
Student Data 4. Import Timetable / Paper Data 5. Import Validation &
Reconciliation 6. Student Records 7. School & Programme Structure 8.
Student Photos 9. Admit Card Templates 10. Examination Instructions 11.
Controller of Examinations 12. Bulk Generation 13. Admit Card Repository
14. Publication & Revocation 15. Integration Settings 16. User & Role
Management 17. Audit Logs 18. System Settings

## 7. Examination Session Management

### 7.1 Examination session fields

Each session should support: - Examination session name. - Academic
year/session. - Examination category. - Semester/term/year, where
applicable. - Applicable school(s). - Applicable programme(s). -
Applicable batch(es). - Applicable student cohorts. - Examination start
and end dates. - Admit card publication date/time. - Student download
availability start/end, if required. - Session status. - Internal
reference/circular number, if required. - Notes and approval reference.

### 7.2 Configurable examination categories

Initial categories should include CTU terminology found in public
notices: - End Term Examination. - Re-appear Examination. - Summer Term
Examination. - Mid Term Examination. - Special Examination.

The system should allow CTU to add or rename categories. Do not hardcode
the list as exhaustive.

### 7.3 Session lifecycle

Recommended states: 1. Draft 2. Data Imported 3. Validation Required 4.
Under Examination Department Review 5. Approved for Generation 6.
Generated 7. Approved for Publication 8. Published 9. Suspended 10.
Archived

Only authorized roles can advance a session through approval/publication
states.

### 7.4 Eligibility and no-dues policy

The public CTU website references examination forms and a "No Dues Slip
for Exam" notice. This does not establish the detailed eligibility logic
or whether every programme/session uses the same clearance process.

Requirements: - Provide an eligibility/status field supplied by an
approved authoritative CTU source. - Support optional integration or
import of examination form/fee/no-dues status if CTU authorizes it. - Do
not infer eligibility from fee status, attendance, grades, or public
webpage text. - Do not generate/publish a card for a student marked
ineligible by the approved source unless an authorized override is
recorded. - Record override reason, approving official, timestamp, and
affected student/session. - Display a clear internal reason code to
administrators. - Public student-facing errors should avoid disclosing
sensitive financial or disciplinary details.

## 8. Student and Academic Data Model

### 8.1 Student identity fields

The data model should support the following fields when supplied and
approved by CTU:

-   Internal student ID.
-   Enrollment Number.
-   University Roll Number.
-   Student Name.
-   Father/Guardian Name, if CTU requires it on the card.
-   Mother Name, if CTU requires it.
-   Date of Birth, only if required.
-   Gender, only if required.
-   Student photograph.
-   Programme/Course.
-   School.
-   Department.
-   Batch/Admission Year.
-   Semester/Year.
-   Study mode, if applicable.
-   Student status.
-   Examination eligibility/status.
-   Contact details for verification, stored securely and not displayed
    on public cards unless approved.

The exact admit card fields must be confirmed using an official CTU
sample admit card.

### 8.2 Academic hierarchy

Support a configurable hierarchy such as:

`University → School → Department/Discipline → Programme → Programme Version/Regulation → Batch → Semester/Year → Student`

This hierarchy must be flexible because CTU's academic structure
includes different schools and programme types.

### 8.3 Identifiers and uniqueness

-   Use an internal UUID as the database primary key.
-   Enrollment number should be unique within CTU's approved student
    identity scope.
-   Roll number uniqueness must be defined by CTU, potentially within an
    examination/session.
-   Preserve leading zeros and alphanumeric identifiers.
-   Do not convert enrollment/roll numbers to numeric types during Excel
    import.
-   Detect duplicates and require review.
-   Do not assume one student has only one active programme or one
    examination registration unless confirmed by CTU.

## 9. XLSX and CSV Import

### 9.1 Supported formats

-   `.xlsx`
-   `.csv`

The importer must support: - Multiple worksheets. - Worksheet
selection. - Header detection. - Field mapping. - Repeating examination
paper groups. - Large files within configured limits. - Preview and
validation. - Dry-run mode. - Import history. - Error report download.

### 9.2 Import sources

The initial release supports controlled manual uploads. Later
integration options may include: - Approved SmartExam export. - Approved
UCanAssess export. - Approved University Management System export. -
Approved examination registration/timetable export. - Approved API
integration.

Do not scrape private portals or access internal systems without written
CTU authorization.

### 9.3 Canonical student fields

  Canonical field        Description
  ---------------------- ---------------------------------------------
  Enrollment Number      University enrollment identifier
  Roll Number            Examination/university roll number, if used
  Student Name           Official student name
  Father/Guardian Name   Optional official identity field
  Programme              Official programme name/code
  School                 CTU school
  Department             Department/discipline
  Batch                  Admission/cohort year
  Semester/Year          Current examination level
  Student Status         Active/inactive/other approved status
  Eligibility Status     Approved eligibility value
  Photo Reference        Approved photo object reference

### 9.4 Canonical examination paper fields

Each student may have multiple paper entries:

-   Examination Date.
-   Day.
-   Start Time.
-   End Time or duration.
-   Subject/Paper Code.
-   Subject/Paper Title.
-   Semester/Year.
-   Examination Type.
-   Examination Centre/Room, if applicable.
-   Practical/Theory classification, if supplied.
-   Additional approved paper-specific note.

The system must not assume all student rows have the same number of
paper groups.

### 9.5 Import workflow

1.  Admin uploads XLSX/CSV.
2.  Application validates file type, size and integrity.
3.  For XLSX, application lists all worksheets.
4.  Admin chooses worksheets to import.
5.  Application detects headers.
6.  Admin maps source fields to canonical fields.
7.  Application parses student identity and examination entries.
8.  Application validates data and checks duplicates.
9.  Application reconciles school/programme/session references.
10. Admin reviews row-level issues and sample records.
11. Admin chooses import mode.
12. Admin confirms import.
13. Application stores the import batch and results.
14. Admin downloads the import report.

### 9.6 Import modes

-   **Create new:** Add records not already present.
-   **Update existing:** Update matched records after preview.
-   **Upsert with review:** Add new records and present changes to
    existing records for approval.
-   **Dry run:** Validate without saving.
-   **Session-specific import:** Associate records/papers with a
    selected examination session.

### 9.7 Validation rules

  Condition                           Expected behavior
  ----------------------------------- ------------------------------------------
  Missing enrollment number           Reject/quarantine row
  Missing student name                Flag invalid row
  Duplicate enrollment in same file   Report and require resolution
  Existing student match              Offer update/skip/review
  Missing programme mapping           Flag for school/department review
  Unknown school/department           Do not auto-create without authorization
  Invalid date/time                   Flag the affected paper row
  Empty paper group                   Ignore
  Incomplete paper entry              Flag for review
  Duplicate paper entry               Report possible duplicate
  Student with no paper entries       Flag for examination review
  Unmapped columns                    Show mapping warning
  Empty worksheet                     Skip with warning
  Unsupported/corrupt workbook        Reject with actionable error

### 9.8 Import preview and reports

Display: - Uploaded file name. - Selected worksheet(s). - Rows
detected. - New students. - Existing students. - Updates proposed. -
Duplicate records. - Invalid records. - Examination paper entries. -
Unmapped columns. - Unknown programmes/departments. - Students without
papers. - Sample student and timetable preview.

No data should be committed until an authorized admin confirms.

## 10. Examination Paper and Timetable Management

### 10.1 Timetable features

-   Import paper entries from XLSX/CSV.
-   Associate papers with a session and student registration.
-   Support multiple papers per student.
-   Support different date/time slots.
-   Support theory and practical entries if required.
-   Support examination centre/venue/room if supplied.
-   Support course/semester-specific timetable.
-   Allow authorized corrections.
-   Preserve original import values and record changes.
-   Show conflict reports.

### 10.2 Conflict checks

The system should flag: - Same student assigned to overlapping
examination slots. - Duplicate paper code for the same
student/session. - Missing date/time. - Missing subject title. - Student
programme/semester mismatch. - Paper not mapped to the selected
session. - Conflicting venue/room assignment, if venue data is used.

Conflict detection is advisory unless CTU approves automatic blocking
rules.

### 10.3 Timetable approval

Before admit card generation: - Admin reviews timetable summary. -
System shows unresolved errors and warnings. - Authorized Examination
Department user approves the timetable. - Approved timetable is
versioned. - Any later change requires a new version and impact report.

## 11. Student Photograph Management

### 11.1 Individual upload

-   Student may upload a passport-size photo if CTU policy permits.
-   Admin can upload/replace photo.
-   Photo is linked to the internal student record.
-   System validates image type, dimensions, and size.
-   Crop/position preview is available.
-   Photo approval status is recorded.

### 11.2 Bulk photo upload

Support ZIP upload with filenames matching enrollment number or another
CTU-approved key.

Example:

``` text
ctu-student-photos/
    CTU202600123.jpg
    CTU202600124.jpg
    CTU202600125.png
```

Workflow: 1. Upload ZIP. 2. Scan image files. 3. Extract filename key.
4. Match to student record. 5. Validate file and image dimensions. 6.
Show matched/unmatched/duplicate/invalid files. 7. Admin reviews and
confirms. 8. Store approved images privately.

### 11.3 Photo policy

Configurable policies: - Photo required for all students. - Use existing
approved student photo. - Allow student to upload or replace photo. -
Admin-only photo upload. - Exclude records without approved photos. -
Allow no-photo card only where CTU has approved that template/policy.

Missing photos must be reported; they must not be silently ignored.

## 12. Admit Card Template Management

### 12.1 Initial templates

Provide at least five CTU-branded template options:

1.  CTU Classic University.
2.  CTU Modern Professional.
3.  CTU Premium Academic.
4.  CTU Minimal Print.
5.  CTU Detailed Examination Schedule.

Templates are design starting points. The official CTU logo, colours,
wording, layout, seals, signatures and document conventions must be
approved by CTU before production.

### 12.2 Template fields

Potential fields, subject to the approved CTU sample: - CT University
name and official logo. - University address. - Examination category. -
Examination session/academic year. - Student name. - Enrollment
number. - Roll number. - Father/Guardian name, if required. -
Programme/course. - School/department. - Semester/year. - Student
photograph. - Examination paper timetable. - Centre/venue/room, if
applicable. - Instructions. - Controller of Examinations
name/designation/signature. - Authorized seal. - QR verification code,
if approved. - Document issue/version details.

### 12.3 Template controls

Admin can: - Preview all templates. - Select default template. - Assign
template by examination session. - Assign different templates by
school/programme if approved. - Configure supported typography, colours
and layout options. - Upload approved logo/seal/signature assets. -
Preview using a real test record. - Lock an approved template version.

### 12.4 Template versioning

Every generated PDF must record: - Template ID. - Template version. -
Examination session ID/version. - Student record version. - Timetable
version. - Generation timestamp.

Editing a template must not silently alter previously issued PDFs.

## 13. Admit Card Generation

### 13.1 Individual generation by admin

1.  Search student.
2.  Select examination session.
3.  View eligibility and paper registrations.
4.  Review photo.
5.  Select approved template.
6.  Preview.
7.  Generate PDF.
8.  Download or print.

### 13.2 Student self-service generation

1.  Enter Enrollment Number or Roll Number.
2.  Complete verification.
3.  Select published examination session if needed.
4.  Confirm displayed student information.
5.  Upload/confirm photo according to policy.
6.  Preview.
7.  Download/print.

The student must not be able to change official data.

### 13.3 Bulk generation

Admin can select: - All eligible students in a session. - Selected
students. - School. - Department. - Programme. - Batch. -
Semester/year. - Examination category. - Students without a current
card. - A saved filter.

Workflow: 1. Select examination session. 2. Select population/filter. 3.
Select template or approved template mapping. 4. Run validation. 5.
Review eligible, blocked and warning records. 6. Preview sample cards.
7. Confirm generation. 8. Start background generation job. 9. Monitor
progress. 10. Review result report. 11. Download ZIP or save to selected
folder.

### 13.4 Eligibility and approval gates

Generation and publication are separate operations.

-   A draft PDF may be generated for internal review.
-   A student-facing card must not be available until the session is
    approved and published.
-   Eligibility status must come from an approved source.
-   Any authorized override must record the reason and approver.
-   A failed validation must not be silently bypassed.
-   The portal must distinguish generated, approved, published, revoked
    and superseded cards.

### 13.5 Background job requirements

-   Use queue-based processing for large batches.
-   Do not keep the browser request open for the entire job.
-   Show queued/processing/completed/partially
    completed/failed/cancelled states.
-   Show processed count and progress percentage.
-   Allow retry of failed items.
-   Avoid duplicate jobs on repeated clicks.
-   Preserve job reports.
-   Continue processing valid records when one record fails.
-   Support cancellation where safe.
-   Use idempotent processing where practical.

## 14. PDF Output, Download and Print

### 14.1 PDF specification

  Parameter           Requirement
  ------------------- --------------------------------------------
  Format              PDF
  Default page size   A4
  Orientation         Portrait by default; template configurable
  Output              Print-ready
  Photo               Embedded image
  Fonts               Embedded or PDF-safe
  Margins             Template controlled
  Timetable           Readable and aligned
  Filename            EnrollmentNumber.pdf
  Metadata            Session, template and generation version

### 14.2 Student actions

-   Preview.
-   Download PDF.
-   Print.

### 14.3 Admin actions

-   Download individual PDF.
-   Download selected PDFs.
-   Download all generated PDFs as ZIP.
-   Save individual PDFs to a selected local folder where supported.
-   Regenerate.
-   View version history.
-   Revoke/supersede where authorized.

### 14.4 Local folder export

Where supported, use the browser File System Access API: 1. Admin
chooses the destination folder. 2. Browser requests permission. 3.
Portal writes individual PDFs. 4. Files use enrollment number as the
filename. 5. Portal reports successful and failed writes.

A website cannot silently browse or write to arbitrary local folders.
Explicit user selection and browser permission are required.

Fallback: - Create a ZIP archive containing individual PDFs and a
generation report. - Offer normal downloads on browsers/devices without
folder-picker support. - Never report a file as saved unless the browser
confirms the write.

### 14.5 Filename collisions

If enrollment number is missing or duplicated: - Block the conflicting
export item pending resolution. - Do not overwrite another student's
file. - Allow an explicitly approved alternate filename pattern, such as
`EnrollmentNumber_RollNumber.pdf`. - Include any naming exception in the
export report.

## 15. Examination Instructions

Admin can: - Add/edit/delete instructions. - Reorder instructions. -
Enable/disable instructions. - Apply global instructions. - Apply
session-specific instructions. - Apply category-specific instructions. -
Preview them on the selected template.

Instructions must be approved by CTU's Examination Department. Do not
copy generic examination rules as official policy without approval.

Recommended data fields: - Instruction title (optional). - Instruction
text. - Language. - Display order. - Applicable
session/category/school. - Active status. - Version. - Approved by. -
Approval timestamp.

Support English as a baseline. Punjabi/Hindi or additional language
versions may be enabled if CTU provides approved translations.

## 16. Controller of Examinations and Official Signatory

Configurable fields: - Name. - Official designation. - Signature
image. - Optional official seal. - Signature validity/effective date. -
Applicable examination session. - Optional alternate authorized
signatory.

Requirements: - Only authorized roles can update official signatory
information. - Changes require audit logging. - Preview before use. -
Signature assets stored privately. - Existing PDFs remain unchanged
unless explicitly regenerated. - The system must not fabricate or
synthesize official signatures.

## 17. Admit Card Verification and QR Code

Optional but recommended, subject to CTU approval.

Each published admit card may include a unique QR code containing an
opaque verification token or secure verification URL.

Verification page should show only approved information: - Valid /
Invalid / Revoked status. - CTU identity. - Examination session. -
Student name or masked name, as approved. - Masked enrollment/roll
number. - Programme. - Issue/version reference.

Do not expose private photos, phone numbers, addresses, dates of birth,
or full academic records.

Authorized admins can revoke/supersede a card. A revoked card's
verification page must clearly show invalid status.

## 18. Search and Admit Card Repository

Search/filter by: - Student name. - Enrollment number. - Roll number. -
School. - Department. - Programme. - Batch. - Semester/year. -
Examination session. - Examination category. - Eligibility status. -
Photo status. - Generation status. - Publication status. - Template.

Table columns: - Student name. - Enrollment number. - Roll number. -
School. - Programme. - Semester/year. - Photo status. - Eligibility
status. - Card status. - Template/version. - Generated timestamp. -
Actions.

Actions: - View record. - Preview card. - Download. - Print. -
Regenerate. - View history. - Revoke/supersede, if authorized.

Support pagination, sorting, combined filters, bulk selection and
export.

## 19. Notifications and Error Handling

Examples:

  -----------------------------------------------------------------------
  Scenario                            Message
  ----------------------------------- -----------------------------------
  Student not found                   No matching student record found.
                                      Verify the details or contact the
                                      Examination Department.

  Session not published               Admit cards are not currently
                                      available for this examination.

  Verification failed                 Verification could not be
                                      completed. Try again or contact the
                                      official helpdesk.

  Photo missing                       An approved photograph is required
                                      for this admit card.

  Invalid photo                       Upload an accepted image format
                                      within the permitted size.

  Import complete                     Import completed. Review the
                                      validation report.

  Duplicate record                    Duplicate enrollment/roll number
                                      detected. Review before importing.

  Timetable conflict                  One or more examination entries
                                      need review.

  Generation complete                 Admit card generation completed.

  Partial generation                  Some records could not be
                                      generated. Download the failure
                                      report.

  Card revoked                        This admit card is no longer valid.
                                      Contact the Examination Department.
  -----------------------------------------------------------------------

Bulk report should include: - Total selected. - Eligible. - Blocked. -
Generated successfully. - Failed. - Missing photos. - Timetable
errors. - Duplicate identifiers. - Export failures. - Retryable
failures. - Downloadable CSV report.

## 20. Integration Requirements and Discovery

### 20.1 Integration principle

CTU's public website references SmartExam and UCanAssess as part of its
examination ecosystem. The proposed portal must first establish the
authoritative system of record and integration boundaries.

### 20.2 Discovery questions for CTU IT

1.  Is SmartExam the authoritative source for examination registration
    and admit-card issuance?
2.  Is UCanAssess used for any data needed by this portal?
3.  Is the University Management System the authoritative student
    master?
4.  Does CTU have supported APIs or approved database views?
5.  Can student photos be retrieved through an approved service?
6.  Where is examination eligibility/no-dues status maintained?
7.  How are roll numbers assigned and scoped?
8.  How are re-appear/backlog paper registrations represented?
9.  How are practical and theory papers represented?
10. Is centre/room allocation required on admit cards?
11. Is there an official sample admit card and brand guideline?
12. Who approves templates, instructions, and signatories?
13. Is student OTP delivery available through an approved SMS provider?
14. Does CTU require SSO or integration with existing student login?

### 20.3 Integration modes

Preferred order: 1. Approved API integration. 2. Approved read-only
database view/service. 3. Scheduled secure data export/import. 4. Manual
controlled XLSX/CSV upload as fallback.

No scraping, credential sharing, direct production database edits, or
undocumented integrations are permitted.

### 20.4 Source-of-truth matrix

  -------------------------------------------------------------------------------
  Data                    Preferred authoritative source  Fallback
  ----------------------- ------------------------------- -----------------------
  Student identity        CTU student master/approved ERP Approved student
                                                          XLSX/CSV

  Enrollment number       CTU student master              Approved import

  Roll number             CTU examination system          Approved examination
                                                          import

  Programme/school        CTU academic master             Admin-managed mapping

  Paper registration      SmartExam/UCanAssess/approved   Session-specific import
                          exam source                     

  Timetable               Approved examination schedule   Timetable import

  Eligibility/no-dues     CTU-approved eligibility source Approved status import

  Student photograph      CTU-approved photo source       Student/admin upload

  Instructions            Examination Department approval Admin entry with
                                                          approval

  Controller/signatory    CTU-authorized official         Admin configuration
                                                          with approval
  -------------------------------------------------------------------------------

## 21. Technical Architecture

### 21.1 Recommended stack

  -----------------------------------------------------------------------
  Layer                               Recommended technology
  ----------------------------------- -----------------------------------
  Frontend                            React + TypeScript

  Styling                             Tailwind CSS

  UI components                       Shadcn UI or CTU-approved design
                                      system

  Backend                             Node.js with NestJS or Express

  Database                            PostgreSQL

  ORM                                 Prisma

  Authentication                      Secure server-side sessions /
                                      approved SSO

  Excel processing                    ExcelJS

  CSV processing                      PapaParse or server-side parser

  PDF generation                      Puppeteer / headless Chromium

  Image processing                    Sharp

  QR generation                       qrcode library

  File storage                        Private AWS S3 or approved object
                                      storage

  Background jobs                     Redis + BullMQ

  Hosting                             AWS or CTU-approved cloud

  Frontend hosting                    Netlify only if approved by CTU IT;
                                      otherwise AWS/static hosting

  Monitoring                          CloudWatch or approved monitoring
                                      platform

  Secrets                             AWS Secrets Manager or approved
                                      secret vault
  -----------------------------------------------------------------------

Final technology choices must be approved by CTU IT and comply with the
university's hosting, procurement, security, and data-governance
requirements.

### 21.2 High-level architecture

``` mermaid
flowchart TB
    S[Student Browser] --> W[CTU Student Portal]
    A[Admin / Examination Staff] --> D[CTU Admin Dashboard]
    W --> API[Backend API]
    D --> API
    API --> AUTH[Authentication / RBAC / SSO]
    API --> INT[Approved CTU System Integration Layer]
    INT --> SYS[SmartExam / UCanAssess / Student System]
    API --> DB[(PostgreSQL)]
    API --> IMP[Excel / CSV Import Service]
    API --> PHOTO[Private Photo Storage]
    API --> QUEUE[Background Job Queue]
    QUEUE --> PDF[Admit Card Generation Service]
    PDF --> TPL[Approved CTU Templates]
    PDF --> STORE[Private PDF Storage]
    STORE --> DL[Secure Download / ZIP / Print]
    API --> AUDIT[Audit Log and Monitoring]
```

### 21.3 Deployment options

**Option A: AWS-based deployment** - CloudFront for delivery, if
approved. - S3 for static frontend and private file storage. - ECS/EC2
for backend and PDF generation. - RDS PostgreSQL. - Redis-compatible
queue service. - CloudWatch monitoring. - Secrets Manager.

**Option B: Netlify frontend + AWS backend** - Netlify for frontend
only, subject to CTU approval. - AWS ECS/EC2 for backend and PDF
generation. - AWS RDS for database. - S3 for photos and PDFs. -
Redis-compatible background queue.

**Institutional hosting decision:** CTU IT must approve hosting region,
data residency, vendor access, backup location, network access,
domain/DNS, and security controls before production deployment.

## 22. Database Design

Recommended logical tables:

  -----------------------------------------------------------------------
  Table                               Purpose
  ----------------------------------- -----------------------------------
  `users`                             Admin/coordinator accounts

  `roles`                             Roles and permissions

  `user_scope_assignments`            School/department access boundaries

  `students`                          Student identity records

  `schools`                           CTU schools

  `departments`                       Departments/disciplines

  `programmes`                        Programme/course master

  `programme_versions`                Curriculum/regulation versions
                                      where required

  `batches`                           Admission cohorts

  `examination_sessions`              Examination sessions

  `examination_categories`            End Term, Re-appear, Summer, Mid
                                      Term, Special, etc.

  `student_exam_registrations`        Student registration/eligibility
                                      for a session

  `exam_papers`                       Paper master and paper codes

  `student_exam_papers`               Papers registered by a student in a
                                      session

  `timetable_slots`                   Date, time and venue slots

  `student_photos`                    Private photo references and
                                      approval status

  `admit_card_templates`              Template definitions

  `template_versions`                 Immutable template versions

  `exam_instructions`                 Approved instructions

  `signatory_profiles`                Controller/signatory details

  `generated_admit_cards`             Generated PDF metadata and versions

  `generation_jobs`                   Bulk generation jobs

  `generation_job_items`              Per-student job results

  `import_batches`                    Uploaded source files and import
                                      metadata

  `import_row_issues`                 Validation errors/warnings

  `integration_sync_logs`             Integration activity

  `audit_logs`                        Administrative actions

  `verification_tokens`               QR verification tokens, if enabled
  -----------------------------------------------------------------------

### 22.1 Important relationships

-   A school has multiple departments/programmes.
-   A programme may have multiple versions/regulations.
-   A programme/batch has many students.
-   A student can register for multiple examination sessions.
-   An examination session has multiple papers and timetable slots.
-   A student registration can contain multiple registered papers.
-   A student can have multiple admit card versions.
-   A template has multiple immutable versions.
-   A bulk generation job contains multiple job items.

### 22.2 Data integrity

-   Use UUID primary keys.
-   Preserve enrollment/roll identifiers as strings.
-   Use explicit unique constraints based on CTU's confirmed identifier
    policy.
-   Keep source import values for traceability.
-   Record changes to official student and timetable fields.
-   Never overwrite issued PDF history.
-   Store file metadata and object references, not public file URLs.

## 23. API Requirements (Illustrative)

Final API contract must be approved during technical design.

### Authentication and users

-   `POST /api/auth/login`
-   `POST /api/auth/logout`
-   `GET /api/auth/me`
-   `POST /api/auth/change-password`
-   `GET /api/admin/users`
-   `POST /api/admin/users`
-   `PATCH /api/admin/users/:id`

### Imports

-   `POST /api/imports`
-   `GET /api/imports`
-   `GET /api/imports/:id`
-   `POST /api/imports/:id/validate`
-   `POST /api/imports/:id/confirm`
-   `GET /api/imports/:id/report`

### Students and academic masters

-   `GET /api/students`
-   `GET /api/students/:id`
-   `POST /api/students`
-   `PATCH /api/students/:id`
-   `GET /api/schools`
-   `GET /api/departments`
-   `GET /api/programmes`

### Examination sessions and timetable

-   `GET /api/examinations`
-   `POST /api/examinations`
-   `GET /api/examinations/:id`
-   `PATCH /api/examinations/:id`
-   `POST /api/examinations/:id/approve`
-   `POST /api/examinations/:id/publish`
-   `POST /api/examinations/:id/suspend`
-   `POST /api/examinations/:id/archive`
-   `GET /api/examinations/:id/timetable`

### Photos

-   `POST /api/students/:id/photo`
-   `POST /api/photos/bulk-upload`
-   `GET /api/photos/import-jobs/:id`

### Templates and instructions

-   `GET /api/templates`
-   `POST /api/templates`
-   `POST /api/templates/:id/preview`
-   `POST /api/templates/:id/approve`
-   `GET /api/exam-instructions`
-   `POST /api/exam-instructions`

### Admit cards

-   `POST /api/admit-cards/generate`
-   `GET /api/admit-cards`
-   `GET /api/admit-cards/:id`
-   `POST /api/admit-cards/:id/regenerate`
-   `POST /api/admit-cards/:id/revoke`
-   `GET /api/admit-cards/:id/download`

### Bulk generation

-   `POST /api/generation-jobs`
-   `GET /api/generation-jobs`
-   `GET /api/generation-jobs/:id`
-   `POST /api/generation-jobs/:id/retry`
-   `POST /api/generation-jobs/:id/cancel`
-   `GET /api/generation-jobs/:id/report`
-   `GET /api/generation-jobs/:id/export`

### Public student access

-   `POST /api/public/student-lookup`
-   `POST /api/public/verify`
-   `POST /api/public/photo`
-   `POST /api/public/admit-card/generate`
-   `GET /api/public/admit-card/:token/download`
-   `GET /api/public/verify-card/:token`

Public endpoints require abuse protection, strict authorization, rate
limiting and short-lived tokens.

## 24. Security, Privacy and Governance

### 24.1 Security requirements

1.  HTTPS everywhere.
2.  Secure password hashing.
3.  Server-side authorization on every protected operation.
4.  Role-based access control.
5.  School/department data scoping for coordinators.
6.  Secure sessions and CSRF protection where applicable.
7.  Rate limiting and CAPTCHA/OTP for public lookup.
8.  File type, size, and content validation.
9.  Protection against SQL injection, XSS, CSRF and IDOR.
10. Private object storage for photos and PDFs.
11. Short-lived signed URLs or authenticated file delivery.
12. Audit logs for sensitive operations.
13. Database backup and tested recovery.
14. Secrets outside source control.
15. Least-privilege cloud IAM.
16. Monitoring for unusual lookup/download patterns.
17. Temporary file cleanup.
18. Documented retention and deletion controls.

### 24.2 Privacy and data minimization

-   Public student lookup must disclose only minimum confirmation
    details.
-   Student photographs must remain private.
-   Generated PDFs must not have public permanent URLs.
-   QR verification must disclose only approved fields.
-   Admin exports must be restricted and logged.
-   Student personal data must not be used for unrelated purposes.
-   CTU must approve retention, access, correction, deletion, and
    incident response policies.

### 24.3 Governance and approvals

CTU must nominate authorized approvers for: - Official logo and brand
assets. - Admit card template. - Student field list. - Examination
instructions. - Controller/signatory details. - Eligibility rules and
override permissions. - Publication of each examination session. - Data
retention and hosting. - System integration and access.

## 25. Non-Functional Requirements

  -----------------------------------------------------------------------
  Category                            Requirement
  ----------------------------------- -----------------------------------
  Performance                         Lookup target under 2 seconds under
                                      normal load

  Availability                        Initial target 99.5%, subject to
                                      approved SLA

  Scalability                         Initial design target 10,000+
                                      records; validate with actual CTU
                                      volumes

  Bulk processing                     Asynchronous queue-based generation

  Browser support                     Current Chrome, Edge, Firefox and
                                      Safari

  Mobile                              Responsive student experience

  PDF                                 A4 print-ready output

  Accessibility                       Keyboard support, labels, contrast
                                      and clear errors

  Reliability                         Retry and recovery for failed
                                      generation jobs

  Data integrity                      No silent overwrites or data loss

  Auditability                        Traceable imports, approvals,
                                      generation and publication

  Maintainability                     Modular code, migrations, API
                                      documentation and tests

  Observability                       Centralized logs, metrics and
                                      alerts

  Backup                              Automated backups and tested
                                      restoration
  -----------------------------------------------------------------------

## 26. UI/UX and CTU Branding

The interface must follow CTU's officially approved brand assets and
identity guidelines.

Requirements: - Use official CTU logo from an approved source. - Do not
recreate or approximate the official logo. - Use approved university
colours and typography if brand guidelines are provided. - Maintain a
formal university/examination document appearance. - Ensure the admit
card is readable in colour and grayscale printing. - Provide responsive
public pages. - Keep admin screens efficient for examination staff. -
Display clear status labels: Draft, Under Review, Approved, Published,
Revoked, Superseded. - Support English initially; other languages only
with approved translations.

### Required screens

1.  CTU Student Admit Card Portal.
2.  Student Lookup.
3.  Verification.
4.  Photo Upload/Crop.
5.  Admit Card Preview.
6.  Download/Print.
7.  Admin Login.
8.  Admin Dashboard.
9.  Examination Session List.
10. Create/Edit Examination Session.
11. XLSX/CSV Upload.
12. Worksheet Selection.
13. Field Mapping.
14. Import Validation Report.
15. Student Repository.
16. Student Detail.
17. Photo Management.
18. Paper/Timetable Management.
19. Timetable Conflict Report.
20. Template Gallery.
21. Template Preview/Approval.
22. Examination Instructions.
23. Controller/Signatory Settings.
24. Bulk Generation Setup.
25. Generation Progress.
26. Generation Report.
27. Admit Card Repository.
28. Publication/Revocation.
29. User and Role Management.
30. Integration Settings.
31. Audit Logs.

## 27. Testing and Acceptance Criteria

  ---------------------------------------------------------------------------
  ID                      Test                    Expected result
  ----------------------- ----------------------- ---------------------------
  AT-01                   Admin authentication    Only authorized staff can
                                                  access admin functions

  AT-02                   Role scope              School coordinator sees
                                                  only assigned scope

  AT-03                   XLSX import             Workbook and selected
                                                  sheets parse correctly

  AT-04                   CSV import              CSV parses correctly

  AT-05                   Field mapping           Source fields map to
                                                  canonical CTU fields

  AT-06                   Identifier preservation Leading zeros/alphanumeric
                                                  IDs remain unchanged

  AT-07                   Duplicate detection     Duplicate enrollment/roll
                                                  records are reported

  AT-08                   Student lookup          Correct student record is
                                                  found

  AT-09                   Public verification     Unauthorized user cannot
                                                  retrieve a card using only
                                                  a guessed ID

  AT-10                   Photo upload            Valid image accepted and
                                                  previewed

  AT-11                   Bulk photo matching     Photos match approved
                                                  identifier and unmatched
                                                  files are reported

  AT-12                   Examination category    End
                                                  Term/Re-appear/Summer/Mid
                                                  Term/Special categories can
                                                  be configured

  AT-13                   Multiple papers         All registered paper
                                                  entries appear

  AT-14                   Timetable conflict      Conflicts are flagged

  AT-15                   Eligibility             Card publication follows
                                                  approved eligibility status

  AT-16                   Template selection      Correct approved CTU
                                                  template is used

  AT-17                   Template version        PDF records template
                                                  version

  AT-18                   Individual PDF          Student and paper details
                                                  are accurate

  AT-19                   Bulk PDF                Eligible students are
                                                  processed asynchronously

  AT-20                   Partial failure         Valid records complete
                                                  despite invalid records

  AT-21                   ZIP export              ZIP contains individual
                                                  PDFs and report

  AT-22                   Folder export           Files save only after
                                                  explicit permission

  AT-23                   Folder fallback         ZIP available where folder
                                                  API is unsupported

  AT-24                   Publication             Student can access only
                                                  published card

  AT-25                   Revocation              Revoked card is not
                                                  presented as valid

  AT-26                   Instructions            Approved instructions
                                                  appear on card

  AT-27                   Signatory               Approved controller details
                                                  appear

  AT-28                   QR verification         Token returns only approved
                                                  verification fields

  AT-29                   Audit logs              Sensitive actions are
                                                  recorded

  AT-30                   PDF printing            A4 PDF prints without
                                                  clipping

  AT-31                   Mobile                  Student workflow works on
                                                  supported mobile browsers

  AT-32                   Backup                  Restore procedure is tested

  AT-33                   Integration failure     Import/manual fallback
                                                  remains controlled and
                                                  auditable

  AT-34                   Existing systems        No unapproved write
                          boundary                operation is made to
                                                  SmartExam/UCanAssess
  ---------------------------------------------------------------------------

## 28. Project Phases

  --------------------------------------------------------------------------
  Phase                   Deliverables               Priority
  ----------------------- -------------------------- -----------------------
  0\. CTU Discovery       Stakeholder workshops,     Critical
                          official sample card,      
                          source-of-truth mapping,   
                          integration assessment,    
                          security/hosting approval  

  1\. Foundation          Project setup,             Critical
                          authentication, role       
                          permissions, CTU branding  
                          shell                      

  2\. Academic Masters    Schools, departments,      Critical
                          programmes, batches,       
                          examination categories     

  3\. Data Import         XLSX/CSV, multi-sheet      Critical
                          processing, mapping,       
                          validation, reports        

  4\. Examination         Sessions, registrations,   Critical
  Management              paper mapping, timetable   
                          and conflict checks        

  5\. Photo Management    Individual and bulk photo  High
                          upload, matching and       
                          approval                   

  6\. Templates and PDF   Five initial templates,    Critical
                          preview and individual PDF 
                          generation                 

  7\. Bulk Generation     Queue, progress, retry,    Critical
                          ZIP and folder export      

  8\. Governance          Instructions, signatory,   Critical
                          approvals, publication and 
                          revocation                 

  9\. Repository          Search, download, history, High
                          reports and audit          

  10\. Integration        Approved                   Subject to discovery
                          SmartExam/UCanAssess/ERP   
                          integration, if available  

  11\. Hardening          Security testing, load     Critical
                          testing, backup, UAT and   
                          deployment                 
  --------------------------------------------------------------------------

## 29. Risks and Mitigations

  ------------------------------------------------------------------------
  Risk                     Impact                  Mitigation
  ------------------------ ----------------------- -----------------------
  Existing                 Duplicate or            Confirm system of
  SmartExam/UCanAssess     conflicting workflow    record and integration
  overlap                                          boundary before build

  No approved API          Manual duplicate data   Controlled XLSX/CSV
                           work                    workflow

  Different programme      Incorrect student       Configurable
  structures               grouping                school/programme
                                                   hierarchy

  Re-appear paper          Missing or incorrect    Model student-paper
  complexity               paper entries           registration explicitly

  Ineligible students      Unauthorized admit card Approved eligibility
                                                   source and audit trail

  Timetable revisions      Outdated cards          Timetable versioning
                                                   and regeneration impact
                                                   report

  Inconsistent Excel       Import errors           Mapping, preview and
  formats                                          validation

  Duplicate identifiers    Wrong PDF/student match Unique constraints and
                                                   manual resolution

  Missing photos           Incomplete cards        Photo policy and
                                                   exception report

  Large generation volume  Slow processing         Background queues and
                                                   retries

  Unauthorized access      Student data exposure   OTP/SSO, rate limiting,
                                                   private storage and
                                                   audit

  Incorrect official       Invalid institutional   CTU brand and template
  branding                 document                approval

  Wrong                    Official document risk  Controlled approval and
  signature/instructions                           version history

  Unapproved cloud hosting Governance/compliance   CTU IT sign-off before
                           issue                   production
  ------------------------------------------------------------------------

## 30. CTU Discovery Checklist: Decisions Required Before Development

The following questions are mandatory discovery items. Public website
research does not answer them.

### A. Existing systems

-   [ ] Confirm whether SmartExam is the authoritative source for
    admit-card data.
-   [ ] Confirm UCanAssess role in examination data.
-   [ ] Confirm whether CTU uses a separate student ERP/University
    Management System.
-   [ ] Obtain approved API/export documentation, if available.
-   [ ] Confirm SSO requirements.

### B. Official admit card design

-   [ ] Obtain current official CTU admit card PDF/sample.
-   [ ] Confirm exact student fields.
-   [ ] Confirm logo, colours, seals and signature rules.
-   [ ] Confirm page size/orientation and number of pages.
-   [ ] Confirm whether QR code/barcode is required.

### C. Academic and examination data

-   [ ] Obtain current school/department/programme master.
-   [ ] Confirm enrollment and roll number formats.
-   [ ] Confirm semester/year and batch conventions.
-   [ ] Confirm End Term, Re-appear, Summer, Mid Term and Special exam
    workflows.
-   [ ] Confirm practical/theory paper representation.
-   [ ] Confirm centre/room allocation requirements.
-   [ ] Confirm timetable change and re-issue process.

### D. Eligibility and approvals

-   [ ] Identify authoritative eligibility source.
-   [ ] Confirm no-dues/examination form rules.
-   [ ] Confirm authorized override roles and reasons.
-   [ ] Confirm who approves data, template and publication.
-   [ ] Confirm who signs the admit card.

### E. Student access and security

-   [ ] Confirm OTP provider and registered mobile source.
-   [ ] Confirm whether student login/SSO is required.
-   [ ] Confirm photo upload policy.
-   [ ] Confirm student data retention and deletion rules.
-   [ ] Confirm privacy notice and grievance/helpdesk link.

### F. Hosting and operations

-   [ ] Obtain CTU IT hosting approval.
-   [ ] Confirm cloud region/data residency requirements.
-   [ ] Confirm domain and DNS ownership.
-   [ ] Confirm backup, recovery and monitoring expectations.
-   [ ] Confirm support owner and incident escalation process.

## 31. Definition of Done

A feature is complete only when: - Requirements are implemented and
reviewed. - Server-side validation and authorization are in place. -
Loading, empty, success and error states are implemented. - Responsive
behavior is tested. - Automated tests pass. - Security implications are
reviewed. - Audit events are implemented where required. - Documentation
is updated. - CTU stakeholder acceptance is recorded. - Feature is
deployed and verified in the approved environment.

## 32. Final Product Vision

The CTU Admit Card Management Portal will provide a controlled and
reusable process for preparing and distributing university examination
admit cards.

### Student experience

1.  Open the official CTU admit card portal.
2.  Enter Enrollment Number or Roll Number.
3.  Complete verification.
4.  Confirm/upload photograph according to CTU policy.
5.  Preview the published admit card.
6.  Download or print the PDF.

### Examination Department experience

1.  Sign in using an authorized CTU account.
2.  Select or create an examination session.
3.  Import student and examination data or retrieve it through an
    approved integration.
4.  Review validation, eligibility, and timetable conflicts.
5.  Confirm student photographs.
6.  Select an approved CTU template.
7.  Add approved instructions and Controller of Examinations details.
8.  Generate sample cards and complete review.
9.  Generate all eligible admit cards in bulk.
10. Approve and publish the cards.
11. Download ZIP or save individual PDFs to a selected folder.
12. Search, audit, revoke or regenerate cards when authorized.

**Target outcome:** A secure, auditable, CTU-specific admit card
platform that supports the university's diverse schools and examination
categories while respecting the existing SmartExam/UCanAssess ecosystem
and CTU's official examination policies.

------------------------------------------------------------------------

## Appendix A. Example Export Structure

``` text
CTU-Admit-Cards/
├── CTU202600123.pdf
├── CTU202600124.pdf
├── CTU202600125.pdf
└── generation-report.csv
```

## Appendix B. Example Bulk Report (Illustrative Only)

  Metric                                                    Example
  ------------------------------------ ----------------------------
  Selected students                                           1,000
  Eligible students                                             940
  Successfully generated                                        925
  Failed generation                                              15
  Missing photographs                                            40
  Blocked by eligibility/data review                             20
  ZIP export                                              Available
  Folder export                          Subject to browser support

These figures are examples only, not actual CTU student or examination
counts.

## Appendix C. Official Research Sources

The following public CTU pages informed the institutional context in
this PRD. They should be rechecked by the project team during discovery
because website content and institutional processes can change.

1.  **CT University official website**\
    https://www.ctuniversity.in/

2.  **Examination and Results** --- CTU examination ecosystem,
    SmartExam, UCanAssess, admit-card release, examination activities
    and evaluation overview\
    https://www.ctuniversity.in/academics/academic-info/examination-results

3.  **Examination Notices** --- End Term, Re-appear, Summer Term,
    Examination Form, Mid Term, Rechecking/Re-evaluation and Special
    Examination notices\
    https://www.ctuniversity.in/academics/academic-info/examination-notices

4.  **Programmes** --- CTU schools and programme categories\
    https://admissions.ctuniversity.in/program

5.  **Examination Grievances Portal** --- public student examination
    grievance workflow\
    https://www.ctuniversity.in/academics/academic-info/examination-grievances-portal

6.  **Contact Us** --- official public address and contact details\
    https://admissions.ctuniversity.in/contact-us

7.  **Downloads** --- examination results, examination schedules and
    annual reports\
    https://www.ctuniversity.in/downloads

8.  **CTU B.Tech CSE Regulations 2026 PDF** --- an example of
    programme-specific regulation material; this is not a universal
    regulation for all CTU programmes\
    https://www.ctuniversity.in/storage/Upload/CT-Upload-1785385070.pdf

## Appendix D. Source and Assumption Boundaries

-   Institutional identity, public address, publicly listed schools,
    public examination page terminology, and publicly described
    examination systems are based on the cited CTU pages.
-   The existence of SmartExam and UCanAssess is publicly stated; API
    access, internal data ownership, technical architecture, and
    integration permissions are not publicly confirmed.
-   The exact official admit card layout, student fields, eligibility
    rules, no-dues rules, photo policy, signatory process, and
    publication approvals must be obtained from CTU.
-   The technology stack, database schema, role design, and workflows in
    this document are product recommendations, not claims about CTU's
    current internal systems.
-   Publicly available examination evaluation rules must not be treated
    as a complete or automatically executable eligibility policy for
    admit card generation.
