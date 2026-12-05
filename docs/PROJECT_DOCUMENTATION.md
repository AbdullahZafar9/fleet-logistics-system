# FleetFlow — Fleet & Logistics Management System

**Project Report**

| | |
| --- | --- |
| **Programme** | Devloria Full Stack Development Internship |
| **Project** | 6 — Fleet & Logistics Management System |
| **Author** | Abdullah Zafar |
| **Stack** | Next.js 16 · TypeScript · Node.js · PostgreSQL (Supabase) · Prisma |
| **Repository** | `github.com/AbdullahZafar9/fleet-logistics-system` |
| **Date** | December 2026 |

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [Introduction](#2-introduction)
3. [Technology background](#3-technology-background)
4. [Requirements](#4-requirements)
5. [System design](#5-system-design)
6. [Database design](#6-database-design)
7. [Implementation](#7-implementation)
8. [Testing and validation](#8-testing-and-validation)
9. [Deployment and operations](#9-deployment-and-operations)
10. [Results and requirement traceability](#10-results-and-requirement-traceability)
11. [Challenges and lessons learned](#11-challenges-and-lessons-learned)
12. [Future work](#12-future-work)
13. [Conclusion](#13-conclusion)
14. [References](#14-references)
15. [Appendices](#15-appendices)

---

## 1. Executive summary

FleetFlow is a full-stack fleet and logistics management system built for a fictional Pakistani logistics operator. It replaces spreadsheets, phone calls and disconnected registers with one role-based control room covering vehicles, drivers, trip dispatch, GPS tracking, fuel, maintenance, notifications and management reporting.

The system has three roles — **Admin**, **Dispatcher** and **Driver** — each with a different operating surface:

- **Admins** configure the fleet, manage users and roles, and analyse cost and performance.
- **Dispatchers** assign vehicles and drivers, monitor trips in real time, and keep fuel and maintenance records current.
- **Drivers** see only their own assignments, start and complete deliveries, record proof of delivery, and send GPS pings.

FleetFlow is implemented with **Next.js 16 (App Router) and TypeScript**, with all server logic running on the **Node.js runtime**. Data is stored in **PostgreSQL on Supabase** and accessed through **Prisma ORM**. Authentication uses a custom JWT session in an **httpOnly cookie** backed by bcrypt password hashes, and every route is protected at three levels: the edge proxy, the server page and the API handler.

The database is normalised to **third normal form (3NF)** and contains ten entities. Business rules are enforced inside transactions: a vehicle or driver cannot be double-booked within a 12-hour window; starting a trip marks both resources as on-trip; completing or cancelling releases them; maintenance in progress removes a vehicle from dispatch; fuel totals and odometer readings are updated consistently.

The interface uses a light slate dashboard with a dark navigation shell and amber accent. Dashboards contain four Recharts visualisations, trips are tracked on a Leaflet/OpenStreetMap live map, and reports can be downloaded as styled Excel workbooks. The delivered application includes realistic seeded data, a complete API, documentation, a test plan, a screenshot checklist and a recorded-demo script.

---

## 2. Introduction

### 2.1 Background

Logistics companies in Pakistan operate across long intercity routes — Karachi to Lahore, Lahore to Islamabad, Multan to Faisalabad — often coordinating a mixed fleet of trucks, mini-trucks, vans and pickups. Operational information is commonly split across:

- a vehicle register (registration, insurance, odometer, service dates),
- a driver register (licence, phone, availability),
- dispatch notebooks or messaging groups,
- paper fuel receipts,
- workshop invoices,
- ad-hoc Excel reports for management.

This fragmentation creates predictable problems: double-booked vehicles, expired licences discovered too late, fuel costs that cannot be attributed to trips, maintenance that happens only after a breakdown, and no live view of where a consignment is. FleetFlow addresses these gaps in a single system.

### 2.2 Problem statement

A dispatcher needs to answer four questions quickly and accurately:

1. **Which vehicle and driver are free**, and will they still be free at the required time?
2. **Where is each active shipment**, and when did it last report?
3. **What is the true operating cost** of each vehicle — fuel, service, distance and efficiency?
4. **What needs attention now** — overdue maintenance, expiring insurance, unread alerts?

Without an integrated system these answers require manual reconciliation and are often stale. The project therefore builds a transactional, role-aware web application that keeps fleet state, trip state, cost records and alerts consistent in one PostgreSQL database.

### 2.3 Objectives

| ID | Objective |
| --- | --- |
| O1 | Provide secure, role-based access for admins, dispatchers and drivers. |
| O2 | Maintain accurate vehicle and driver records with availability and expiry tracking. |
| O3 | Dispatch trips with automatic distance estimation and conflict prevention. |
| O4 | Track the full trip lifecycle and show live positions on a map. |
| O5 | Record fuel and maintenance costs and reflect them in vehicle availability. |
| O6 | Present operational KPIs and at least three meaningful charts. |
| O7 | Export audit-ready Excel reports. |
| O8 | Deliver a responsive, validated and well-documented application suitable for internship assessment. |

### 2.4 Scope

**In scope**

- Email/password authentication, JWT session cookies, role-based access control.
- Vehicle registry with CRUD, status lifecycle, insurance and odometer tracking.
- Driver roster with licence expiry, duty status and account deactivation.
- Trip dispatch, route distance estimation, conflict detection and status state machine.
- Proof of delivery and status-history timeline.
- Simulated GPS pings and a live Leaflet map with 30-second refresh.
- Fuel logs with automatic cost and odometer updates.
- Maintenance scheduling, workshop workflow and automatic vehicle availability.
- In-app notifications for assignment, status changes and maintenance completion.
- Dashboard charts, operational tables and XLSX exports.
- Admin user and role management.
- Seed data, README, API/ERD/testing/screenshot/demo documentation.

**Out of scope (for this release)**

- Physical GPS hardware integration; positions are simulated.
- Payment, customer portal and public shipment tracking.
- Supabase Storage uploads for receipts and signatures (schema fields reserved).
- Email/SMS delivery (Nodemailer scaffold only).
- Native mobile app; the web UI is responsive instead.
- Multi-company tenancy.

---

## 3. Technology background

### 3.1 Why Next.js and Node.js

Next.js provides a single deployable application with server-rendered pages, client components and colocated API route handlers. Server components can query Prisma directly, removing a separate data-fetching API for page loads, while route handlers own mutations and business rules. This reduces moving parts for an internship project without compromising the separation between UI and domain logic. The server runs on Node.js, which is also used for scripts (seed, builds) and supports libraries such as ExcelJS and Nodemailer.

**Next.js 16 specifics.** This version renames middleware to **Proxy** (`src/proxy.ts`), uses asynchronous `params` and `cookies()`, and supports typed route props. The project follows the installed documentation rather than older conventions.

### 3.2 Why PostgreSQL on Supabase

The data is highly relational: users own driver profiles, vehicles have many trips, trips have many location pings, fuel logs reference vehicles and trips, and maintenance references vehicles. PostgreSQL provides strong constraints, enums, indexes and transactional integrity. Supabase offers a managed PostgreSQL instance with a generous free tier, a web SQL editor, connection pooling and a direct connection for migrations — ideal for a portfolio project that must be easy for an evaluator to run.

### 3.3 Why Prisma

Prisma gives a typed schema, generated client, relation handling and transactions. The schema is the single source of truth for the ERD, and `prisma migrate diff` produces SQL for reviewers who prefer migrations over `db push`.

### 3.4 Supporting libraries

| Concern | Library | Reason |
| --- | --- | --- |
| Password hashing | `bcryptjs` | Pure JS, works on serverless/Node without native build issues. |
| Sessions | `jose` | Modern JWT signing/verification, edge-compatible. |
| Validation | `zod` | Declarative schemas, coercion, detailed issue paths. |
| Charts | `recharts` | Composable React charts, responsive containers. |
| Maps | `leaflet`, `react-leaflet` | OpenStreetMap tiles, no API key or billing account. |
| Tables/menus | Radix primitives | Accessible dialogs, dropdowns and avatars. |
| Styling | Tailwind CSS 4 | Utility-first styling with a small custom component layer. |
| Excel | `exceljs` | Styled workbooks, frozen headers, number formats. |
| Dates | `date-fns` | Formatting and month arithmetic. |
| Toasts | `sonner` | Consistent success/error feedback. |

---

## 4. Requirements

### 4.1 Stakeholders and personas

| Persona | Goals | Pain points addressed |
| --- | --- | --- |
| **Operations admin** (Abdullah) | Full control, auditability, cost visibility | Needs one place to manage users, vehicles, reports and exceptions. |
| **Dispatcher** (Ayesha) | Fast, error-free assignment and live visibility | Avoids phone calls to check availability; sees conflicts before dispatch. |
| **Driver** (Bilal) | Clear trip instructions and simple completion flow | Sees only assigned work; can update location and proof from one page. |
| **Manager / evaluator** | Confidence in design and delivery | Uses reports, README and documentation to assess completeness. |

### 4.2 Functional requirements

| ID | Requirement | Implementation |
| --- | --- | --- |
| FR-01 | Users sign in with email and password. | `POST /api/auth/login`, bcrypt compare, JWT cookie. |
| FR-02 | Sessions persist and can be terminated. | 7-day httpOnly cookie, `/api/auth/logout`. |
| FR-03 | Three roles with different permissions. | `ADMIN`, `DISPATCHER`, `DRIVER`; proxy + API guards. |
| FR-04 | Admin can create/edit/deactivate users. | Users module and `/api/users`. |
| FR-05 | Vehicle CRUD with type, capacity, odometer, insurance. | Vehicles module. |
| FR-06 | Driver CRUD with licence and duty status. | Drivers module; atomic user + profile creation. |
| FR-07 | Dispatch a trip to a vehicle and driver. | `/trips` dispatch dialog and `POST /api/trips`. |
| FR-08 | Prevent double booking. | 12-hour conflict window on vehicle and driver. |
| FR-09 | Estimate route distance. | Haversine calculation from city coordinates. |
| FR-10 | Update trip status with rules. | State machine in `/api/trips/[id]/status`. |
| FR-11 | Record proof of delivery. | Recipient name/phone/notes upserted on completion. |
| FR-12 | Track GPS positions. | Location ping API + `trip_locations` + map. |
| FR-13 | Show live map of active trips. | `/map`, Leaflet, 30-second refresh. |
| FR-14 | Record fuel with cost calculation. | `/fuel`, server-side total, odometer sync. |
| FR-15 | Schedule and track maintenance. | `/maintenance`, status-driven vehicle availability. |
| FR-16 | Send in-app notifications. | Notification table, badge, notification centre. |
| FR-17 | Dashboard KPIs and charts. | Role-aware dashboard, four Recharts visualisations. |
| FR-18 | Export reports to Excel. | ExcelJS route for trips/fuel/maintenance. |
| FR-19 | Search and filter operational lists. | Client-side filters + API query parameters. |
| FR-20 | Responsive layout. | Collapsible sidebar/drawer, responsive grids and tables. |
| FR-21 | Input validation and error handling. | Zod, field messages, JSON envelope, toasts. |
| FR-22 | Seed realistic demo data. | `prisma/seed.ts`, 8 users, 8 vehicles, 18 trips. |

### 4.3 Non-functional requirements

| ID | Requirement | Design response |
| --- | --- | --- |
| NFR-01 | Security | Hashed passwords, httpOnly JWT, RBAC at proxy and API, ownership checks, Prisma parameterisation. |
| NFR-02 | Data integrity | Foreign keys, unique business keys, enums, transactions for multi-table writes. |
| NFR-03 | Performance | Indexes on status/date/foreign keys, bounded queries (200 rows), server components, pooled Supabase connection. |
| NFR-04 | Usability | Consistent layout, empty states, loading indicators, toast feedback, demo-account autofill. |
| NFR-05 | Accessibility | Labels, dialog titles/descriptions, keyboard-operable primitives, contrast-checked colours. |
| NFR-06 | Maintainability | Layered structure (`app`, `components`, `lib`), shared validators, typed APIs. |
| NFR-07 | Portability | Environment variables, standard PostgreSQL, no platform-specific runtime APIs. |
| NFR-08 | Responsiveness | Mobile drawer, stacked cards, horizontally scrollable tables. |
| NFR-09 | Auditability | Immutable status history, creator fields on trips/fuel/maintenance. |
| NFR-10 | Documentation | README, ERD, API, testing, screenshots and demo script. |

### 4.4 Assumptions and constraints

- Demo data is fictional; no real customer or driver information is stored.
- The app assumes a single logistics company (no tenant column).
- Map tiles require internet access; no paid map key is used.
- GPS positions are simulated through a dispatcher/driver dialog.
- The free Supabase tier may pause after inactivity; it must be awake for a demo.
- Email notifications are optional and disabled unless SMTP variables are supplied.

---

## 5. System design

### 5.1 Architecture

![FleetFlow architecture](assets/architecture.png)

The browser talks to the Next.js server over HTTPS. The proxy verifies the session cookie and redirects unauthenticated users or role violations before a page renders. Server components read through Prisma for page data; client components call route handlers for mutations and live updates. Both paths share the same Prisma client and validation rules. ExcelJS generates downloads on the server. Optional SMTP is shown as a future/optional integration.

**Layers**

| Layer | Responsibility |
| --- | --- |
| Presentation | App Router pages, layout shell, UI primitives, charts, map. |
| Edge guard | `src/proxy.ts`: cookie verification, login redirect, role route map. |
| Server pages | Role-scoped Prisma queries, computed KPIs, initial data. |
| API route handlers | Zod parsing, role/ownership checks, domain rules, transactions. |
| Domain helpers | `trip-access.ts`, `validators.ts`, `api.ts`, `auth.ts`. |
| Persistence | Prisma models, PostgreSQL enums, indexes, relations. |

### 5.2 Module breakdown

| Module | Route | Key capability |
| --- | --- | --- |
| Authentication | `/login` | Credential validation, session cookie, role autofill. |
| Dashboard | `/dashboard` | KPIs, four charts, active trips, maintenance radar, activity. |
| Vehicles | `/vehicles` | CRUD, status, insurance, odometer, search/filter. |
| Drivers | `/drivers` | CRUD, licence expiry, duty status, deactivation. |
| Trips | `/trips`, `/trips/[id]` | Dispatch, conflicts, detail, status actions, proof, pings. |
| Live map | `/map` | Active markers, routes, telemetry, auto-refresh. |
| Fuel | `/fuel` | Log fill-ups, computed cost, odometer sync, analytics. |
| Maintenance | `/maintenance` | Schedules, overdue radar, workshop workflow, costs. |
| Reports | `/reports` | KPIs, charts, driver/vehicle performance, XLSX exports. |
| Users | `/users` | Admin-only accounts, roles, activation. |
| Notifications | `/notifications` | Unread badge, read state, clear read. |

### 5.3 Navigation and route protection

The sidebar is generated from the session role. Drivers see Dashboard, Trips, Fuel and Notifications; dispatchers add Vehicles, Drivers, Maintenance, Reports and Map; admins additionally see Users. The proxy enforces the same map for direct URL access:

| Route | Admin | Dispatcher | Driver |
| --- | :---: | :---: | :---: |
| `/dashboard` | ✅ | ✅ | ✅ |
| `/trips` | ✅ | ✅ | ✅ (own) |
| `/map` | ✅ | ✅ | ✅ (own trips) |
| `/fuel` | ✅ | ✅ | ✅ (own logs) |
| `/notifications` | ✅ | ✅ | ✅ |
| `/vehicles` | ✅ | ✅ | ❌ |
| `/drivers` | ✅ | ✅ | ❌ |
| `/maintenance` | ✅ | ✅ | ❌ |
| `/reports` | ✅ | ✅ | ❌ |
| `/users` | ✅ | ❌ | ❌ |

### 5.4 UI design system

- **Colour:** slate-950 sidebar, slate-50 canvas, white cards, amber-500 accent, semantic emerald/rose/sky status colours.
- **Typography:** Geist Sans for UI, compact uppercase labels for metadata, tabular numerals for money and distances.
- **Components:** button, input, textarea, select, label, card, badge, table, dialog, dropdown, avatar, separator, skeleton, toaster.
- **Patterns:** page header + stat cards, toolbar + table, empty state, form field with hint/error, confirmation dialogs, responsive grid.
- **Data display:** status badges per domain; charts use consistent tooltip styling; maps use custom HTML markers for pickup, drop-off and vehicle.

---

## 6. Database design

### 6.1 Entity relationship diagram

![FleetFlow entity relationship summary](assets/erd-summary.png)

*Figure 6.1 — Conceptual ERD. Primary keys (PK), foreign keys (FK) and unique constraints (UQ) are shown; the full column-level diagram is in [`ERD.md`](ERD.md).*

### 6.2 Entities

| Entity | Purpose | Key fields |
| --- | --- | --- |
| `User` | Account and role | `email` unique, `passwordHash`, `role`, `isActive`, `lastLoginAt` |
| `DriverProfile` | Driver-specific data | `userId` unique, `licenseNumber` unique, `licenseExpiry`, `status` |
| `Vehicle` | Fleet asset | `plateNumber` unique, `type`, `capacityKg`, `odometerKm`, `status` |
| `Trip` | Dispatch event | `tripNumber` unique, route fields, `status`, timestamps, cargo |
| `TripLocation` | GPS history | `tripId`, `lat`, `lng`, `speedKph`, `recordedAt` |
| `FuelLog` | Fill-up | `vehicleId`, optional `tripId`, litres, price, total, odometer |
| `Maintenance` | Service job | `vehicleId`, type, schedule, cost, vendor, status |
| `DeliveryProof` | Completion evidence | `tripId` unique, recipient, deliveredAt, notes |
| `Notification` | In-app alert | `userId`, type, title, message, link, `isRead` |
| `TripStatusHistory` | Audit trail | `tripId`, status, `changedById`, note, createdAt |

### 6.3 Relationships and cardinality

- `User 1 — 0..1 DriverProfile` (only drivers have profiles).
- `User 1 — N Trip` as creator; `DriverProfile 1 — N Trip` as assignee.
- `Vehicle 1 — N Trip`, `Vehicle 1 — N FuelLog`, `Vehicle 1 — N Maintenance`.
- `Trip 1 — N TripLocation`, `Trip 1 — N TripStatusHistory`.
- `Trip 1 — 0..1 DeliveryProof`.
- `Trip 1 — 0..N FuelLog` (fuel may be unattached).
- `User 1 — N Notification`.

### 6.4 Normalisation

The schema is in **3NF**:

- **1NF:** all columns atomic; repeating concepts are separate tables (locations, history, fuel, maintenance).
- **2NF:** single-column primary keys, so no partial dependencies; unique business keys enforced separately.
- **3NF:** no transitive dependencies. Vehicle attributes live only in `vehicles`; driver attributes only in `driver_profiles`; trip route/timestamps only in `trips`. Enums replace free-text lookup values.

Controlled snapshots are documented rather than accidental duplication:

| Field | Justification |
| --- | --- |
| Trip origin/destination fields | Preserve the route exactly as dispatched, even if a city reference changes. |
| `fuel_logs.totalCost` | Financial snapshot of litres × price at purchase time. |
| `trips.currentLat/Lng` | Fast map rendering; updated transactionally with each ping. |
| `vehicles.lastServiceAt` | Fast compliance lookup without aggregating maintenance. |

### 6.5 Indexing and constraints

Indexes cover the main access paths: `users.role`, `driver_profiles.status`, `vehicles.status`, `trips.status`, `trips.driverId`, `trips.vehicleId`, `trips.scheduledStart`, `trip_locations(tripId, recordedAt)`, `fuel_logs(vehicleId, logDate)`, `fuel_logs.tripId`, `maintenance(vehicleId, status)`, `maintenance.scheduledDate`, `notifications(userId, isRead)` and `trip_status_history(tripId, createdAt)`.

Referential actions:

- Cascade: driver profile → user, trip children (locations, proof, history), notifications → user.
- Restrict: trips/fuel/maintenance → vehicle and driver, preserving operational history.
- Soft deletion: drivers and users are deactivated; vehicles can only be hard-deleted when they have no active trips or dependent history.

### 6.6 Trip state machine

![Trip state machine](assets/trip-state.png)

*Figure 6.6 — Trip lifecycle. Resources are reserved on dispatch, marked on-trip when started, and released on completion or cancellation.*

Transitions are validated in the API, not just hidden in the UI. Terminal states cannot change. Drivers may only start or complete their own trips; cancellation is reserved for admins and dispatchers.

---

## 7. Implementation

### 7.1 Project structure

```
06-fleet-logistics/
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/0001_init/migration.sql
├── src/
│   ├── app/
│   │   ├── (app)/            authenticated shell and modules
│   │   ├── api/              route handlers
│   │   ├── login/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── dashboard/        Recharts
│   │   ├── layout/           sidebar + topbar
│   │   ├── maps/             Leaflet
│   │   ├── shared/           PageHeader, StatCard, StatusBadge, Field, EmptyState
│   │   └── ui/               primitives
│   ├── lib/                  auth, jwt, db, api, validators, format, constants
│   └── proxy.ts
├── docs/
├── .env.example
└── README.md
```

### 7.2 Authentication flow

1. The login form posts email and password to `/api/auth/login`.
2. Zod normalises the email and validates the payload.
3. Prisma loads the user; inactive accounts are rejected.
4. `bcrypt.compare` checks the password.
5. `lastLoginAt` is updated.
6. `jose` signs a 7-day HS256 token containing user id, name, email and role.
7. The token is written to `fleetflow_session` with `HttpOnly`, `SameSite=Lax`, `Path=/` and `Secure` in production.
8. The proxy verifies the token on every protected request and applies the role route map.
9. API handlers call `requireApiRole(roles)`; server pages call `getCurrentUser()` and re-check the database.

This layered approach means a stale token cannot preserve access for a deactivated user: `getCurrentUser()` and API checks read `isActive` from the database.

### 7.3 Trip dispatch algorithm

1. Parse and validate the payload.
2. Load vehicle and driver.
3. Reject unavailable resources (`MAINTENANCE`, `OUT_OF_SERVICE`, `INACTIVE`, `ON_LEAVE`).
4. Define a ±12-hour window around the requested start.
5. Query for any `SCHEDULED` or `IN_PROGRESS` trip in that window with the same vehicle **or** driver.
6. Reject with `409` and the conflicting trip number.
7. Generate `TRP-{year}-{sequence}` with a collision check.
8. In a transaction: create the trip, write the initial history entry, and notify the driver.

The 12-hour window is deliberately conservative: it protects loading/unloading time and typical intercity transit buffers without a full routing engine.

### 7.4 Trip lifecycle implementation

The status endpoint loads the trip with ownership scoping, validates the transition, then runs one transaction that:

- updates trip status/timestamps/current position,
- updates vehicle and driver status (`ON_TRIP` / `AVAILABLE`),
- appends a history row with the acting user and note,
- upserts delivery proof on completion,
- creates notifications for the creator and driver (excluding the actor).

Because all writes are in one transaction, a failure cannot leave a vehicle marked on-trip for a trip that did not start, or release a vehicle for a trip that failed to complete.

### 7.5 Fuel workflow

Fuel totals are never trusted from the client. The server computes `totalCost = round(liters × pricePerLiter, 2)`. If a trip is linked, the API checks that the trip belongs to the vehicle and — for drivers — to the driver. When the submitted odometer is higher than the stored reading, the vehicle odometer is advanced in the same transaction. Drivers only see and delete their own fuel logs.

### 7.6 Maintenance workflow

Maintenance status controls vehicle availability:

- `SCHEDULED` / `OVERDUE`: vehicle remains as-is.
- `IN_PROGRESS`: vehicle becomes `MAINTENANCE` unless it is already `OUT_OF_SERVICE`.
- `COMPLETED`: vehicle becomes `AVAILABLE` (or stays out of service), `lastServiceAt` and `completedDate` are set, and ops receive a notification when the vehicle was in the workshop.
- `CANCELLED`: vehicle returns to `AVAILABLE` if it was in maintenance.

This makes maintenance a first-class dispatch constraint rather than a note.

### 7.7 GPS and live map

`POST /api/trips/[id]/location` inserts a ping and updates the trip's current coordinates. The live endpoint returns only `IN_PROGRESS` trips, scoped to the driver when applicable. The client fetches every 30 seconds and exposes a manual refresh. Leaflet is dynamically imported with `ssr: false` to avoid server-side access to `window`. Custom `divIcon` markers show pickup (A), drop-off (B) and truck positions, with a dashed polyline from origin through current position to destination.

### 7.8 Dashboards and charts

The admin/dispatcher dashboard includes:

1. **Trip volume** — stacked bars by month and status.
2. **Fleet status** — donut of available, on-trip, maintenance and out-of-service vehicles.
3. **Fuel spend** — area chart of monthly cost.
4. **Driver distance** — horizontal bars of completed distance.

Drivers receive a scoped dashboard with their own trip counts, distance and fuel charts plus a trip workspace. All charts use responsive containers and a shared tooltip style.

### 7.9 Reports and export

The reports page computes completion rate, completed distance, fuel efficiency (km/L) and operating cost from live data. It also builds per-driver and per-vehicle performance tables and six-month maintenance trends. ExcelJS produces three workbooks:

- **Trips:** trip number, schedule, vehicle, driver, route, status, distance, cargo and weight.
- **Fuel:** date, vehicle, trip, litres, price, total, odometer, station and logger, plus a bold total row.
- **Maintenance:** vehicle, type, description, scheduled/completed dates, status, cost and vendor.

Headers use the brand’s dark slate/amber palette, freeze the first row and enable auto-filtering.

### 7.10 Validation and error handling

- Every mutation parses a Zod schema; schemas coerce numeric/date strings, trim text and bound values.
- Prisma unique/foreign-key/not-found errors are mapped to friendly `409`/`400`/`404` messages.
- Unknown errors log server-side and return a generic `500` message without stack traces.
- The client shows inline form errors and Sonner toasts for network/API failures.
- Route-level `notFound()` hides trips that do not belong to a driver.

### 7.11 Responsive and accessible UI

The shell uses a fixed sidebar on desktop and a slide-over drawer on mobile. Tables wrap in horizontal scroll containers, KPI grids collapse from four to two to one column, and dialogs use Radix focus management. Icon-only buttons carry `aria-label`; fields use visible labels; status is communicated with text as well as colour.

### 7.12 Seed data

`prisma/seed.ts` clears and repopulates all tables with:

- 8 users: 1 admin, 1 dispatcher, 6 drivers.
- 8 vehicles across seven cities, including on-trip, maintenance, out-of-service and expiring-insurance cases.
- 18 trips: 10 completed, 2 in progress, 4 scheduled, 1 cancelled, plus one additional completed history row.
- Fuel logs derived from completed distances with realistic Pakistani fuel prices.
- 8 maintenance records spanning overdue, in-progress, scheduled and completed.
- Delivery proofs, GPS history, status timelines and notifications.

The data is deterministic enough for screenshots and demonstrations while covering every UI state.

---

## 8. Testing and validation

### 8.1 Strategy

Testing combined static analysis, API checks and a structured manual regression matrix. The full matrix is in [`TESTING.md`](TESTING.md); it covers authentication, RBAC, each CRUD module, dispatch conflicts, status transitions, maintenance effects, reports, notifications, responsive layouts and security checks.

### 8.2 Static verification

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Pass — no type errors |
| ESLint | `npm run lint` | Pass — no warnings/errors |
| Production build | `npm run build` | Pass — all routes compiled |
| Prisma client | `npx prisma generate` | Pass |
| Schema validation | `npx prisma validate` | Pass |
| Migration SQL | `prisma migrate diff` | Generated (`0001_init`) |

### 8.3 Functional coverage

The regression suite verifies:

- valid/invalid login, inactive accounts, logout, deep-link protection;
- all three roles see the correct navigation and are blocked from forbidden routes/APIs;
- vehicle and driver CRUD, duplicate handling, expiry warnings and soft deletion;
- dispatch availability, 12-hour conflict rejection and distance estimation;
- start/complete/cancel transitions and their effects on vehicle/driver status;
- proof of delivery and timeline history;
- GPS ping insertion and live map refresh;
- fuel cost calculation, trip/vehicle consistency and odometer sync;
- maintenance status → vehicle availability effects;
- Excel exports for all three report types;
- notification generation, read state and ownership;
- empty states, validation messages, toasts and responsive layouts.

### 8.4 Security validation

| Check | Result |
| --- | --- |
| Passwords hashed with bcrypt (cost 12) | ✅ |
| JWT in httpOnly cookie, not localStorage | ✅ |
| Proxy rejects unauthenticated page requests | ✅ |
| API rejects missing session with `401` | ✅ |
| API rejects wrong role with `403` | ✅ |
| Driver ownership checked for trips, fuel and notifications | ✅ |
| No password hash in API responses | ✅ |
| Prisma parameterisation (no raw SQL) | ✅ |
| Zod blocks unknown/oversized input | ✅ |
| Deactivated accounts lose access on next request | ✅ |

### 8.5 Limitations

- No automated browser E2E suite is included; the matrix is manual and repeatable.
- GPS is simulated, so accuracy/telemetry edge cases (signal loss, drift) are out of scope.
- Email/SMS delivery is not exercised in the demo.
- Load testing was not performed; queries are bounded and indexed for expected internship-scale data.

---

## 9. Deployment and operations

### 9.1 Local setup

```bash
npm install
cp .env.example .env      # fill Supabase URLs + JWT secret
npm run db:push
npm run db:seed
npm run dev
```

### 9.2 Supabase configuration

1. Create a project in the region closest to the users.
2. Copy the pooled connection string (port 6543) to `DATABASE_URL` with `pgbouncer=true&connection_limit=5&sslmode=require`.
3. Copy the direct connection string (port 5432) to `DIRECT_URL`.
4. Generate `JWT_SECRET` with 48 random bytes.
5. Run schema push and seed from the local machine.

### 9.3 Vercel deployment

- Import the GitHub repository.
- Add `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` and `NEXT_PUBLIC_APP_URL`.
- Build with `npm run build`; `postinstall` generates Prisma Client.
- Push/seed the production database once.
- Use the pooled Supabase URL on serverless to avoid connection exhaustion.
- Set `NEXT_PUBLIC_APP_URL` to the deployed URL.

### 9.4 Operational notes

- Supabase free projects pause after inactivity; wake before demos.
- Keep `JWT_SECRET` stable; rotation invalidates sessions.
- Database backups are handled by Supabase; export reports provide an additional operational snapshot.
- Logs are available in Vercel and Supabase; API errors are logged server-side without exposing internals.

---

## 10. Results and requirement traceability

### 10.1 Delivered outcomes

| Requirement | Evidence |
| --- | --- |
| Authentication + RBAC | Login page, proxy, `requireApiRole`, role-specific navigation, test matrix |
| 3NF ERD | `docs/ERD.md`, Prisma schema, generated ERD image |
| Validation/error handling | Zod schemas, API envelope, inline errors, toasts, `handleApiError` |
| Responsive UI | Mobile drawer, responsive grids/tables, 390/768/1440 checks |
| Dashboard ≥3 charts | Four Recharts visualisations on the admin dashboard |
| Vehicle/driver records | Full CRUD modules with availability and expiry states |
| Trip assignment/status | Dispatch dialog, conflict rule, state machine, proof |
| Fuel/maintenance | Cost engine, odometer sync, workshop workflow, alerts |
| Map view | Leaflet live map with markers, routes and refresh |
| Delivery reports | KPI page, performance tables, three XLSX exports |
| Maintenance alerts | Overdue banner, radar, notifications, vehicle lockout |
| Documentation | README, ERD, API, testing, screenshots, demo script, this report |

### 10.2 Demonstrated workflows

1. **Dispatch:** choose route and resources → distance auto-fills → conflict rules protect the schedule → trip appears on the board and driver is notified.
2. **Execution:** start trip → resources become on-trip → GPS pings move the marker → live map shows the route.
3. **Completion:** recipient details captured → proof stored → resources released → dispatcher notified.
4. **Cost control:** fuel logged with computed totals and odometer sync → maintenance scheduled → vehicle locked out of dispatch while in the workshop → reports show cost and efficiency.
5. **Governance:** admin manages users/roles, deactivates accounts, reviews notifications and downloads audit workbooks.

### 10.3 Screenshot gallery

The captured set is stored in `docs/screenshots/` at 1440×900. The capture checklist is in [`SCREENSHOTS.md`](SCREENSHOTS.md).

![Login with demo role autofill](screenshots/01-login.png)

*Figure 10.1 — Sign-in screen with the three demo-role autofill chips and httpOnly JWT session messaging.*

![Admin operations dashboard](screenshots/02-dashboard-admin.png)

*Figure 10.2 — Admin dashboard: fleet KPIs, overdue-maintenance alert, trip-volume and fuel-spend charts, fleet status donut and maintenance radar.*

![Vehicle registry](screenshots/03-vehicles.png)

*Figure 10.3 — Vehicle registry with eight seeded vehicles, capacity, odometer, insurance warnings and the add/edit dialog.*

![Trip detail with live route](screenshots/04-trip-detail.png)

*Figure 10.4 — In-progress trip TRP-2026-011: route map, pickup/drop-off cards, dispatch summary and trip lifecycle actions.*

![Live fleet map](screenshots/05-live-map.png)

*Figure 10.5 — Live map with both moving vehicles, route polyline and the selected Karachi → Islamabad trip.*

![Maintenance board](screenshots/06-maintenance.png)

*Figure 10.6 — Maintenance board with the overdue banner, workshop KPIs and the row action menu (edit, start, cancel, delete).*

![Reports and exports](screenshots/07-reports.png)

*Figure 10.7 — Reports: completion rate, distance, fuel efficiency and operating cost, three charts and Excel download cards.*

![Users and roles](screenshots/08-users-roles.png)

*Figure 10.8 — Users and roles: all eight accounts with role chips; the role-permission cards are shown in full in `docs/screenshots/08b-role-permissions.png`.*

Additional captures: the Add-vehicle dialog (`03b-add-vehicle-dialog.png`) and the driver-scoped dashboard (`09-driver-dashboard.png`) provide extra evidence for CRUD and RBAC.

---

## 11. Challenges and lessons learned

| Challenge | Resolution | Lesson |
| --- | --- | --- |
| Prisma 7 introduced breaking changes during setup | Pinned Prisma 6.19 and generated the client successfully | Pin major versions for reproducible internship builds. |
| Next.js 16 renamed middleware to Proxy and made route params asynchronous | Followed the installed docs; used `src/proxy.ts` and `await params` | Always code against the installed framework version, not memory. |
| Supabase pooled vs direct connections | Used pooled `DATABASE_URL` for the app and `DIRECT_URL` for Prisma | Serverless Postgres needs pooling-aware configuration. |
| React 19 lint rule against impure render functions | Passed `now` from server pages instead of calling `Date.now()` during render | Keep render pure; derive time once per request. |
| Leaflet requires `window` | Dynamic import with `ssr: false` and a loading state | Browser-only libraries must be isolated from server rendering. |
| Multi-table consistency | Wrapped trip, maintenance and fuel writes in Prisma transactions | Domain invariants belong in the database transaction, not the UI. |
| Map tiles and demo reliability | Documented pre-flight checks and a backup plan in the demo script | Record demos with network dependencies warm. |

---

## 12. Future work

1. **Supabase Storage** for vehicle photos, fuel receipts, delivery signatures and proof photos.
2. **Email/SMS alerts** using the existing Nodemailer scaffold and a queue for reliability.
3. **Driver PWA** with background geolocation and offline trip updates.
4. **Route optimisation** (OSRM/GraphHopper) and toll/freight cost modelling.
5. **Customer portal** with public tracking links and proof downloads.
6. **Automated tests** (Vitest for validators/domain rules, Playwright for critical flows).
7. **Audit exports and scheduled reports** delivered by email.
8. **Multi-tenant support** for logistics companies with isolated data.
9. **Advanced analytics** — fuel anomaly detection, driver safety scoring, predictive maintenance.
10. **Role granularity** — fleet manager vs finance vs read-only auditor.

---

## 13. Conclusion

FleetFlow delivers a complete, coherent fleet operations system rather than a collection of CRUD screens. The project connects vehicle and driver availability to dispatch, connects dispatch to proof and live tracking, connects fuel and maintenance to real operating cost, and connects every action to an audit trail and notification. The 3NF schema, transactional business rules and layered role checks provide a solid foundation, while the dashboard, map and Excel exports make the data useful to operations and management.

The implementation meets the internship requirements: a modern Next.js/Node.js front end and backend, Supabase PostgreSQL, JWT authentication with RBAC, a documented 3NF ERD, validated APIs, a responsive UI, at least three dashboard charts, clean project structure and complete documentation. It is ready for demonstration, review and extension.

---

## 14. References

1. Next.js documentation, *App Router, Route Handlers, Proxy* (installed v16.5 docs).
2. Prisma documentation, *Schema, relations, transactions, migrations*.
3. Supabase documentation, *Database connections and connection pooling*.
4. PostgreSQL documentation, *Constraints, indexes and transaction isolation*.
5. OWASP, *Authentication Cheat Sheet* and *Authorization Cheat Sheet*.
6. Leaflet and OpenStreetMap documentation.
7. Recharts documentation.
8. ExcelJS documentation.
9. Zod documentation.
10. `jose` and `bcryptjs` documentation.

---

## 15. Appendices

### Appendix A — Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@fleetflow.pk` | `Admin@123` |
| Dispatcher | `dispatcher@fleetflow.pk` | `Dispatcher@123` |
| Driver | `driver1@fleetflow.pk` | `Driver@123` |

### Appendix B — API summary

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Vehicles | `GET/POST /api/vehicles`, `GET/PATCH/DELETE /api/vehicles/[id]` |
| Drivers | `GET/POST /api/drivers`, `GET/PATCH/DELETE /api/drivers/[id]` |
| Trips | `GET/POST /api/trips`, `GET/PATCH /api/trips/[id]`, `POST /api/trips/[id]/status`, `POST /api/trips/[id]/location`, `GET /api/trips/live` |
| Fuel | `GET/POST /api/fuel`, `DELETE /api/fuel/[id]` |
| Maintenance | `GET/POST /api/maintenance`, `PATCH/DELETE /api/maintenance/[id]` |
| Notifications | `GET/PATCH/DELETE /api/notifications`, `PATCH/DELETE /api/notifications/[id]` |
| Users | `GET/POST /api/users`, `PATCH/DELETE /api/users/[id]` |
| Reports | `GET /api/reports/export?type=trips\|fuel\|maintenance` |

Full contracts are in [`API.md`](API.md).

### Appendix C — Screenshot set

1. Login with role autofill.
2. Admin dashboard with four charts.
3. Vehicle registry with add/edit dialog.
4. Trip detail with live route and timeline.
5. Live map with active vehicles.
6. Maintenance board with overdue alert.
7. Reports page with Excel exports.
8. Users and role permissions.

### Appendix D — Environment variables

```env
DATABASE_URL="postgresql://...pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&sslmode=require"
DIRECT_URL="postgresql://...pooler.supabase.com:5432/postgres?sslmode=require"
JWT_SECRET="<48-byte-random-hex>"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Optional: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_*`.

---

*End of report.*
