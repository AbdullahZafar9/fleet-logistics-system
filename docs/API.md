# FleetFlow — API Reference

> Base URL: `http://localhost:3000` (development)
> All endpoints are implemented as Next.js Route Handlers under `src/app/api/`.
> Every response is JSON except the Excel export.

---

## 1. Conventions

### Response envelope

Success:

```json
{
  "data": { }
}
```

Error:

```json
{
  "error": "Human-readable message",
  "details": [
    {
      "path": ["liters"],
      "message": "Too small: expected number to be >0"
    }
  ]
}
```

`details` is present for validation failures (`422`) and may be omitted otherwise.

### Authentication

FleetFlow uses a **signed JWT session cookie**:

| Property | Value |
| --- | --- |
| Cookie name | `fleetflow_session` |
| Flags | `HttpOnly`, `SameSite=Lax`, `Secure` in production |
| Lifetime | 7 days |
| Algorithm | HS256 (`jose`) |

The browser sends the cookie automatically. The API never accepts a bearer token.
For command-line testing, first call the login endpoint and save the cookie jar.

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@fleetflow.pk","password":"Admin@123"}'

curl -b cookies.txt http://localhost:3000/api/trips
```

### Status codes

| Code | Meaning |
| --- | --- |
| `200` | Success |
| `201` | Resource created |
| `400` | Invalid JSON, malformed id or unknown report type |
| `401` | Missing, expired or invalid session |
| `403` | Authenticated but role/ownership not allowed |
| `404` | Resource does not exist (or is hidden from a driver) |
| `409` | Business-rule conflict (double booking, invalid transition, duplicate email, active-trip deletion) |
| `422` | Zod validation failure |
| `500` | Unexpected server/database error |

### Role notation

| Symbol | Roles |
| --- | --- |
| **Admin** | `ADMIN` only |
| **Ops** | `ADMIN`, `DISPATCHER` |
| **Any** | Any authenticated role |
| **Driver-scoped** | Drivers only see their own records; admin/dispatcher see all |

---

## 2. Authentication

### `POST /api/auth/login`

Public. Verifies the bcrypt password, rejects inactive accounts and updates `lastLoginAt`.

**Request**

```json
{
  "email": "admin@fleetflow.pk",
  "password": "Admin@123"
}
```

**Response `200`**

```json
{
  "data": {
    "user": {
      "id": "clx…",
      "name": "Abdullah Zafar",
      "email": "admin@fleetflow.pk",
      "role": "ADMIN"
    }
  }
}
```

**Errors**

| Status | Reason |
| --- | --- |
| `401` | `Invalid email or password.` |
| `403` | Account deactivated |
| `422` | Email/password missing or invalid |

The response also sets `Set-Cookie: fleetflow_session=…; HttpOnly; Path=/; SameSite=Lax`.

### `POST /api/auth/logout`

Public. Deletes the session cookie.

```json
{ "data": { "success": true } }
```

### `GET /api/auth/me`

Any. Returns the current user (from the database, not only the token).

```json
{
  "data": {
    "id": "clx…",
    "name": "Ayesha Khan",
    "email": "dispatcher@fleetflow.pk",
    "phone": "+92 321 7654321",
    "role": "DISPATCHER",
    "avatarUrl": null,
    "isActive": true
  }
}
```

`401` when the cookie is absent/expired or the account has been deactivated.

---

## 3. Vehicles

### `GET /api/vehicles` — Ops

Query parameters:

| Param | Type | Description |
| --- | --- | --- |
| `search` | string | Matches plate, make or model (case-insensitive) |
| `status` | enum / `ALL` | `AVAILABLE`, `ON_TRIP`, `MAINTENANCE`, `OUT_OF_SERVICE` |
| `type` | enum / `ALL` | `TRUCK`, `VAN`, `PICKUP`, `TRAILER`, `BUS`, `MINI_TRUCK` |

Returns `{ data: { items: Vehicle[] } }` with `_count` for trips, fuel logs and maintenance.

### `POST /api/vehicles` — Ops

```json
{
  "plateNumber": "LHR-4455",
  "type": "TRUCK",
  "make": "Hino",
  "model": "500 Series",
  "year": 2024,
  "capacityKg": 12000,
  "odometerKm": 15000,
  "status": "AVAILABLE",
  "insuranceExpiry": "2027-04-01",
  "imageUrl": null
}
```

**Validation:** year 1990–next year; capacity 1–50,000 kg; odometer 0–2,000,000 km; unique plate.

**Response `201`** → the created vehicle.

### `GET /api/vehicles/{id}` — Ops

Returns the vehicle with its 10 most recent trips, fuel logs and maintenance records.

### `PATCH /api/vehicles/{id}` — Ops

Any subset of the create fields.

```json
{ "status": "OUT_OF_SERVICE", "odometerKm": 186200 }
```

### `DELETE /api/vehicles/{id}` — Admin

Hard-deletes a vehicle **only if** it has no `SCHEDULED` or `IN_PROGRESS` trips.
Returns `409` when active trips exist and `400` when fuel/maintenance history prevents deletion.

---

## 4. Drivers

A driver is two rows: `User` (account) + `DriverProfile` (licence, phone, duty status).

### `GET /api/drivers` — Ops

| Param | Description |
| --- | --- |
| `search` | Name, email or licence number |
| `status` | `AVAILABLE`, `ON_TRIP`, `ON_LEAVE`, `INACTIVE` |

Returns profiles with the linked user and a trip count.

### `POST /api/drivers` — Ops

Creates the user and profile atomically. `password` is optional and defaults to `Driver@123`.

```json
{
  "name": "Bilal Ahmed",
  "email": "bilal.ahmed@fleetflow.pk",
  "phone": "+92 300 1112233",
  "password": "Driver@123",
  "licenseNumber": "LHR-DL-99881",
  "licenseExpiry": "2028-06-30",
  "address": "Johar Town, Lahore",
  "emergencyContact": "+92 301 4455667",
  "status": "AVAILABLE"
}
```

**Response `201`** → profile with linked user summary.

### `GET /api/drivers/{id}` — Driver-scoped

Returns the profile, account details and the 10 latest trips. A driver requesting another profile receives `403`.

### `PATCH /api/drivers/{id}` — Ops

Partial update of profile fields; `name`, `email` and `phone` also update the `User` row.

```json
{
  "status": "ON_LEAVE",
  "licenseExpiry": "2029-01-15",
  "phone": "+92 300 9998877"
}
```

### `DELETE /api/drivers/{id}` — Admin

Soft-deactivates the account and sets `DriverStatus = INACTIVE`. Rejected with `409` if the driver has scheduled or active trips.

---

## 5. Trips

### `GET /api/trips` — Any

| Param | Description |
| --- | --- |
| `search` | Trip number, city, plate or driver name |
| `status` | `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED` |
| `driverId` | Profile id (ops only) |
| `vehicleId` | Vehicle id |

Drivers are automatically scoped to their own trips. Returns up to 200 trips, newest first, each with vehicle, driver, latest GPS ping and status-history count.

### `POST /api/trips` — Ops

```json
{
  "vehicleId": "clx…",
  "driverId": "clx…",
  "originName": "Lahore",
  "originAddress": "Ravi Road Logistics Hub, Lahore",
  "originLat": 31.5204,
  "originLng": 74.3587,
  "destinationName": "Karachi",
  "destinationAddress": "Port Qasim Industrial Area, Karachi",
  "destinationLat": 24.8607,
  "destinationLng": 67.0011,
  "scheduledStart": "2026-12-10T08:00:00.000Z",
  "distanceKm": 1240,
  "cargoDescription": "Textile bales",
  "cargoWeightKg": 3800,
  "notes": "Call the consignee 30 minutes before arrival."
}
```

**Business rules**

1. Vehicle must exist and not be `MAINTENANCE` / `OUT_OF_SERVICE`.
2. Driver must exist and not be `INACTIVE` / `ON_LEAVE`.
3. A 12-hour window around `scheduledStart` must not already contain a `SCHEDULED` or `IN_PROGRESS` trip for the same vehicle **or** driver.
4. The trip number is generated as `TRP-{year}-{sequence}`.
5. In one transaction: trip row, initial status history and a `TRIP_ASSIGNED` notification for the driver.

**Response `201`** → created trip with vehicle plate and driver name.

**Errors:** `409` for availability or double-booking conflicts.

### `GET /api/trips/{id}` — Driver-scoped

Full detail:

```json
{
  "data": {
    "id": "clx…",
    "tripNumber": "TRP-2026-011",
    "status": "IN_PROGRESS",
    "originName": "Karachi",
    "destinationName": "Islamabad",
    "currentLat": 28.421,
    "currentLng": 69.59,
    "vehicle": { },
    "driver": { "user": { } },
    "createdBy": { "name": "Ayesha Khan" },
    "locations": [ ],
    "deliveryProof": null,
    "statusHistory": [ ],
    "fuelLogs": [ ]
  }
}
```

Drivers may only fetch their own trips; other ids return `403`/`404`.

### `PATCH /api/trips/{id}` — Ops

Allows route, schedule, cargo and notes changes **before** the trip reaches `COMPLETED` or `CANCELLED`.

```json
{ "destinationAddress": "Korangi Creek, Karachi", "notes": "Gate 4 access." }
```

### `POST /api/trips/{id}/status` — Any (driver: own trips)

```json
{
  "status": "COMPLETED",
  "note": "Delivered at 14:20.",
  "recipientName": "Faisal Traders",
  "recipientPhone": "+92 300 5556677",
  "proofNotes": "Shipment received in good condition."
}
```

**Allowed transitions**

| From | To |
| --- | --- |
| `SCHEDULED` | `IN_PROGRESS`, `CANCELLED` |
| `IN_PROGRESS` | `COMPLETED`, `CANCELLED` |
| `COMPLETED` / `CANCELLED` | — (terminal) |

Drivers may only move a trip to `IN_PROGRESS` or `COMPLETED`; cancellation is reserved for ops.

**Side effects (single transaction)**

| Transition | Effects |
| --- | --- |
| Start | Sets `startedAt`, initialises position, vehicle + driver → `ON_TRIP` |
| Complete | Sets `completedAt` and position to destination, releases vehicle + driver → `AVAILABLE`, upserts delivery proof, notifies creator/driver |
| Cancel | Releases vehicle + driver → `AVAILABLE`, writes history, notifies creator/driver |

Every transition appends to `trip_status_history`.

### `POST /api/trips/{id}/location` — Any (driver: own trips)

```json
{ "lat": 28.421, "lng": 69.59, "speedKph": 62 }
```

In one transaction: inserts a `trip_locations` row and updates `trips.currentLat/currentLng`.

**Response `201`** → the recorded ping.

### `GET /api/trips/live` — Any

Returns only `IN_PROGRESS` trips, driver-scoped for drivers:

```json
{
  "data": {
    "items": [
      {
        "id": "clx…",
        "tripNumber": "TRP-2026-011",
        "status": "IN_PROGRESS",
        "vehicle": { "plateNumber": "KHI-4821", "make": "Hino", "model": "500 Series" },
        "driverName": "Muhammad Bilal",
        "origin": { "name": "Karachi", "lat": 24.8607, "lng": 67.0011 },
        "destination": { "name": "Islamabad", "lat": 33.6844, "lng": 73.0479 },
        "current": { "lat": 28.421, "lng": 69.59 },
        "speedKph": 62,
        "lastPingAt": "2026-12-04T09:15:00.000Z",
        "distanceKm": 1200,
        "cargo": "Pharmaceutical supplies"
      }
    ]
  }
}
```

---

## 6. Fuel logs

### `GET /api/fuel` — Any

| Param | Description |
| --- | --- |
| `vehicleId` | Filter by vehicle |
| `tripId` | Filter by trip |
| `from`, `to` | ISO date range on `logDate` |

Drivers see only logs they created. The response also contains totals:

```json
{
  "data": {
    "items": [ ],
    "totals": { "liters": 18450.5, "cost": 5290130 }
  }
}
```

### `POST /api/fuel` — Any

```json
{
  "vehicleId": "clx…",
  "tripId": "clx…",
  "logDate": "2026-12-04",
  "liters": 45.5,
  "pricePerLiter": 285,
  "odometerKm": 184620,
  "stationName": "PSO Sukkur Bypass",
  "notes": "Receipt #88214"
}
```

**Business rules**

1. `totalCost` is calculated server-side: `round(liters × pricePerLiter, 2)`.
2. If `tripId` is supplied, it must belong to the same vehicle.
3. A driver may only attach fuel to their own trip.
4. The vehicle odometer is raised when the submitted reading is higher.

**Response `201`** → created log with vehicle plate.

### `DELETE /api/fuel/{id}` — Owner or Ops

Drivers can delete only their own logs. Returns `{ "data": { "success": true } }`.

---

## 7. Maintenance

### `GET /api/maintenance` — Ops

| Param | Description |
| --- | --- |
| `status` | `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `OVERDUE`, `CANCELLED` |
| `vehicleId` | Filter by vehicle |

Returns up to 200 records, newest scheduled date first.

### `POST /api/maintenance` — Ops

```json
{
  "vehicleId": "clx…",
  "type": "PREVENTIVE",
  "description": "Engine oil, oil filter and air filter replacement",
  "scheduledDate": "2026-12-12",
  "cost": 42000,
  "vendor": "Hino Care Lahore",
  "odometerKm": 225000,
  "status": "SCHEDULED",
  "notes": "Approved by operations."
}
```

If created directly with `status: "IN_PROGRESS"` the vehicle is set to `MAINTENANCE`.

**Response `201`** → created record with vehicle plate.

### `PATCH /api/maintenance/{id}` — Ops

Partial update. Status changes drive vehicle availability:

| New status | Vehicle effect |
| --- | --- |
| `IN_PROGRESS` | `MAINTENANCE` (unless the vehicle is `OUT_OF_SERVICE`) |
| `COMPLETED` | `AVAILABLE` (or stays `OUT_OF_SERVICE`), sets `lastServiceAt`, `completedDate`, notifies ops if the vehicle was in maintenance |
| `CANCELLED` | `AVAILABLE` when the vehicle was in `MAINTENANCE` |

```json
{ "status": "COMPLETED", "cost": 46500, "vendor": "Hino Care Lahore" }
```

### `DELETE /api/maintenance/{id}` — Admin

Hard-deletes a maintenance record and returns `{ "data": { "success": true } }`.

---

## 8. Notifications

### `GET /api/notifications` — Any

Returns the latest 50 notifications for the current user plus `unreadCount`.

```json
{
  "data": {
    "items": [
      {
        "id": "clx…",
        "type": "TRIP_ASSIGNED",
        "title": "New trip assigned",
        "message": "You are assigned to TRP-2026-019 (Lahore to Karachi).",
        "link": "/trips/clx…",
        "isRead": false,
        "createdAt": "2026-12-04T08:00:00.000Z"
      }
    ],
    "unreadCount": 1
  }
}
```

### `PATCH /api/notifications` — Any

Marks **all** notifications for the current user as read.

### `DELETE /api/notifications` — Any

Deletes all **read** notifications for the current user.

### `PATCH /api/notifications/{id}` — Owner

Marks one notification read. `403` for another user's notification.

### `DELETE /api/notifications/{id}` — Owner

Deletes one notification.

---

## 9. Users & roles

### `GET /api/users` — Admin

Optional `search` on name/email. Returns users with role, active flag and driver profile summary.

### `POST /api/users` — Admin

Creates an **admin or dispatcher** account.

```json
{
  "name": "Sara Malik",
  "email": "sara.malik@fleetflow.pk",
  "phone": "+92 300 2223344",
  "role": "DISPATCHER",
  "password": "StrongPass123"
}
```

Drivers cannot be created here because they need a licence profile; use `POST /api/drivers`.

**Response `201`** → `{ id, name, email, role, isActive }`.

### `PATCH /api/users/{id}` — Admin

```json
{ "role": "ADMIN", "isActive": true, "phone": "+92 300 7778899" }
```

**Guards**

- Admins cannot change their own role or deactivate themselves.
- Promoting a user to `DRIVER` is rejected; use the Drivers module.
- Setting `isActive: false` also marks any driver profile `INACTIVE`.

### `DELETE /api/users/{id}` — Admin

Deactivates (does not hard-delete) the account and driver profile. Own-account deactivation returns `409`.

---

## 10. Reports

### `GET /api/reports/export` — Ops

| Param | Values | Description |
| --- | --- | --- |
| `type` | `trips` (default), `fuel`, `maintenance` | Workbook to generate |
| `from` | ISO date | Optional start of range |
| `to` | ISO date | Optional end of range |

**Response** — binary XLSX.

```
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="fleetflow-trips-2026-12-04.xlsx"
Cache-Control: no-store
```

Workbook styling: dark header row with amber text, frozen header, auto-filter, number formats.
The fuel workbook includes a bold `TOTAL` row. Unknown `type` returns `400`.

---

## 11. Error examples

### Validation error (`422`)

```json
{
  "error": "Validation failed. Please check the highlighted fields.",
  "details": [
    {
      "origin": "number",
      "code": "too_small",
      "minimum": 0,
      "path": ["liters"],
      "message": "Too small: expected number to be >0"
    }
  ]
}
```

### Conflict (`409`)

```json
{
  "error": "A dispatch window conflict exists with TRP-2026-011. Choose another vehicle, driver or time."
}
```

### Unauthorized (`401`)

```json
{ "error": "Unauthorized" }
```

### Forbidden (`403`)

```json
{ "error": "Forbidden" }
```

---

## 12. Security notes

- Passwords are hashed with bcrypt (cost factor 12) and never returned by any endpoint.
- Sessions are signed with `JWT_SECRET` (HS256); changing the secret invalidates all sessions.
- Role checks happen in the route handler, not only in the UI or proxy.
- Driver ownership is re-checked per record (`findTripForUser`, fuel-log ownership, notification ownership).
- Zod strips unknown fields and coerces form values before they reach Prisma.
- Prisma parameterises all queries; no raw SQL is used.
- Excel export is generated server-side and never exposes filesystem paths.
