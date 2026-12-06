# FleetFlow — Fleet & Logistics Management System

> **Devloria Full Stack Internship — Project 6**
> A full-stack fleet operations platform for vehicles, drivers, dispatch, fuel, maintenance and live delivery tracking.

FleetFlow is a role-based logistics control room built with **Next.js 16 (App Router), TypeScript, Node.js route handlers, PostgreSQL on Supabase and Prisma ORM**. Admins, dispatchers and drivers share one operational picture, from assigning a trip to watching it move across Pakistan on a live map.

---

## Table of contents

1. [Feature highlights](#feature-highlights)
2. [Roles & permissions](#roles--permissions)
3. [Tech stack](#tech-stack)
4. [Project structure](#project-structure)
5. [Getting started](#getting-started)
6. [Database & seed data](#database--seed-data)
7. [Demo accounts](#demo-accounts)
8. [Screens](#screens)
9. [Documentation](#documentation)

---

## Feature highlights

| Area | What FleetFlow does |
| --- | --- |
| **Authentication** | Email + password sign-in, bcrypt hashing, signed JWT in an httpOnly cookie, 7-day sessions, route guard via Next.js Proxy. |
| **Role-based access** | Admin, Dispatcher and Driver workspaces with menu filtering, API role checks and driver-scoped data. |
| **Dashboard** | Fleet KPIs, maintenance alerts, active trips and four charts (trip volume, fleet status, fuel spend, driver distance). |
| **Vehicle registry** | Add, edit and delete vehicles, with capacity, odometer, insurance warnings and search. |
| **Driver roster** | Licence expiry, duty status, contact details, trip counts and admin deactivation. |
| **Trip dispatch** | Availability checks, a 12-hour double-booking guard, automatic trip numbers and distance from city coordinates. |
| **Trip lifecycle** | Scheduled → In progress → Completed / Cancelled, with vehicle and driver status kept in sync and proof of delivery. |
| **Live map** | Leaflet and OpenStreetMap for in-progress trips, with markers, route lines and a GPS ping. |
| **Fuel logs** | Litres, price and odometer, with totals calculated on the server. |
| **Maintenance** | Preventive and repair jobs, overdue highlighting, and vehicles taken out of dispatch while a job is in progress. |
| **Notifications** | Alerts for assignments, status changes and completed maintenance. |
| **Reports** | Completion, fuel efficiency, driver performance and Excel downloads. |

Access is enforced in the Proxy, in server pages and in API route handlers.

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
| Vehicles | ✅ | ✅ | ❌ |
| Delete vehicle | ✅ | ❌ | ❌ |
| Drivers | ✅ | ✅ | ❌ |
| Deactivate driver | ✅ | ❌ | ❌ |
| Fuel logs | ✅ all | ✅ all | ✅ own |
| Maintenance | ✅ | ✅ | ❌ |
| Reports & Excel export | ✅ | ✅ | ❌ |
| Users & roles | ✅ | ❌ | ❌ |

There is no public signup. An admin creates staff accounts. Drivers are added from the driver roster.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Route Handlers, Proxy) |
| Language | TypeScript 5 |
| Runtime | Node.js 20+ |
| Database | PostgreSQL on Supabase |
| ORM | Prisma 6 |
| Auth | JWT (`jose`) in httpOnly cookies + `bcryptjs` |
| Validation | Zod |
| UI | Tailwind CSS 4, Radix primitives, Lucide icons |
| Charts | Recharts |
| Maps | Leaflet + OpenStreetMap |
| Exports | ExcelJS |

---

## Project structure

```
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── src/
│   ├── app/
│   │   ├── (app)/             # dashboard, trips, map, vehicles, drivers,
│   │   │                      # fuel, maintenance, reports, users, notifications
│   │   ├── api/
│   │   └── login/
│   ├── components/
│   └── lib/
├── docs/                      # ERD, API, report, screenshots, demo script
├── .env.example
└── README.md
```

---

## Getting started

### Prerequisites

- Node.js 20 or newer
- npm 10+
- A Supabase project

### 1. Clone and install

```bash
git clone https://github.com/AbdullahZafar9/fleet-logistics-system.git
cd fleet-logistics-system
npm install
```

### 2. Configure the database

1. In Supabase, open **Project Settings → Database → Connection string**.
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` to the pooled connection (port 6543) and `DIRECT_URL` to the direct connection (port 5432).
4. Set `JWT_SECRET` to a long random string and `NEXT_PUBLIC_APP_URL` to `http://localhost:3000`.

```bash
cp .env.example .env
```

### 3. Push the schema and seed

```bash
npm run db:push
npm run db:seed
npm run dev
```

Open **http://localhost:3000**. `db:seed` replaces the existing demo rows.

If Prisma reports `P1001 Can't reach database server`, wake the Supabase project and copy the pooler host exactly from the dashboard.

> **Connection tips:** the template uses the transaction pooler (`:6543`). A long-running local server can use the session pooler (`:5432`) with `sslmode=require` for steadier connections. If your network intercepts TLS and you see bursts of `P1001` or `SELF_SIGNED_CERT_IN_CHAIN`, `sslmode=no-verify` works for local debugging only — never ship it. The Prisma client retries transient `P1001`/`P1002`/`P1017` errors with exponential backoff.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run db:push` | Push the Prisma schema |
| `npm run db:seed` | Load demo data |
| `npm run db:studio` | Prisma Studio |

---

## Database & seed data

The schema is in third normal form. The diagram is in [`docs/ERD.md`](docs/ERD.md) and [`docs/assets/erd.png`](docs/assets/erd.png).

**Models:** `User`, `DriverProfile`, `Vehicle`, `Trip`, `TripLocation`, `FuelLog`, `Maintenance`, `DeliveryProof`, `Notification`, `TripStatusHistory`.

The seed loads 1 admin, 1 dispatcher, 6 drivers, 8 vehicles, 18 trips, fuel logs, maintenance jobs, delivery proofs and notifications across Pakistani cities.

---

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@fleetflow.pk` | `Admin@123` |
| Dispatcher | `dispatcher@fleetflow.pk` | `Dispatcher@123` |
| Driver | `driver1@fleetflow.pk` | `Driver@123` |

`driver2` through `driver6` use the same password. The login screen can fill these three roles.

---

## Screens

Captured at 1440×900 from the seeded database. Files are in [`docs/screenshots/`](docs/screenshots).

| | |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Admin dashboard](docs/screenshots/02-dashboard-admin.png) |
| ![Vehicles](docs/screenshots/03-vehicles.png) | ![Trip detail](docs/screenshots/04-trip-detail.png) |
| ![Live map](docs/screenshots/05-live-map.png) | ![Maintenance](docs/screenshots/06-maintenance.png) |
| ![Reports](docs/screenshots/07-reports.png) | ![Users and roles](docs/screenshots/08-users-roles.png) |

The driver dashboard is [`09-driver-dashboard.png`](docs/screenshots/09-driver-dashboard.png).

---

## Documentation

| Document | Contents |
| --- | --- |
| [`docs/ERD.md`](docs/ERD.md) | Entity diagram and relationships |
| [`docs/API.md`](docs/API.md) | Endpoint contracts |
| [`docs/TESTING.md`](docs/TESTING.md) | Manual test matrix |
| [`docs/PROJECT_DOCUMENTATION.md`](docs/PROJECT_DOCUMENTATION.md) | Project report |
| [`docs/FleetFlow-Project-Documentation.pdf`](docs/FleetFlow-Project-Documentation.pdf) | Report PDF |

---

## Author

**Abdullah Zafar** — Full Stack Development Intern, Devloria
GitHub: [@AbdullahZafar9](https://github.com/AbdullahZafar9)

Devloria Full Stack Internship, Project 6.
