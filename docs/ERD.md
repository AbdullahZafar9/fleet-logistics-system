# FleetFlow — Entity Relationship Diagram (3NF)

> Project 6 · Fleet & Logistics Management System
> Database: PostgreSQL (Supabase) · ORM: Prisma 6

---

## 1. Entity relationship diagram

```mermaid
erDiagram
    users {
        string id PK
        string name
        string email UK
        string passwordHash
        Role role
        string phone
        boolean isActive
        datetime lastLoginAt
        datetime createdAt
        datetime updatedAt
    }

    driver_profiles {
        string id PK
        string userId FK,UK
        string licenseNumber UK
        datetime licenseExpiry
        string phone
        string address
        string emergencyContact
        DriverStatus status
        datetime createdAt
        datetime updatedAt
    }

    vehicles {
        string id PK
        string plateNumber UK
        VehicleType type
        string make
        string model
        int year
        int capacityKg
        int odometerKm
        VehicleStatus status
        string imageUrl
        datetime insuranceExpiry
        datetime lastServiceAt
        datetime createdAt
        datetime updatedAt
    }

    trips {
        string id PK
        string tripNumber UK
        string vehicleId FK
        string driverId FK
        string createdById FK
        string originName
        string originAddress
        float originLat
        float originLng
        string destinationName
        string destinationAddress
        float destinationLat
        float destinationLng
        float currentLat
        float currentLng
        TripStatus status
        datetime scheduledStart
        datetime startedAt
        datetime completedAt
        float distanceKm
        string cargoDescription
        float cargoWeightKg
        string notes
        datetime createdAt
        datetime updatedAt
    }

    trip_locations {
        string id PK
        string tripId FK
        float lat
        float lng
        float speedKph
        datetime recordedAt
    }

    fuel_logs {
        string id PK
        string vehicleId FK
        string tripId FK
        string createdById FK
        datetime logDate
        float liters
        float pricePerLiter
        float totalCost
        int odometerKm
        string stationName
        string receiptUrl
        string notes
        datetime createdAt
    }

    maintenance {
        string id PK
        string vehicleId FK
        string createdById FK
        MaintenanceType type
        string description
        datetime scheduledDate
        datetime completedDate
        float cost
        string vendor
        int odometerKm
        MaintenanceStatus status
        string notes
        datetime createdAt
        datetime updatedAt
    }

    delivery_proofs {
        string id PK
        string tripId FK,UK
        string recipientName
        string recipientPhone
        string signatureUrl
        string photoUrl
        datetime deliveredAt
        string notes
        datetime createdAt
    }

    notifications {
        string id PK
        string userId FK
        NotificationType type
        string title
        string message
        string link
        boolean isRead
        datetime createdAt
    }

    trip_status_history {
        string id PK
        string tripId FK
        string status
        string changedById FK
        string note
        datetime createdAt
    }

    users ||--o| driver_profiles : "has profile"
    users ||--o{ trips : "creates"
    users ||--o{ fuel_logs : "logs"
    users ||--o{ maintenance : "creates"
    users ||--o{ notifications : "receives"
    users ||--o{ trip_status_history : "changes"

    driver_profiles ||--o{ trips : "drives"

    vehicles ||--o{ trips : "is assigned"
    vehicles ||--o{ fuel_logs : "consumes"
    vehicles ||--o{ maintenance : "undergoes"

    trips ||--o{ trip_locations : "tracks"
    trips ||--o{ fuel_logs : "incurs"
    trips ||--o{ trip_status_history : "records"
    trips ||--o| delivery_proofs : "proves"
```

---

## 2. Relationship summary

| Relationship | Cardinality | Rule |
| --- | --- | --- |
| `users` → `driver_profiles` | 1 : 0..1 | Only users with role `DRIVER` receive a profile. Unique `userId` enforces one profile per user. |
| `users` → `trips` (`createdById`) | 1 : N | A dispatcher/admin creates many trips; every trip keeps its creator for audit. |
| `driver_profiles` → `trips` | 1 : N | A driver can be assigned many trips over time (but only one overlapping window). |
| `vehicles` → `trips` | 1 : N | A vehicle serves many trips over its lifetime. |
| `trips` → `trip_locations` | 1 : N | GPS pings belong to one trip and cascade-delete with it. |
| `trips` → `fuel_logs` | 1 : 0..N | Fuel can optionally be tied to a trip for cost attribution. |
| `vehicles` → `fuel_logs` | 1 : N | Every fill-up belongs to a vehicle. |
| `vehicles` → `maintenance` | 1 : N | A vehicle has a service history. |
| `trips` → `delivery_proofs` | 1 : 0..1 | Proof is captured once, on delivery completion (unique `tripId`). |
| `users` → `notifications` | 1 : N | Alerts are user-specific and cascade-delete with the account. |
| `trips` → `trip_status_history` | 1 : N | Immutable audit trail of every status transition. |

---

## 3. Normalisation rationale (3NF)

### First normal form (1NF)

- Every column holds a **single atomic value** — no comma-separated lists, no repeating groups.
- Each table has a primary key (`id`, CUID).
- Multi-valued concepts are modelled as child tables:
  - GPS history → `trip_locations`
  - status changes → `trip_status_history`
  - service history → `maintenance`
  - fuel receipts → `fuel_logs`
  - alerts → `notifications`

### Second normal form (2NF)

- All tables use a **single-column surrogate primary key**, so there are no composite keys and therefore no partial dependencies.
- Every non-key attribute depends on the whole primary key.
- Unique business keys are enforced separately: `users.email`, `vehicles.plateNumber`, `driver_profiles.licenseNumber`, `trips.tripNumber`, `delivery_proofs.tripId`.

### Third normal form (3NF)

- **No transitive dependencies.** Attributes describe the key, the whole key and nothing but the key:
  - Vehicle attributes (`make`, `model`, `capacity`, `odometer`, `status`) live only in `vehicles`.
  - Driver licence and duty status live only in `driver_profiles`.
  - Trip route, cargo, timestamps and status live only in `trips`.
  - Fuel quantity/price belong to the fill-up row in `fuel_logs`.
- Lookup-like values are stored as PostgreSQL enums (`Role`, `TripStatus`, `VehicleType`…), eliminating free-text duplication and invalid states.
- Notification messages reference users by `userId`; they do not duplicate user profile fields.
- Trip status changes are append-only in `trip_status_history`; the current status on `trips` is a deliberate, transactionally-maintained cache of the latest event.

### Documented, intentional denormalisations

| Field | Why it is stored | Consistency control |
| --- | --- | --- |
| `trips.originName/Address/Lat/Lng` and destination equivalents | A trip must preserve the route **as dispatched**, even if a city record changes later. These are historical event attributes, not a reusable city entity. | Written once at dispatch; edits only before the trip starts. |
| `fuel_logs.totalCost` | Immutable financial snapshot of `liters × pricePerLiter` at the time of purchase; fuel prices change. | Calculated server-side in a transaction; never accepted from the client. |
| `vehicles.lastServiceAt` | Fast availability/compliance lookup without aggregating maintenance history on every dispatch. | Updated transactionally when maintenance is completed. |
| `driver_profiles.phone` | Operational dispatch contact, which may differ from the user's account phone. | Editable by admin/dispatcher in the Drivers module. |
| `trips.currentLat/currentLng` | Latest known position for fast map/list rendering without scanning GPS history. | Updated with every `trip_locations` insert in the same transaction. |

These are **controlled redundancies** with a single writer path, not unmanaged duplication. All transactional writes that touch more than one table run inside `prisma.$transaction`.

---

## 4. Indexing strategy

| Index | Purpose |
| --- | --- |
| `users.role` | Filter admin/dispatcher lists and notification fan-out. |
| `driver_profiles.status` | "Available drivers" lookup during dispatch. |
| `vehicles.status` | "Available vehicles" lookup and fleet KPI counts. |
| `trips.status`, `trips.driverId`, `trips.vehicleId`, `trips.scheduledStart` | Dispatch board filters, driver scoping, conflict detection and month charts. |
| `trip_locations(tripId, recordedAt)` | Latest GPS ping and trip replay. |
| `fuel_logs(vehicleId, logDate)` | Vehicle fuel history and monthly spend. |
| `fuel_logs.tripId` | Trip cost attribution. |
| `maintenance(vehicleId, status)`, `maintenance.scheduledDate` | Maintenance radar and overdue queries. |
| `notifications(userId, isRead)` | Unread badge and notification centre. |
| `trip_status_history(tripId, createdAt)` | Timeline rendering. |

---

## 5. Referential actions

| Relation | On delete | Reason |
| --- | --- | --- |
| `driver_profiles → users` | `CASCADE` | A profile cannot exist without its account. |
| `trip_locations → trips` | `CASCADE` | GPS pings are meaningless without the trip. |
| `delivery_proofs → trips` | `CASCADE` | Proof belongs to one trip. |
| `notifications → users` | `CASCADE` | User-specific alerts. |
| `trip_status_history → trips` | `CASCADE` | Audit trail belongs to the trip. |
| `trips → vehicles` / `driver_profiles` | `RESTRICT` (default) | Vehicles/drivers with history cannot be hard-deleted; the API deactivates drivers and blocks vehicle deletion while trips are active. |
| `fuel_logs → vehicles` | `RESTRICT` | Preserve financial history. |
| `maintenance → vehicles` | `RESTRICT` | Preserve service history. |

---

## 6. Enum catalogue

| Enum | Values |
| --- | --- |
| `Role` | `ADMIN`, `DISPATCHER`, `DRIVER` |
| `DriverStatus` | `AVAILABLE`, `ON_TRIP`, `ON_LEAVE`, `INACTIVE` |
| `VehicleType` | `TRUCK`, `VAN`, `PICKUP`, `TRAILER`, `BUS`, `MINI_TRUCK` |
| `VehicleStatus` | `AVAILABLE`, `ON_TRIP`, `MAINTENANCE`, `OUT_OF_SERVICE` |
| `TripStatus` | `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED` |
| `MaintenanceType` | `PREVENTIVE`, `REPAIR`, `INSPECTION`, `OIL_CHANGE`, `TYRES`, `OTHER` |
| `MaintenanceStatus` | `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `OVERDUE`, `CANCELLED` |
| `NotificationType` | `MAINTENANCE_DUE`, `MAINTENANCE_OVERDUE`, `TRIP_ASSIGNED`, `TRIP_STATUS`, `GENERAL` |

---

## 7. Trip state machine

```
                 ┌──────────────┐
   dispatch ───► │  SCHEDULED   │
                 └──────┬───────┘
             start │    │ cancel
                   ▼    ▼
        ┌──────────────┐   ┌────────────┐
        │ IN_PROGRESS  │──►│ CANCELLED  │
        └──────┬───────┘   └────────────┘
      complete │
               ▼
        ┌──────────────┐
        │  COMPLETED   │
        └──────────────┘
```

**Rules enforced by `POST /api/trips/[id]/status`:**

1. Only `SCHEDULED → IN_PROGRESS`, `SCHEDULED → CANCELLED` and `IN_PROGRESS → COMPLETED | CANCELLED` are allowed.
2. Drivers may only start/complete **their own** trips; dispatchers/admins may cancel.
3. Starting sets vehicle + driver to `ON_TRIP`.
4. Completing/cancelling releases both to `AVAILABLE` and writes proof/history + notifications in the same transaction.
5. Terminal states (`COMPLETED`, `CANCELLED`) cannot transition again.
