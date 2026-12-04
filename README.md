# CTU Admit Card Management & Generation Portal

**Institution:** CT University (CTU), Ludhiana, Punjab, India  
**Baseline:** `CTU_Admit_Card_Portal_PRD.md` (v2.0) & `AGENT.md`  
**UI System:** Implemented directly from `stitch_complete_ui_redesign`

> **Notice:** This repository contains development placeholders and clearly labeled synthetic demo fixtures (`*-demo.local`, `(Demo)` students, placeholder signatory/crest assets). Production deployment requires written CTU Examination Department and CTU IT approvals listed in `docs/ctu-open-questions.md`.

---

## Workspace Structure

```text
ctu-admit-card-portal/
├── apps/
│   ├── api/                 # Express + TypeScript REST API, Prisma, ExcelJS, Sharp, PDFKit, Async Queue
│   └── web/                 # React + Vite + Tailwind CSS (Stitch tokens) Student & Admin Portals
├── packages/
│   └── contracts/           # Shared Zod schemas, RBAC permission matrix, identifier & CSV safety helpers
├── docs/                    # Architecture, data dictionary, API, security, deployment, operations, ADRs
├── docker-compose.yml       # Optional PostgreSQL + Redis containers for production-like staging
└── stitch_complete_ui_redesign/ # Source Stitch UI reference files
```

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Initialize database & synthetic CTU demo fixtures:**
   ```bash
   npm run build -w @ctu/contracts
   npm run db:setup
   ```
3. **Run API & Web concurrently:**
   ```bash
   npm run dev
   ```
   - Public Student Admit Card Portal: `http://localhost:5173/`
   - Admin Console: `http://localhost:5173/admin`
   - REST API Health Check: `http://localhost:4000/api/v1/health`

## Verification Commands

```bash
npm run typecheck
npm test
npm run build
```

## Demo Accounts (Local Development Only)

| Role | Email | Password | Scope |
|---|---|---|---|
| Controller of Exams (`COE_ADMIN`) | `coe@ctu-demo.local` | `CtuDemo@2026!` | University-wide exam operations |
| Super Admin (`SUPER_ADMIN`) | `it.admin@ctu-demo.local` | `CtuDemo@2026!` | System, users, integrations, audit |
| School Coordinator (`SCHOOL_COORDINATOR`) | `coord.cse@ctu-demo.local` | `CtuDemo@2026!` | CSE School only |

## Demo Student Fixtures (Public Student Portal)

- **Published (Regular):** `CTU202600123` • DOB `2005-04-12` (End Term — Dec 2026)
- **Published (Leading-zero ID):** `00260412` • DOB `2004-09-21` (End Term — Dec 2026)
- **Published (Re-appear):** `CTU202500877` • DOB `2004-11-03` (Re-appear — Dec 2026)
- **Blocked (Clearance Hold):** `CTU202600125` • DOB `2005-01-19`
