# FleetFlow — Fleet & Logistics Management System

> **Devloria Full Stack Internship — Project 6**
> A full-stack fleet operations platform for vehicles, drivers, dispatch, fuel, maintenance and live delivery tracking.

FleetFlow is a role-based logistics control room built with **Next.js 16 (App Router), TypeScript, Node.js route handlers, PostgreSQL on Supabase and Prisma ORM**. It gives admins, dispatchers and drivers a shared operational picture — from assigning a trip to watching it move across Pakistan on a live map.

---

## Table of contents

1. [Feature highlights](#feature-highlights)
2. [Roles & permissions](#roles--permissions)
3. [Tech stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project structure](#project-structure)
6. [Getting started](#getting-started)
7. [Database & seed data](#database--seed-data)
8. [Demo accounts](#demo-accounts)
9. [API reference](#api-reference)
10. [Screens & demo flow](#screens--demo-flow)
11. [Testing](#testing)
12. [Deployment](#deployment)
13. [Documentation](#documentation)
14. [Roadmap](#roadmap)

---

## Feature highlights

| Area | What FleetFlow does |
| --- | --- |
| **Authentication** | Email + password sign-in, bcrypt hashing, signed JWT stored in an httpOnly cookie, 7-day sessions, route-level guard via Next.js Proxy. |
| **Role-based access** | Admin, Dispatcher and Driver workspaces with menu filtering, API role checks and driver-scoped data. |
| **Dashboard** | Fleet KPIs, maintenance alerts, active trips, recent activity and **four Recharts visualisations** (trip volume, fleet status, fuel spend, driver distance). |
| **Vehicle registry** | Add/edit/delete vehicles, capacity, odometer, insurance expiry warnings, status lifecycle and search/filter. |
| **Driver roster** | Driver accounts with licence expiry tracking, duty status, contact details, trip counts and admin deactivation. |
| **Trip dispatch** | Vehicle/driver availability validation, 12-hour double-booking guard, automatic trip numbering, route distance estimation from city coordinates, driver notification. |
| **Trip lifecycle** | Scheduled → In progress → Completed / Cancelled with transition rules, automatic vehicle/driver status sync, status history timeline and proof of delivery. |
| **Live map** | Leaflet + OpenStreetMap map of in-progress trips, custom markers, route polylines, GPS ping simulator, 30-second auto-refresh. |
| **Fuel logs** | Litre/price/odometer capture, auto-calculated totals, odometer synchronisation, cost-per-litre analytics, driver-owned logs. |
| **Maintenance** | Preventive/repair schedules, overdue radar, workshop workflow, automatic vehicle availability updates, vendor and cost tracking. |
| **Notifications** | In-app alerts for trip assignments, status changes and completed maintenance; read/unread state. |
| **Reports** | Delivery completion, fuel efficiency, driver performance, vehicle cost tables and downloadable **Excel** registers. |
| **UX** | Responsive sidebar shell, skeleton-friendly layouts, toast feedback, validation messages, empty states and accessible dialogs. |

---

## Roles & permissions

| Capability | Admin | Dispatcher | Driver |
| --- | :---: | :---: | :---: |
| Dashboard | ✅ | ✅ | ✅ (personal) |
| View all trips | ✅ | ✅ | ❌ own only |
| Create / dispatch trips | ✅ | ✅ | ❌ |
| Start / complete trips | ✅ | ✅ | ✅ own only |
| Cancel trips | ✅ | ✅ | ❌ |
| Send GPS ping | ✅ | ✅ | ✅ own only |
| Vehicles (view/manage) | ✅ | ✅ | ❌ |
| Delete vehicle | ✅ | ❌ | ❌ |
| Drivers (view/manage) | ✅ | ✅ | ❌ |
| Deactivate driver | ✅ | ❌ | ❌ |
| Fuel logs | ✅ all | ✅ all | ✅ own |
| Maintenance | ✅ | ✅ | ❌ |
| Reports & Excel export | ✅ | ✅ | ❌ |
| Users & roles | ✅ | ❌ | ❌ |

Access is enforced in three places: the **Proxy** (route redirects), **server layouts/pages** (data scoping) and **API route handlers** (`requireApiRole` + ownership checks).

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Route Handlers, Proxy) |
| Language | TypeScript 5 (strict) |
| Runtime | Node.js 22 |
| Database | PostgreSQL 15+ on Supabase |
| ORM | Prisma 6.19 |
| Auth | Custom JWT (`jose`) in httpOnly cookies + `bcryptjs` |
| Validation | Zod 4 (server) + HTML5/client validation |
| UI | Tailwind CSS 4, custom shadcn-style component library, Radix primitives, Lucide icons |
| Charts | Recharts 3 |
| Maps | Leaflet 1.9 + React-Leaflet 5 + OpenStreetMap tiles |
| Notifications | Sonner toasts + in-app notification table |
| Exports | ExcelJS (.xlsx) |
| Email (optional) | Nodemailer (SMTP config ready) |

---

## Architecture

```
Browser (React Server + Client Components)
        │
        ├── Next.js Proxy ──► session cookie verification (jose) + route guard
        │
        ├── Server Components ──► Prisma Client ──► Supabase PostgreSQL
        │        (dashboard, lists, detail pages)
        │
        └── Client Components ──► /api/* Route Handlers ──► Zod validation
                                   │                          │
                                   │                          ├── role + ownership checks
                                   │                          ├── business rules (trip state machine,
                                   │                          │   availability, conflicts)
                                   │                          └── Prisma transactions
                                   └── router.refresh() for fresh server data
```

**Key design choices**

- **Server-first data loading** keeps dashboards fast and avoids exposing the database to the browser.
- **Route handlers** own all mutations so validation, RBAC and audit rules live in one place.
- **Prisma transactions** keep trip status, vehicle/driver status, history and notifications consistent.
- **httpOnly JWT cookies** avoid tokens in localStorage and are verified in the edge-compatible Proxy.
- **No client secrets** — only `NEXT_PUBLIC_*` values are exposed.

---

## Project structure

```
06-fleet-logistics/
├── prisma/
│   ├── schema.prisma          # 10 models, 7 enums, indexes, relations
│   └── seed.ts                # realistic Pakistani fleet data
├── src/
│   ├── app/
│   │   ├── (app)/             # authenticated shell
│   │   │   ├── dashboard/     # role-aware KPI + charts
│   │   │   ├── trips/         # dispatch board + detail + actions
│   │   │   ├── map/           # live Leaflet map
│   │   │   ├── vehicles/
│   │   │   ├── drivers/
│   │   │   ├── fuel/
│   │   │   ├── maintenance/
│   │   │   ├── reports/
│   │   │   ├── users/
│   │   │   └── notifications/
│   │   ├── api/               # auth, vehicles, drivers, trips, fuel,
│   │   │                      # maintenance, notifications, users, reports
│   │   ├── login/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── dashboard/         # Recharts components
│   │   ├── layout/            # AppShell (sidebar + topbar)
│   │   ├── maps/              # Leaflet map + dynamic wrapper
│   │   ├── shared/            # PageHeader, StatCard, StatusBadge, Field…
│   │   └── ui/                # shadcn-style primitives
│   ├── lib/
│   │   ├── api.ts             # response helpers + Prisma/Zod error mapping
│   │   ├── auth.ts            # bcrypt, session cookie, current user, API guard
│   │   ├── constants.ts       # cities, enums, page size
│   │   ├── db.ts              # Prisma singleton
│   │   ├── format.ts          # currency/date/status formatting
│   │   ├── jwt.ts             # sign/verify session tokens
│   │   ├── trip-access.ts     # driver ownership check
│   │   └── validators.ts      # all Zod schemas
│   └── proxy.ts               # Next.js 16 route protection
├── docs/                      # ERD, API, testing, screenshots & demo guides
├── .env.example
└── README.md
```

---

## Getting started

### Prerequisites

- Node.js **20+** (tested on 22.23.2)
- npm 10+
- A free [Supabase](https://supabase.com) account

### 1. Clone & install

```bash
git clone https://github.com/AbdullahZafar9/fleet-logistics-system.git
cd fleet-logistics-system
npm install
```

`postinstall` runs `prisma generate` automatically.

### 2. Create the Supabase database

1. Create a new Supabase project (choose the region closest to Pakistan, e.g. `ap-south-1`).
2. Open **Project Settings → Database → Connection string**.
3. Copy two URLs:
   - **Transaction pooler (port 6543)** → `DATABASE_URL` (append `?pgbouncer=true&connection_limit=5&sslmode=require`)
   - **Session/direct (port 5432)** → `DIRECT_URL`
4. Copy `.env.example` to `.env` and fill in the values.

```bash
cp .env.example .env
```

```env
DATABASE_URL="postgresql://postgres.[REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&sslmode=require"
DIRECT_URL="postgresql://postgres.[REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres?sslmode=require"
JWT_SECRET="generate-a-48-byte-random-hex-string"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Push the schema & seed

```bash
npm run db:push
npm run db:seed
```

> Prefer versioned migrations? Use `npm run db:migrate -- --name init` instead of `db:push`.
> `db:seed` clears existing demo data before inserting fresh records.

### 4. Run

```bash
npm run dev
```

Open **http://localhost:3000** → redirected to `/login`.

### Troubleshooting database connectivity

| Symptom | Fix |
| --- | --- |
| `P1001 Can't reach database server` | Confirm the project is not paused in Supabase, and copy the pooler host exactly from **Settings → Database** (`aws-0` vs `aws-1` can differ). URL-encode special characters in the password. |
| `self-signed certificate in certificate chain` | A corporate/university proxy is intercepting TLS. Use a normal network or mobile hotspot. For a local-only demo, you can append `sslmode=no-verify` to `DATABASE_URL`; never use that setting in production. |
| Queries time out or connections drop | The examples use `connection_limit=5`. On slow or proxied networks, reduce to `connection_limit=3` and add `pool_timeout=30`. |

### Available scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript `tsc --noEmit` |
| `npm run db:push` | Push Prisma schema to Supabase |
| `npm run db:migrate` | Create/apply versioned migrations |
| `npm run db:seed` | Seed demo fleet data |
| `npm run db:studio` | Open Prisma Studio |

---

## Database & seed data

The schema is normalised to **3NF** and documented with a Mermaid ERD in [`docs/ERD.md`](docs/ERD.md).

**Models:** `User`, `DriverProfile`, `Vehicle`, `Trip`, `TripLocation`, `FuelLog`, `Maintenance`, `DeliveryProof`, `Notification`, `TripStatusHistory`.

**Enums:** `Role`, `DriverStatus`, `VehicleType`, `VehicleStatus`, `TripStatus`, `MaintenanceType`, `MaintenanceStatus`, `NotificationType`.

**Seed data includes:**

- 8 users (1 admin, 1 dispatcher, 6 drivers)
- 8 vehicles across Karachi, Lahore, Islamabad, Multan, Faisalabad, Hyderabad and Peshawar
- 18 trips (completed, in progress, scheduled and cancelled) across 11 Pakistani cities
- Fuel logs derived from completed trip distances
- 8 maintenance records (overdue, in progress, scheduled, completed)
- Delivery proofs, GPS history, status timelines and notifications

---

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@fleetflow.pk` | `Admin@123` |
| Dispatcher | `dispatcher@fleetflow.pk` | `Dispatcher@123` |
| Driver | `driver1@fleetflow.pk` | `Driver@123` |

> Driver demo accounts: `driver1@fleetflow.pk` … `driver6@fleetflow.pk`, all with `Driver@123`.
> The login screen has one-tap autofill buttons for the three main roles.

---

## API reference

All endpoints return `{ "data": ... }` on success and `{ "error": "…", "details": ... }` on failure. Mutating endpoints require a valid session cookie.

### Auth

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | Validate credentials, set session cookie |
| POST | `/api/auth/logout` | Public | Clear session cookie |
| GET | `/api/auth/me` | Authenticated | Current user profile |

### Fleet

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET/POST | `/api/vehicles` | Admin, Dispatcher | List with filters / create |
| GET/PATCH | `/api/vehicles/[id]` | Admin, Dispatcher | Detail / update |
| DELETE | `/api/vehicles/[id]` | Admin | Delete when no active trips |
| GET/POST | `/api/drivers` | Admin, Dispatcher | List / create user + driver profile |
| GET | `/api/drivers/[id]` | All (driver: own) | Driver detail |
| PATCH | `/api/drivers/[id]` | Admin, Dispatcher | Update profile + user |
| DELETE | `/api/drivers/[id]` | Admin | Deactivate driver |

### Trips

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET/POST | `/api/trips` | All / Admin+Dispatcher | Scoped list / dispatch trip |
| GET/PATCH | `/api/trips/[id]` | All (driver: own) / Admin+Dispatcher | Detail / edit |
| POST | `/api/trips/[id]/status` | All (driver: own) | State machine transitions + proof |
| POST | `/api/trips/[id]/location` | All (driver: own) | Record GPS ping |
| GET | `/api/trips/live` | All (driver: own) | In-progress trip positions |

### Operations

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET/POST | `/api/fuel` | All (driver: own) | Fuel logs / create |
| DELETE | `/api/fuel/[id]` | Owner or Admin/Dispatcher | Delete log |
| GET/POST | `/api/maintenance` | Admin, Dispatcher | List / schedule |
| PATCH | `/api/maintenance/[id]` | Admin, Dispatcher | Update status, costs, vendor |
| DELETE | `/api/maintenance/[id]` | Admin | Delete record |
| GET/PATCH/DELETE | `/api/notifications` | Authenticated | List / mark all read / clear read |
| PATCH/DELETE | `/api/notifications/[id]` | Owner | Mark one read / delete |
| GET/POST | `/api/users` | Admin | List / create admin or dispatcher |
| PATCH/DELETE | `/api/users/[id]` | Admin | Update / deactivate |
| GET | `/api/reports/export?type=trips\|fuel\|maintenance` | Admin, Dispatcher | Excel workbook download |

See [`docs/API.md`](docs/API.md) for request bodies and examples.

---

## Screens & demo flow

### Screenshot gallery

All images are in [`docs/screenshots/`](docs/screenshots) and were captured at 1440×900 against the seeded database.

| | |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) **Login** — role autofill chips | ![Admin dashboard](docs/screenshots/02-dashboard-admin.png) **Admin dashboard** — KPIs + four charts |
| ![Vehicle registry](docs/screenshots/03-vehicles.png) **Vehicle registry** — statuses + insurance alerts | ![Trip detail](docs/screenshots/04-trip-detail.png) **Trip detail** — live route + lifecycle actions |
| ![Live map](docs/screenshots/05-live-map.png) **Live map** — active vehicles | ![Maintenance](docs/screenshots/06-maintenance.png) **Maintenance** — overdue radar + actions |
| ![Reports](docs/screenshots/07-reports.png) **Reports** — charts + Excel exports | ![Users and roles](docs/screenshots/08-users-roles.png) **Users & roles** — accounts + RBAC |

Extra captures: [`03b-add-vehicle-dialog.png`](docs/screenshots/03b-add-vehicle-dialog.png), [`08b-role-permissions.png`](docs/screenshots/08b-role-permissions.png) and [`09-driver-dashboard.png`](docs/screenshots/09-driver-dashboard.png).

The full capture checklist is in [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md), and a timed narration script is in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md).

**Suggested demo path (2–3 minutes)**

1. Sign in as dispatcher → dashboard overview.
2. Dispatch a trip from Lahore → Karachi, show conflict/availability validation.
3. Open the trip, start it, send a GPS ping, show it on the live map.
4. Complete the delivery with recipient proof.
5. Show fuel log creation and maintenance workflow.
6. Sign in as admin → reports + Excel export + users/roles.
7. Sign in as driver → scoped trips and personal dashboard.

---

## Testing

See [`docs/TESTING.md`](docs/TESTING.md) for the full manual test matrix.

Quick smoke test:

```bash
npm run typecheck
npm run lint
npm run build
```

Key flows to verify:

- Login rejects invalid passwords and inactive users.
- Driver cannot open `/vehicles`, `/reports` or another driver's trip.
- Dispatching the same vehicle/driver within 12 hours is rejected.
- Starting a trip sets vehicle + driver to `ON_TRIP`; completing releases both.
- Maintenance `IN_PROGRESS` removes a vehicle from dispatch; completing restores it.
- Excel exports download with the correct columns.

---

## Deployment

### Vercel (recommended)

1. Push the repository to GitHub.
2. Import it into Vercel.
3. Add environment variables: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `NEXT_PUBLIC_APP_URL`.
4. Build command: `npm run build` (postinstall generates Prisma Client).
5. After the first deploy, run `npx prisma db push` and `npx prisma db seed` locally against the production database, or add them to a one-off CI job.
6. Set `NEXT_PUBLIC_APP_URL` to the Vercel URL so redirects/cookies behave correctly.

> Use the Supabase **pooled** URL for `DATABASE_URL` on serverless to avoid connection exhaustion.

---

## Documentation

| Document | Contents |
| --- | --- |
| [`docs/ERD.md`](docs/ERD.md) | Mermaid ER diagram, relationships and 3NF rationale |
| [`docs/API.md`](docs/API.md) | Endpoint contracts and payload examples |
| [`docs/TESTING.md`](docs/TESTING.md) | Test matrix and expected results |
| [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md) | Screenshot checklist and capture tips |
| [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) | 2–3 minute narrated video script |
| [`docs/PROJECT_DOCUMENTATION.md`](docs/PROJECT_DOCUMENTATION.md) | Full project report (scope, design, implementation, results) |

---

## Roadmap

- Supabase Storage uploads for vehicle photos, fuel receipts and delivery signatures.
- Email/SMS maintenance reminders (Nodemailer scaffold is in place).
- Driver mobile PWA with background geolocation.
- Route optimisation and toll/freight cost modelling.
- Multi-tenant support for logistics companies.

---

## Author

**Abdullah Zafar** — Full Stack Development Intern, Devloria
GitHub: [@AbdullahZafar9](https://github.com/AbdullahZafar9)

Built for the Devloria Full Stack Internship, Project 6 (Fleet & Logistics Management System).
