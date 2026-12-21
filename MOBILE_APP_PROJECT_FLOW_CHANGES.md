# GharMB Mobile App (Flutter) — Developer Project Flow Sync Guide

This document summarizes the **Backend & Admin Panel updates** completed for Developer Projects and lists the exact **changes required in the Flutter Mobile App** so that projects added from **Admin Panel** and **Mobile App** stay 100% consistent with zero conflicts.

---

## 1. What Changed on Backend & Admin Panel

1. **Unified `Property` Flow for New Developer Projects:**
   - Admin Panel now creates new Developer Projects in the same `Property` collection (`/api/admin/properties`) with `listingAs: "Developer / Builder"` and `brokerageFee: 0` — matching the Mobile App (`POST /api/properties`).
   - Added `totalUnits` (Number), `projectStatus` (String), and `reraRegistered` (Boolean) to the `Property` model (`server/src/models/property.model.js`).
2. **Legacy `Project` Records (`PRJ-...`) Compatibility:**
   - Existing `Project` records remain intact and are normalized via `formatProjectForApp` (`server/src/utils/projectApp.helper.js`) across:
     - `GET /api/properties/new-projects`
     - `GET /api/projects`
     - `GET /api/projects/:id`
   - Normalized fields now include `title`, `images`, `photos`, `videos`, `totalFloors`, `floors`, `totalUnits`, `bhkSummary`, `hasMultipleBhk`, `ocReceived`, `ccReceived`, `loanApproved`, and per-BHK `bhk`, `bhkType`, `price`, `minPrice`, `maxPrice`, `carpetArea`, `planImage`.

---

## 2. Changes Required in the Mobile App (Flutter)

### A. Add Project / Developer Listing Payload (`POST /api/properties`)
Update `OwnerPropertListingPayload` to also include:

| Field | Type | Values / Example | Purpose |
|---|---|---|---|
| `totalUnits` | `int?` | e.g. `240` | Displays Total Units in Project Detail Key Metrics |
| `projectStatus` | `String?` | `"Under Construction"`, `"Ready to Move"`, `"New Launch"` | Powers status badge & filters on New Projects screen |
| `reraRegistered` | `bool` | `true` if `reraNumbers.isNotEmpty` | RERA badge indicator |

#### `bhkConfigurations[]` Payload Check
Ensure every BHK item sends **full INR price** (e.g., `7700000`, not `77` or `1.59`) and includes:
```json
{
  "bhk": "2 BHK",
  "bhkType": "2 BHK",
  "carpetArea": 689,
  "price": 7700000,
  "minPrice": 7700000,
  "maxPrice": 7700000,
  "planImage": "https://..."
}
```

---

### B. UI & Rendering Fixes Needed in App

#### 1. Fix Same Price Shown Across All BHK Rows (`Price & Unit Details`)
- **Current Issue:** In `ProjectDetailPage`, all BHK rows (`1 BHK`, `2 BHK`, `3 BHK`) display the same price (the first BHK / starting price).
- **Fix:** Bind each row to **that specific item's** price:
  ```dart
  final rowPrice = item.price ?? item.minPrice ?? 0;
  ```
  Format `rowPrice` in INR (`₹77 Lac`, `₹1.59 Cr`, etc.) per row instead of reusing `bhkConfigurations[0]`.

#### 2. Fix `"Multi Floors"` Fallback on Cards
- **Current Issue:** Cards show `"Multi Floors"` when `totalFloors` is missing or empty.
- **Fix:** Read both `totalFloors` and `floors` before falling back:
  ```dart
  final floorsText = (project.totalFloors?.trim().isNotEmpty == true)
      ? project.totalFloors!.trim()
      : (project.floors?.trim().isNotEmpty == true)
          ? project.floors!.trim()
          : 'Multi Floors';
  ```

#### 3. Read `totalUnits` in Key Metrics
- Ensure the Key Metrics row reads `totalUnits` from both `Property`-based developer projects and legacy `Project` responses.

#### 4. Detail Endpoint Routing from `GET /api/properties/new-projects`
Because `GET /api/properties/new-projects` returns both:
- `Property`-backed developer projects (`isProject` is `false` / absent), and
- Legacy `Project`-backed items (`isProject == true` or `itemType == 'project'`),

route detail fetches cleanly:
- If `item.isProject == true || item.itemType == 'project'` -> fetch `GET /api/projects/:id`
- Otherwise -> fetch `GET /api/properties/:id`

#### 5. Statutory Badges (`OC Received` / `CC Received`)
- Read boolean `ocReceived == true` and `ccReceived == true` directly from the JSON response (now consistently returned as booleans for both `Property` and `Project` items).

---

## 3. Quick Verification Checklist for Mobile QA
- [ ] Add a project from Mobile App with `totalUnits`, `projectStatus`, `totalFloors`, and 2+ BHKs with different prices -> verify all fields appear on New Projects card & Detail page.
- [ ] Open a project added from Admin Panel in Mobile App -> verify `Total Units`, `Total Floors` (not `"Multi Floors"`), separate per-BHK prices, BHK floor plans, and `OC Received` / `CC Received` badges display correctly.
- [ ] Open a legacy `PRJ-...` project in Mobile App -> verify details, BHK prices, and floor plans load without errors.
