# FleetFlow — Screenshot Checklist

> Project 6 · Fleet & Logistics Management System
> Target: **8 polished screenshots** that cover every major module and the three roles.

---

## 1. Capture setup

| Setting | Value |
| --- | --- |
| Browser | Chrome or Edge, fresh profile, 100% zoom |
| Viewport | **1440 × 900** for desktop shots (device toolbar off) |
| Mobile shot (optional) | iPhone 14 Pro, 390 × 844 |
| Theme | Light mode, OS scaling 100% |
| Data | Fresh seed (`npm run db:seed`) |
| Notifications | Dismiss any browser extension overlays; hide bookmarks bar |
| Cursor | Move away from the frame (or hide with a screenshot tool) |
| Format | PNG, full colour, ≤ 500 KB each |
| Folder | `docs/screenshots/` |

Recommended filenames and the exact state to capture:

1. `01-login.png`
2. `02-dashboard-admin.png`
3. `03-vehicles.png`
4. `04-trip-detail.png`
5. `05-live-map.png`
6. `06-maintenance.png`
7. `07-reports.png`
8. `08-users-roles.png`

Optional extras: `09-driver-dashboard.png`, `10-mobile-dashboard.png`, `11-excel-export.png`.

**Captured set (5 December 2026):** all eight primary shots plus `03b-add-vehicle-dialog.png`, `08b-role-permissions.png` and `09-driver-dashboard.png` are stored in `docs/screenshots/`. They were captured with headless Chrome at 1440×900 against the seeded database. The admin dashboard, vehicle table and users table use a CSS zoom (0.70–0.82) so all rows and charts fit the 1440×900 frame; the images themselves remain 1440×900.

Before every session:

```bash
npm run db:seed
npm run dev
```

Sign in at `http://localhost:3000/login`.

---

## 2. Shot-by-shot guide

### 01 — Login

- Route: `/login` (signed out).
- State: empty form, role autofill buttons visible on the right panel.
- Composition: show the FleetFlow branding, the form, and the three demo-role chips. Focus the email input so the amber focus ring is visible.
- Do **not** show a browser password manager popup.

### 02 — Admin dashboard

- Sign in: `admin@fleetflow.pk / Admin@123`.
- Route: `/dashboard`.
- Scroll: top of page; keep KPI cards and at least three charts in frame.
- State: notifications badge visible (seed includes unread alerts).
- Composition: sidebar + topbar included. This is the hero shot.
- Optional: capture a second frame scrolled to the maintenance radar and activity timeline.

### 03 — Vehicles registry

- Route: `/vehicles`.
- State: **All vehicles** filter, search empty.
- Click **Add vehicle** and capture the dialog *with* the table behind it — proves the CRUD flow in one image.
- Make sure `KHI-4821` (on trip), `KHI-9012` (maintenance) and `PEW-8843` (out of service) are visible, ideally with insurance warnings.
- If the dialog hides too much, take two images: table and dialog.

### 04 — Trip detail

- Route: `/trips` → open `TRP-2026-011` (Karachi → Islamabad, in progress).
- State: **IN_PROGRESS** badge, Live chip, route map with truck marker, trip progress timeline, vehicle/driver cards.
- Scroll to show the map + timeline + status actions together.
- Hover nothing; ensure the **Complete delivery** and **Send location ping** buttons are visible.

### 05 — Live map

- Route: `/map`.
- State: select `TRP-2026-011` in the sidebar so the map fits the Karachi → Islamabad route.
- Two active trips should appear in the list (KHI-4821 and LHR-7734).
- Wait for OSM tiles to finish loading (no grey tiles).
- Capture the KPI strip, sidebar and map legend. Keep the **Open trip** button visible.
- If tiles are slow, wait 10 seconds and refresh once.

### 06 — Maintenance

- Route: `/maintenance`.
- State: all statuses, overdue banner visible.
- Show the red overdue banner, KPI cards, and rows for `KHI-9012` (in progress) plus an overdue/scheduled job.
- Open the row action menu on one record to demonstrate the workflow actions (Edit, Start job, Complete, Cancel, Delete).
- Capture with the menu open but not covering the overdue banner.

### 07 — Reports

- Route: `/reports`.
- State: top KPIs + at least two charts + the download cards.
- If space allows, show the driver-performance table by scrolling slightly.
- Capture the **Export trips (.xlsx)** button.
- Optional second shot: open the downloaded workbook in Excel and capture the styled header + rows.

### 08 — Users & roles

- Sign in as admin.
- Route: `/users`.
- State: all 8 accounts, role chips and the role-permission cards at the bottom.
- Open the **Add user** dialog for one shot to show account creation; keep the role cards visible if possible.
- Alternatively capture the permission cards as the main subject — they explain RBAC clearly.

### Optional — Driver dashboard

- Sign in as `driver1@fleetflow.pk / Driver@123`.
- Route: `/dashboard`.
- Shows driver-scoped trips, distance/fuel charts, no company-wide financials.
- Useful evidence for the RBAC requirement.

---

## 3. Composition rules

- **Context first:** every screenshot should include the sidebar and page title so the module is obvious.
- **One story per image:** avoid overlapping toasts/dialogs unless the dialog is the subject.
- **Consistent data:** use the seed state; don't mix records created in different sessions unless intentional.
- **No personal data:** the seed data is fictional; do not capture real emails or browser profiles.
- **Retina:** if using a 2× display, capture at 1440×900 CSS pixels and downscale to 1440×900 PNG.
- **Redact:** none required with seed data, but hide the browser's URL query strings if you add filters.

---

## 4. Where the screenshots are used

| Deliverable | Usage |
| --- | --- |
| `docs/PROJECT_DOCUMENTATION.pdf` | 8 full-width figures with captions |
| `README.md` | Optional 2×4 gallery near the top |
| GitHub repo | `docs/screenshots/` folder |
| Internship submission | Attach the PNGs alongside the PDF |
| Demo video | Use the same flows so screenshots and video stay consistent |

---

## 5. Optional automation

If Playwright is available, screenshots can be scripted with the seeded accounts:

```ts
// pseudo-flow
await page.goto("/login");
await page.fill('input[type="email"]', "admin@fleetflow.pk");
await page.fill('input[type="password"]', "Admin@123");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard");
await page.screenshot({ path: "docs/screenshots/02-dashboard-admin.png", fullPage: false });
```

Manual capture is preferred for the demo because dialogs, hover states and map tiles need visual checks.
