# Deploying SLAMS (Next.js App Router + LibSQL / Turso on Vercel)

SLAMS is a single full-stack **Next.js 16** application. Both the UI (Server and
Client Components) and the `/api/*` backend run inside one Next.js deployment,
talking to a **LibSQL / SQLite** database via `@libsql/client`.

- **Local development / single-server:** uses a local SQLite file (`file:.data/slams.db`) with zero external setup.
- **Serverless production (Vercel):** connects over HTTPS/LibSQL to a managed **Turso** (or self-hosted `sqld`) database via `DATABASE_URL` and `DATABASE_AUTH_TOKEN`.

---

## Prerequisites

- [Node.js 22+](https://nodejs.org) and npm.
- A [Turso](https://turso.tech) account (free starter tier works out of the box) for serverless SQLite in production.
- A [Vercel](https://vercel.com) account (or any Node.js container host).

---

## 1. Create a Turso (LibSQL) database

```bash
# Install Turso CLI if needed, then create a database:
turso db create slams

# Retrieve the libsql:// URL and an auth token:
turso db show slams --url
turso db tokens create slams
```

---

## 2. Configure Environment Variables

Set the following environment variables in **Vercel → Project Settings → Environment Variables** (or `.env.local` when testing locally):

| Variable              | Required   | Description                                                                                  |
| --------------------- | ---------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`        | Yes (prod) | `libsql://<your-db>.turso.io` in serverless prod; defaults to `file:.data/slams.db` locally. |
| `DATABASE_AUTH_TOKEN` | Yes (prod) | Auth token for your Turso / LibSQL database.                                                 |
| `SLAMS_JWT_SECRET`    | Yes (prod) | Random secret (`>= 32` chars) used to sign `HttpOnly` session cookies and JWTs.              |
| `CRON_SECRET`         | Optional   | Bearer secret Vercel automatically sends when invoking `/api/cron/housekeeping`.             |
| `SITE_URL`            | Optional   | Canonical public origin (e.g., `https://slams.university.edu`) for `sitemap.xml` & metadata. |
| `ALLOWED_ORIGINS`     | Optional   | Comma-separated extra CORS origins if external apps call `/api/*` cross-origin.              |

Generate secrets quickly with Node:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 3. Apply Migrations

SLAMS automatically tracks and applies any pending SQL files from `migrations/`
(`0001`–`0013`) into `_slams_migrations` on cold start, and you can also run
them explicitly from CI or your terminal:

```bash
DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." npm run db:migrate
```

---

## 4. Deploy to Vercel

1. Import the repository into Vercel — Next.js is detected automatically (`npm run build`).
2. Add the environment variables from Step 2.
3. Deploy! `vercel.json` configures `/api/cron/housekeeping` to run every 5 minutes (closing expired lecture sessions, materialising recurring timetable schedules, and reconciling absence tallies).
4. Verify `/api/health` returns `{"ok":true,"db":"ok"}`.
5. Sign in as `admin@slams.edu`, change the admin password, and disable **Demo accounts** under **Admin → Settings** before inviting real staff and students.
