# SLAMS — Smart Lecture Attendance Management System

A modern, full-stack **Next.js** attendance platform for universities. Lecturers
run live, QR-code attendance sessions; students sign in from any phone;
administrators manage people, courses, schedules, examinations, and reports.
Attendance percentages are computed automatically and exportable to **PDF** and
**Excel**.

**Architecture:** a unified full-stack **Next.js 16 (App Router)** application
with Server Components, Next.js Route Handlers (`/api/*`), request proxy
protection (`src/proxy.ts`), HttpOnly JWT session cookies, and **SQLite /
LibSQL** (`@libsql/client`) — running zero-config against local SQLite in
development and Turso / LibSQL in serverless production (e.g., **Vercel**).

---

## Features

- **Role-based dashboards** — Admin, Lecturer, and Student experiences guarded by Next.js request proxy + server-side session verification.
- **Live QR / one-time code sessions** — a unique, expiring 6-digit code per lecture with optional rotation.
- **QR scanning** — students scan with their camera (or type the code) on any device.
- **GPS verification** — optional geo-fence so sign-ins only count inside the venue.
- **Duplicate prevention** — enforced at the data layer (one record per student per session).
- **Automatic percentages** — opportunity-weighted attendance (`Σ attended ÷ Σ expected × 100`), recomputed on demand.
- **Analytics** — weekly attendance chart, per-student breakdowns, at-risk flags.
- **PDF & Excel reports** — generated client-side from canonical server-computed datasets.
- **Institution reporting layer** — faculties → departments → courses, an academic
  session/semester model, and an **All-Courses table** whose 12 columns (roster,
  lectures held, average lectures attended, attendance %, present/absent/late)
  are computed server-side from real attendance records.
- **Attendance register & Timetable** — `/admin/attendance` (institution-wide
  lecture ledger) and `/admin/timetable` (weekly schedule grid with automatic
  room & lecturer clash detection).
- **Attendance integrity** — closing a lecture materialises absences so counts
  reconcile with the roster; corrections require a reason, are attributed in an
  **audit trail**, and notify the affected student.
- **Notifications** — unread badge and full inbox for corrections, withdrawals,
  and finished exports.
- **Examinations & results** — assessments per course, mark-entry grid over the
  roster, publishing to students, and an attendance-vs-performance Results view.
- **Bulk CSV import** — students, staff, enrolments, and marks validated line by
  line and applied in one all-or-nothing transaction.
- **Capability grants** — per-person capability grants (`reports.department`,
  `reports.faculty`, `reports.institution`, `exams.publish`, `users.import`,
  `audit.read`) enforced server-side.
- **Secure auth** — PBKDF2 password hashing + signed `HttpOnly` JWT session
  cookies (with Bearer token compatibility for programmatic API clients) and
  server-side `auth_version` session revocation.

## Tech stack

| Layer    | Choice                                                                   |
| -------- | ------------------------------------------------------------------------ |
| App      | **Next.js 16** (App Router, Server Components, Route Handlers, Proxy)    |
| UI       | React 19, Tailwind CSS v4 (`@tailwindcss/postcss`), shadcn/ui + Radix    |
| Data     | TanStack Query v5                                                        |
| Charts   | Recharts                                                                 |
| QR       | `qrcode` (generate) + `html5-qrcode` (scan)                              |
| Auth     | `jose` (HS256 JWT in `HttpOnly` cookie) + Web Crypto PBKDF2              |
| Reports  | `jspdf` + `jspdf-autotable` + `xlsx`                                     |
| Database | **SQLite / LibSQL** (`@libsql/client`, Turso-compatible) + `migrations/` |
| Hosting  | **Vercel** (single full-stack Next.js deployment + Cron housekeeping)    |

## Project structure

```
src/
  app/                      Next.js App Router pages, layouts, sitemap & API
    api/[[...route]]/       Catch-all Node.js Route Handler serving /api/*
    admin/                  Admin layout + 20 management, timetable & report pages
    lecturer/               Lecturer layout + courses & live QR session pages
    student/                Student layout + dashboard, QR sign-in & history pages
    login/                  Server-checked sign-in page
    settings/               Shared profile & password settings
    print/                  Clean A4 print / PDF preview
  proxy.ts                  Next.js 16 request proxy guarding protected routes
  server/                   Backend domain, auth, rate-limit, LibSQL & SQLite repo
  components/               UI primitives, AppShell, CommandPalette, charts, …
  lib/                      Typed API client, Query options, exporters, timetable
shared/                     Isomorphic attendance & academic rules
migrations/                 SQLite / LibSQL schema migrations (0001–0013)
tests/                      Vitest server, repository, auth & proxy test suites
```

## Demo accounts

The database auto-migrates and auto-seeds demo data on first request in local
development (`.data/slams.db`). Sign in with:

| Role     | Email                | Password      |
| -------- | -------------------- | ------------- |
| Admin    | `admin@slams.edu`    | `password123` |
| Lecturer | `lecturer@slams.edu` | `password123` |
| Student  | `student@slams.edu`  | `password123` |

> Demo accounts can be customized or disabled under **Admin → Settings**.

## Local development

Zero external services are required — SLAMS automatically creates and migrates a
local SQLite database at `.data/slams.db` on startup:

```bash
npm install

# optional: copy .env.example to .env.local to customize secrets or DB path
cp .env.example .env.local

# optional: explicitly apply migrations before starting
npm run db:migrate

# start the full-stack Next.js dev server on http://localhost:3000
npm run dev
```

- App: <http://localhost:3000>
- Health check: <http://localhost:3000/api/health>

### Tests & verification

```bash
npm test             # 238 Vitest unit + integration tests against real SQLite/LibSQL
npm run typecheck    # next typegen && tsc --noEmit
npm run lint         # ESLint 9 + Prettier
npm run build        # Production Next.js App Router build
```

## Documentation

- **[docs/ADMIN-GUIDE.md](./docs/ADMIN-GUIDE.md)** — running SLAMS in an institution: setup, CSV imports, live lectures, marks & publishing, capability grants, exports, and semester snapshots.
- **[DEPLOY.md](./DEPLOY.md)** — deploying full-stack Next.js to Vercel with Turso / LibSQL, secrets, migrations, and cron housekeeping.
- **[docs/UPGRADE-PLAN.md](./docs/UPGRADE-PLAN.md)** — delivery traceability against the institutional requirements.
- **[docs/GAP-ANALYSIS.md](./docs/GAP-ANALYSIS.md)** — original requirements audit.

## License

MIT — free for universities and institutions.
