# CTU Open Questions & Institutional Approval Register

The following items from `AGENT.md` §23 and `CTU_Admit_Card_Portal_PRD.md` §30 are isolated behind configuration/abstractions and must be confirmed in writing by CTU Examination Department & CTU IT prior to production launch:

1. Authoritative system of record boundary between **SmartExam**, **UCanAssess**, and **University Management System (UMS)**.
2. Availability of read-only APIs, database views, or scheduled secure exports vs manual XLSX/CSV workflow.
3. Official CTU Admit Card PDF sample, exact required student fields, and official Examination Instructions text.
4. Official CTU logo/crest vector package, brand colour guidelines, and Controller of Examinations signature/seal assets.
5. Enrollment vs Roll Number global/session uniqueness rules and duplicate collision naming convention.
6. Re-appear/backlog paper representation and theory/practical/venue display rules.
7. Authoritative eligibility/no-dues feed and approved override authority matrix.
8. Production student identity verification method (approved SMS OTP provider vs CTU student SSO).
9. Student photo upload policy (self-service upload allowed vs pre-approved ERP photos only).
10. QR verification enablement, retention/deletion schedule, cloud hosting region, RPO/RTO, and official helpdesk/grievance URLs.
