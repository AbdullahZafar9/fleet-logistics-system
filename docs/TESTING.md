# FleetFlow — Testing Guide

> Project 6 · Fleet & Logistics Management System
> Test approach: static checks + API/role verification + full manual UX regression against seeded PostgreSQL data.

---

## 1. Test environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (also verified on Linux CI conventions) |
| Node.js | 22.23.2 |
| npm | 10.x |
| Database | PostgreSQL 15+ (Supabase) |
| Browser | Chrome / Edge (latest) |
| Viewports | 1440×900 desktop, 1024×768 tablet, 390×844 mobile |
| App URL | `http://localhost:3000` |

### Pre-flight

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

Reset the demo data at any time with `npm run db:seed` (it clears and re-inserts all tables).

### Static checks

```bash
npm run typecheck   # TypeScript strict, no emit
npm run lint        # ESLint (flat config, Next.js rules)
npm run build       # Production build + route compilation
```

All three must finish with exit code `0`.

---

## 2. Test accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@fleetflow.pk` | `Admin@123` |
| Dispatcher | `dispatcher@fleetflow.pk` | `Dispatcher@123` |
| Driver (active trip) | `driver1@fleetflow.pk` | `Driver@123` |
| Driver (available) | `driver3@fleetflow.pk` | `Driver@123` |

Seed facts used by the tests:

- 18 trips: 10 completed, 2 in progress (`TRP-2026-011`, `TRP-2026-012`), 4 scheduled, 1 cancelled.
- 8 vehicles: 2 on trip, 1 in maintenance, 1 out of service, 4 available.
- 6 drivers: 2 on trip, 4 available.
- `KHI-4821` and `LHR-7734` are already on trips.
- `KHI-9012` is in maintenance.
- `PEW-8843` is out of service and has insurance expired.

---

## 3. Authentication & session tests

| ID | Test | Steps | Expected |
| --- | --- | --- | --- |
| AUTH-01 | Valid admin login | Open `/login`, sign in as admin | Redirect to `/dashboard`; sidebar shows Dashboard, Trips, Map, Vehicles, Drivers, Fuel, Maintenance, Reports, Users, Notifications |
| AUTH-02 | Valid dispatcher login | Sign in as dispatcher | Dashboard loads; **Users** is not present in the sidebar |
| AUTH-03 | Valid driver login | Sign in as `driver1` | Driver dashboard; no Vehicles/Drivers/Maintenance/Reports/Users/Map nav items |
| AUTH-04 | Invalid password | Use `admin@fleetflow.pk` + `wrong` | Inline error `Invalid email or password.`; stays on `/login`; no cookie set |
| AUTH-05 | Unknown email | Use `nobody@fleetflow.pk` | Same generic invalid-credentials error (no account enumeration) |
| AUTH-06 | Inactive account | Deactivate a test account as admin, then try to sign in | Same generic `401 Invalid email or password.` response; no session cookie (avoids account enumeration) |
| AUTH-07 | Session persistence | Sign in, refresh the page, open a new tab | Session remains for 7 days; no redirect to login |
| AUTH-08 | Logout | Click avatar → Sign out | Redirect to `/login`; protected URL redirects back to login |
| AUTH-09 | Deep-link guard | While signed out, open `/reports` | Redirect to `/login` |
| AUTH-10 | Role guard | Sign in as driver and open `/users` manually | Redirect to `/dashboard` (proxy gate) |
| AUTH-11 | API guard | `curl http://localhost:3000/api/trips` without cookie | `401 { "error": "Unauthorized" }` |
| AUTH-12 | API role guard | Use a driver cookie on `POST /api/vehicles` | `403 { "error": "Forbidden" }` |

---

## 4. Dashboard tests

| ID | Test | Expected |
| --- | --- | --- |
| DASH-01 | Admin KPIs | Fleet size, available vehicles, active trips and monthly fuel spend match the seed |
| DASH-02 | Charts | Trip-volume stacked bars, fleet-status donut, fuel-spend area chart and driver-distance chart render without console errors |
| DASH-03 | Maintenance radar | Overdue and due-soon jobs appear with vehicle plates and dates |
| DASH-04 | Active trips panel | `TRP-2026-011` and `TRP-2026-012` are listed with driver, route and live badge |
| DASH-05 | Activity timeline | Recent status changes and fuel logs are shown newest-first |
| DASH-06 | Quick actions | Each shortcut navigates to the correct module |
| DASH-07 | Driver dashboard | Shows only the signed-in driver's trips, distance and fuel charts; no company-wide financial panels |
| DASH-08 | Responsive layout | Cards stack to one column on 390px; charts remain legible; nav opens as a drawer |

---

## 5. Vehicles tests

| ID | Test | Steps | Expected |
| --- | --- | --- | --- |
| VEH-01 | List & search | Open `/vehicles`, search `Hino` | Only Hino vehicles remain |
| VEH-02 | Status filter | Filter `MAINTENANCE` | Only `KHI-9012` |
| VEH-03 | Create valid | Add plate `LHR-4455`, truck, Hino 500, 2024, 12,000 kg | Toast success; row appears without reload |
| VEH-04 | Duplicate plate | Create another `LHR-4455` | `409` error: record with this plate already exists |
| VEH-05 | Validation | Year `1980`, capacity `0`, negative odometer | Form blocks submit / API returns `422` with field messages |
| VEH-06 | Edit | Change odometer and insurance expiry | Persisted after refresh |
| VEH-07 | Delete blocked | Try to delete `KHI-4821` (active trip) | `409` message; row remains |
| VEH-08 | Delete allowed | Delete the newly created vehicle | Row disappears; success toast |
| VEH-09 | Insurance warning | Vehicles expiring within 30 days show an amber warning; expired show red |
| VEH-10 | RBAC | Dispatcher can create/edit but has no delete action; driver cannot open the page |

---

## 6. Drivers tests

| ID | Test | Steps | Expected |
| --- | --- | --- | --- |
| DRV-01 | List | Open `/drivers` | 6 drivers with licence, expiry, phone, duty status, trip count |
| DRV-02 | Search | Search `Bilal` | One profile |
| DRV-03 | Create | Add driver with unique email + licence | Account + profile created; can sign in with the chosen/default password |
| DRV-04 | Duplicate email | Reuse `driver1@fleetflow.pk` | `409` inline error |
| DRV-05 | Expiry warning | Inspect licences expiring within 60 days | Amber/red badge |
| DRV-06 | Edit status | Set a driver to `ON_LEAVE` | Status persists; driver no longer selectable for dispatch |
| DRV-07 | Deactivate blocked | Deactivate `driver1` (active trip) | `409`; account remains active |
| DRV-08 | Deactivate allowed | Deactivate an available driver | Confirmation required; account becomes inactive and cannot sign in |
| DRV-09 | Driver scope | Sign in as `driver3`, open `/drivers` | Redirected away; API `/api/drivers/{otherId}` returns `403` |

---

## 7. Trip dispatch tests

| ID | Test | Steps | Expected |
| --- | --- | --- | --- |
| TRIP-01 | List | Open `/trips` | 18 seeded trips, newest scheduled first; status chips and filters work |
| TRIP-02 | Search | Search `Sukkur` | `TRP-2026-008` matches on origin |
| TRIP-03 | Dispatch dialog | Click **New trip** | Origin/destination city selectors, vehicle and driver dropdowns, cargo, schedule and notes |
| TRIP-04 | Distance auto-calc | Select Karachi → Lahore | Distance auto-fills ≈ 1,240 km (haversine, rounded) |
| TRIP-05 | Availability filtering | Open vehicle dropdown | `KHI-4821`, `LHR-7734` (on trip) and `KHI-9012` (maintenance) are unavailable/disabled |
| TRIP-06 | Conflict rule | Dispatch `MUL-3345` + `Usman Tariq` at the same time as `TRP-2026-014` | `409` conflict message naming the existing trip |
| TRIP-07 | Create valid | Dispatch an available vehicle/driver 2+ days out | `201`; new `TRP-2026-019`; driver receives `TRIP_ASSIGNED` notification |
| TRIP-08 | Validation | Blank origin or coordinates outside range | `422` with field-level details |
| TRIP-09 | Trip detail | Open the created trip | Route preview, dispatch summary, vehicle, driver, timeline and proof panel |
| TRIP-10 | Start | Click **Start trip** | Status `IN_PROGRESS`; vehicle + driver become `ON_TRIP`; timeline entry |
| TRIP-11 | Location ping | Send lat/lng with speed | Toast success; map marker moves; latest ping timestamp updates |
| TRIP-12 | Complete | Enter recipient name/phone/notes, confirm | Status `COMPLETED`; vehicle + driver `AVAILABLE`; proof visible; creator notified |
| TRIP-13 | Terminal guard | Try to start/complete a completed trip via API | `409` invalid transition |
| TRIP-14 | Cancel | Cancel a scheduled trip | Status `CANCELLED`; vehicle + driver released; timeline records cancellation |
| TRIP-15 | Driver restriction | As driver, call status API with `CANCELLED` | `403` drivers can only start/complete |
| TRIP-16 | Driver scope | `driver3` opens `TRP-2026-011` (driver1) | `404`/redirect; cannot see another driver's trip |

---

## 8. Live map tests

| ID | Test | Expected |
| --- | --- | --- |
| MAP-01 | Map renders | OpenStreetMap tiles load inside `/map`; no missing-tile or CSP errors |
| MAP-02 | Active markers | Two trucks appear for `TRP-2026-011` and `TRP-2026-012` with A/B markers and dashed routes |
| MAP-03 | Sidebar selection | Selecting a trip focuses it on the map and shows plate, driver, speed and route distance |
| MAP-04 | Auto refresh | Wait 30 seconds; request to `/api/trips/live` fires and `Updated … ago` changes |
| MAP-05 | Manual refresh | Click refresh; spinner runs and data updates |
| MAP-06 | Ping updates marker | Send a ping from trip detail, return to `/map`, refresh | Marker moves to the new coordinate |
| MAP-07 | Empty state | Complete/cancel both in-progress trips | Map panel shows “No live vehicles to display” |
| MAP-08 | Driver scope | driver1 sees only their in-progress trip; driver3 sees empty state |
| MAP-09 | Popups | Clicking a marker shows plate, trip, driver, route and last speed |
| MAP-10 | Responsive | Map remains usable at 390px; sidebar stacks above map |

---

## 9. Fuel tests

| ID | Test | Expected |
| --- | --- | --- |
| FUEL-01 | KPI cards | Total spend, month-to-date, litres and average price match seeded logs |
| FUEL-02 | Search/filter | Filter by plate and search station; table updates |
| FUEL-03 | Create | Vehicle + date + litres + price + odometer + station | `201`; total auto-calculated; odometer raises if higher |
| FUEL-04 | Trip validation | Attach a trip that belongs to another vehicle | `409` |
| FUEL-05 | Wrong trip ownership | As driver, attach another driver's trip | `403` |
| FUEL-06 | Validation | 0 litres, negative price | `422`/form validation |
| FUEL-07 | Delete own | Driver deletes own log | Row disappears |
| FUEL-08 | Delete other's | Driver cannot see another driver's logs; API delete returns `403` |
| FUEL-09 | Empty state | Filter to no matches | Empty state with reset action |
| FUEL-10 | Footer totals | Footer litres/cost match the filtered set |

---

## 10. Maintenance tests

| ID | Test | Expected |
| --- | --- | --- |
| MNT-01 | Overdue alert | Open `/maintenance`; banner states the number of overdue jobs |
| MNT-02 | Filters | Status filter and search work |
| MNT-03 | Create | Schedule a preventive job for an available vehicle | `201`; vehicle stays available while `SCHEDULED` |
| MNT-04 | Start job | Set status `IN_PROGRESS` | Vehicle becomes `MAINTENANCE`; hidden from dispatch |
| MNT-05 | Complete job | Mark completed | `completedDate`, `lastServiceAt` set; vehicle `AVAILABLE`; ops notification |
| MNT-06 | Cost/vendor | Add cost + vendor | Persisted and visible in table/report |
| MNT-07 | Cancel job | Cancel an in-progress job | Vehicle released to `AVAILABLE` |
| MNT-08 | Out-of-service guard | Start maintenance on `PEW-8843` | Vehicle stays `OUT_OF_SERVICE` |
| MNT-09 | Delete | Admin deletes a record; dispatcher has no delete item | Admin only |
| MNT-10 | Overdue highlighting | Past scheduled jobs get a rose row/date | Visual warning correct |

---

## 11. Reports tests

| ID | Test | Expected |
| --- | --- | --- |
| REP-01 | KPIs | Completion rate, distance, fuel efficiency and operating cost reconcile with seed |
| REP-02 | Charts | Fuel-by-vehicle, maintenance trend and delivery mix render |
| REP-03 | Driver table | Completed/assigned/distance totals are correct |
| REP-04 | Vehicle table | Fuel, service and km/L per vehicle are correct |
| REP-05 | Trips export | Download `type=trips`; file opens; 18 rows + styled header; columns correct |
| REP-06 | Fuel export | TOTAL row equals sum of litres and cost |
| REP-07 | Maintenance export | Completed/cancelled statuses and costs appear |
| REP-08 | Date filter | `from`/`to` restrict exported rows |
| REP-09 | Unknown type | `type=foo` → `400` |
| REP-10 | RBAC | Driver cannot open `/reports` or call the export API (`403`) |

---

## 12. Users, roles & notifications

| ID | Test | Expected |
| --- | --- | --- |
| USR-01 | Admin list | 8 seeded users, roles and last sign-in shown |
| USR-02 | Create dispatcher | Form creates account; can sign in |
| USR-03 | Role update | Change dispatcher → admin | Access updates on next request |
| USR-04 | Self-protection | Try to deactivate/demote own account | `409` |
| USR-05 | Promote to driver | PATCH `role: DRIVER` | `409`, use Drivers module |
| USR-06 | Deactivate | Deactivate a dispatcher | Login blocked; status shows inactive |
| USR-07 | Notifications | Assign a trip; driver sees unread badge and `TRIP_ASSIGNED` item |
| USR-08 | Mark all read | Badge clears; unread filter empty |
| USR-09 | Clear read | Read items deleted; unread preserved |
| USR-10 | Ownership | PATCH another user's notification id → `403` |
| USR-11 | Dispatcher guard | Dispatcher opening `/users` → redirect; API `403` |

---

## 13. Cross-cutting tests

| ID | Area | Expected |
| --- | --- | --- |
| UX-01 | Loading/empty states | Every table has an empty state; map has a no-vehicles state |
| UX-02 | Toasts | Success and failure toasts appear for every mutation |
| UX-03 | Forms | Required fields, min/max, date and numeric constraints are visible |
| UX-04 | Keyboard | Tab order reaches inputs/buttons; Escape closes dialogs |
| UX-05 | Responsive | 390px, 768px and 1440px layouts have no horizontal scrolling (tables scroll inside their container) |
| UX-06 | Accessibility | Icon buttons have labels; dialogs have titles/descriptions; colour contrast is readable |
| ERR-01 | 404 | Unknown trip id shows the Next.js not-found page |
| ERR-02 | 500 handling | API returns a generic message without stack traces |
| ERR-03 | Network failure | Client catches fetch errors and shows a toast |
| SEC-01 | Cookie | JWT is `HttpOnly`; not readable from `document.cookie` |
| SEC-02 | Password | Password hash never appears in any API response |
| SEC-03 | SQL injection | `search=' OR 1=1--` returns no unexpected rows (Prisma parameterisation) |
| SEC-04 | XSS | A cargo note containing `<script>` renders as text |

---

## 14. Production build checks

```bash
npm run typecheck
npm run lint
npm run build
npm run start
```

Verify:

- `/login` is reachable without a session.
- `/dashboard`, `/trips`, `/map`, `/vehicles`, `/drivers`, `/fuel`, `/maintenance`, `/reports`, `/users`, `/notifications`, `/trips/[id]` are all dynamic (`ƒ`) and render.
- Excel download works in production mode.
- `Secure` cookie is set when `NODE_ENV=production` over HTTPS.
- No secrets are present in the client bundle (`NEXT_PUBLIC_*` only).

---

## 15. Executed verification (5 December 2026)

The following checks were run against the seeded Supabase database with the production server (`npm run build && npm run start`).

| Area | Executed checks | Result |
| --- | --- | --- |
| Static | `npm run typecheck`, `npm run lint`, `npm run build` | All exit `0`; 26 routes compiled |
| Auth | Admin, dispatcher and driver login; cookie session; logout | All pass |
| RBAC | Driver on `/api/users` and `/api/reports/export` | `403` for both |
| Users | Create dispatcher → sign in → deactivate → sign-in blocked → delete | `201`, `200`, `200`, `401`, `200`; admin self-deactivation `409` |
| Dispatch | Dispatcher created `TRP-2026-019` (Karachi → Lahore, HYD-5521, Zain Abbas) and logged 100 L @ Rs 285 | Trip and fuel log created; availability validation held |
| Trips | Driver opens own trip vs another driver's trip; sends GPS ping; completes delivery with proof | Own trip `200`, other trip `404`, ping `201`, proof stored, vehicle/driver released |
| Maintenance | Start job then complete with cost | Vehicle moves `MAINTENANCE` → `AVAILABLE`; completion date and cost saved |
| Reports | Export trips, fuel and maintenance workbooks; unknown type | Three valid XLSX downloads (7.5–8.2 KB); unknown type `400` |
| Notifications | List unread, mark all read, repeat | `3` unread → `0`; second PATCH idempotent |
| Screenshots | Capture all eight primary shots at 1440×900 | Captured; see `docs/screenshots/` |

Smoke-test records were removed afterwards and the seed state was restored (18 trips, 11 fuel logs, `TRP-2026-011` in progress, `KHI-9012` overdue maintenance). Run `npm run db:seed` before a demo to guarantee this state.

---

## 16. Regression smoke script (5 minutes)

1. Sign in as dispatcher.
2. Create a trip **tomorrow (or 4 days out)** with an available vehicle/driver; the seed already books days +2, +3, +5 and +6.
3. Start it, send a ping, open the live map, complete it with proof.
4. Log fuel for the vehicle; schedule and start maintenance; complete it.
5. Open reports and download all three workbooks.
6. Sign in as admin; create a dispatcher; deactivate them; check notifications.
7. Sign in as driver1; confirm only own trips, start/complete flow, personal dashboard.
8. Run `npm run typecheck && npm run lint && npm run build`.

---

## 17. Known constraints

- Supabase free-tier projects pause after inactivity; wake the project before a demo.
- Maps use public OpenStreetMap tiles and require internet access.
- Email/SMS delivery is scaffolded (Nodemailer) but not enabled in the live demo; in-app notifications are fully functional.
- GPS data is simulated through the **Send location ping** dialog (no physical tracker integration).
