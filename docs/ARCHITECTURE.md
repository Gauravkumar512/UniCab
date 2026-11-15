# UniCab — Architecture & Design Decisions

UniCab is a privacy-first discovery and matching platform for college students traveling to the same destinations around the same time, enabling them to find peers from their campus and split a cab fare. The platform introduces compatible students to each other—it never books, dispatches, or processes payments for rides.

---

## 1. Product Scope

- **Multi-college with automatic campus isolation:** Students register with a verified institutional email (`.edu`, `.ac.in`, `.edu.in`, or domains configured in `COLLEGE_EMAIL_DOMAIN`). Both trip search and connection requests automatically scope matches to peers sharing the same college email domain (e.g., `@collegeA.ac.in` only sees and connects with `@collegeA.ac.in`).
- **Flexible map-pinned & autocomplete locations:** Students can search any place (via OpenStreetMap Nominatim/Photon autocomplete) or drop a pin on an interactive Leaflet map (`fromLocation`, `toLocation` plus optional `fromLat`, `fromLng`, `toLat`, `toLng`).
- **Matching window & radius:** `±3 hours` around a posted travel time, plus Haversine coordinate matching within a configurable radius (`radiusKm`, default `5 km`, selectable `2 km` / `5 km` / `10 km`) for both pickup and drop-off (with case-insensitive location name fallback when coordinates are omitted).
- **Non-exclusive discovery posts:** A trip is a discovery listing, not a seat reservation. Multiple students can discover and request to connect to the same trip.
- **Manual trip completion:** Trip owners mark their own trip `done` whenever they have found enough ride partners.
- **Mutual-consent contact reveal:** Phone numbers never appear in search results. A connecting student sends an interest request; only after the trip owner explicitly accepts does either party see the other's phone number.
- **Pull-based discovery:** Students search the platform when planning a commute. Transactional emails are reserved strictly for account verification and password-reset OTPs.
- **Rolling 7-day travel window:** Trips can be posted up to **7 days** in advance, keeping the active dataset bounded and relevant.

---

## 2. Tech Stack & Layering

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Backend API** | Node.js + Express 5 + TypeScript | Strict-typed HTTP layer with layered separation of concerns |
| **Primary Database** | PostgreSQL 16 + Prisma ORM | ACID transactions, row-level atomic updates, cascade integrity, composite B-tree indexing |
| **Cache, Sessions & Locks** | Redis 7 (`ioredis`) | Opaque refresh token store, atomic Lua sliding-window rate limiters, OTP state |
| **Background Queue** | BullMQ (Redis-backed) | Decouples SMTP email delivery from HTTP requests; runs repeatable nightly maintenance jobs |
| **Email Delivery** | Resend (primary) → Brevo (fallback) | Automatic provider failover on quota or service errors |
| **Authentication** | OTP email verification + password login + rotating cookie tokens | Access token: stateless JWT (`15m` TTL). Refresh token: Redis-backed opaque token (`2d` TTL, rotated via `GETDEL`). Both stored in `httpOnly` cookies |
| **Frontend** | React 19 + Vite 8 + Tailwind CSS 4 + shadcn/ui + Leaflet | Route-level code splitting, interactive OpenStreetMap pin picker, Axios auto-refresh interceptor |

### Backend Layered Architecture
```text
routes/ → controllers/ → services/ | jobs/ → lib/
```
- **`routes/`** — Thin HTTP route wiring and middleware attachment.
- **`controllers/`** — Request validation (Zod), authorization checks, and response shaping.
- **`services/`** — Reusable domain logic (OTP Lua scripts, token signing/rotation, bcrypt hashing, sliding-window rate limiting).
- **`jobs/`** — BullMQ queue producers and worker task processors (OTP email, trip expiry, unverified user cleanup).
- **`lib/`** — Infrastructure singletons (Prisma client, Redis client, error helpers).

---

## 3. Why PostgreSQL (Without PostGIS)

1. **Atomic conditional updates for concurrency control:** State transitions (marking a trip `done` while a connection request is mid-flight, or accepting a pending request) rely on single-statement `UPDATE ... WHERE status = 'active'` atomicity.
2. **Relational integrity:** `users → trips → connections` forms a strict foreign-key graph with `ON DELETE CASCADE` across all relations.
3. **Fast time-window + Haversine filtering without spatial extensions:** Because active trips are bounded to a rolling 7-day window and filtered by `status = 'active'`, `travel_at` (`±3h`), and the user's `college_email` domain via composite B-tree indexes, computing exact Haversine distance in application memory takes `<1ms` and avoids external database extension dependencies.

---

## 4. Data Model

```text
users
  id              UUID PRIMARY KEY
  college_email   TEXT UNIQUE NOT NULL
  password_hash   TEXT NOT NULL
  phone           TEXT NOT NULL
  first_name      TEXT NOT NULL
  verified        BOOLEAN DEFAULT false
  created_at      TIMESTAMP DEFAULT now()
  updated_at      TIMESTAMP

trips
  id              UUID PRIMARY KEY
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE
  from_location   TEXT NOT NULL
  to_location     TEXT NOT NULL
  from_lat        DOUBLE PRECISION NULL
  from_lng        DOUBLE PRECISION NULL
  to_lat          DOUBLE PRECISION NULL
  to_lng          DOUBLE PRECISION NULL
  travel_at       TIMESTAMP NOT NULL
  status          ENUM ('active', 'done', 'expired') DEFAULT 'active'
  created_at      TIMESTAMP DEFAULT now()

  UNIQUE (user_id, from_location, to_location, travel_at)
  INDEX  (status, travel_at)
  INDEX  (status, from_location, to_location, travel_at)

connections
  id                  UUID PRIMARY KEY
  trip_id             UUID REFERENCES trips(id) ON DELETE CASCADE
  requesting_user_id  UUID REFERENCES users(id) ON DELETE CASCADE
  status              ENUM ('pending', 'accepted', 'declined') DEFAULT 'pending'
  created_at          TIMESTAMP DEFAULT now()

  UNIQUE (trip_id, requesting_user_id)
```

- **UUID Primary Keys:** Prevents sequential ID enumeration (IDOR) across trips and connection endpoints.
- **Application-Layer Location Validation:** Enforced via Zod (`2–200` characters, distinct pickup and drop-off names, valid latitude/longitude bounds, and `>= 100m` separation when coordinates are provided).

---

## 5. Concurrency & Race-Condition Protections

| Scenario | Root Cause | Mitigation |
| :--- | :--- | :--- |
| **Trip marked `done` while a connection action is in flight** | Check (`SELECT`) and write (`UPDATE`) separated across an `await` boundary | Push state precondition into the `WHERE` clause: `UPDATE trips SET status = 'done' WHERE id = $1 AND status = 'active'`. If `count === 0`, return `409 Conflict`. Same pattern for `connections` (`WHERE id = $1 AND status = 'pending'`). |
| **Duplicate trip submission (double-click)** | Concurrent identical `POST /trips` requests | Composite unique constraint `(user_id, from_location, to_location, travel_at)` caught via Prisma `P2002` error helper, returning `409 Conflict`. |
| **Duplicate connection requests** | Concurrent `POST /connections` requests | Composite unique constraint `(trip_id, requesting_user_id)` returning `409 Conflict`. |
| **Concurrent registration for the same email** | `findUnique`-then-`create` TOCTOU window | Optimistic `prisma.user.create()` catching `P2002`. Existing unverified accounts are never overwritten (preventing pre-verification account takeover) and instead trigger a rate-limited OTP resend if outside cooldown. |
| **Concurrent OTP issue or verify requests** | Multi-step Redis read-check-write race | Collapsed into **atomic Redis Lua scripts** (`issueOtp` checks rate limit + cooldown + `SET` in one script; `verifyOtp` fetches + compares + increments attempts or `DEL`s key atomically). |
| **Refresh token replay after rotation** | Concurrent or replayed `/auth/refresh` calls | Uses Redis native **`GETDEL`** (atomic get-and-delete) so a refresh token can only ever be consumed once. |

---

## 6. Security Architecture

- **Strict BOLA / IDOR Prevention:**
  - `GET /trips/search` never selects phone numbers or email addresses from Postgres.
  - `GET /connections/:id/contact` verifies on every call that the connection is `accepted` and the caller is either `trip.userId` or `connection.requestingUserId`.
  - Cross-college isolation is enforced in both `GET /trips/search` and `POST /connections`.
- **Granular Redis Rate Limiting (Atomic Sliding Window):**
  - Registration: `10 / hour / IP`
  - OTP Issuance (register + resend + forgot-password): `5 / hour / email` + `60s` cooldown
  - OTP Verification: locks out after `5` failed attempts per OTP
  - Login Failures: `5 / 15 min / IP+email` (scoped to IP + email so a third party cannot lock out a victim's account) and `20 / hour / IP`
  - Password Change: `10 / hour / user`
  - Connection Requests: `20 / hour / user`
- **Cryptographic OTP Isolation:** OTPs are hashed with `HMAC-SHA256` using a dedicated `OTP_SECRET` (separate from `JWT_SECRET`), stored with a 5-minute TTL, and deleted immediately upon verification.
- **Session Hygiene:** Changing or resetting a password calls `revokeAllRefreshTokensForUser(userId)`, immediately invalidating sessions on other devices.
- **Cookie & Transport Security:** Both `access_token` and `refresh_token` use `httpOnly: true`, `secure: true` (in production), and explicit `CORS_ORIGIN` with `credentials: true`. The `refresh_token` cookie is path-scoped to `/auth`.

---

## 7. Trip Search & Radius Matching

Search queries Postgres directly against the active time window and college domain, then applies Haversine distance filtering in memory:

```ts
const candidates = await prisma.trip.findMany({
  where: {
    status: 'active',
    travelAt: { gte: windowStart, lte: windowEnd },
    userId: { not: userId },
    user: {
      collegeEmail: {
        endsWith: `@${collegeDomain}`,
        mode: 'insensitive',
      },
    },
  },
  select: {
    id: true,
    fromLocation: true,
    toLocation: true,
    fromLat: true,
    fromLng: true,
    toLat: true,
    toLng: true,
    travelAt: true,
    user: { select: { firstName: true } },
  },
  orderBy: { travelAt: 'asc' },
});
```

1. **Coordinate Match:** When both the search query and candidate trip have coordinates, `haversineKm(searchFrom, tripFrom) <= radiusKm` and `haversineKm(searchTo, tripTo) <= radiusKm` must both hold.
2. **Name Fallback:** If coordinates are omitted, falls back to case-insensitive equality on `fromLocation` and `toLocation`.
3. **Ranking:** Matches are sorted by lowest combined pickup + drop-off distance, breaking ties by earliest departure time.
4. **Midnight-Safe Range Query:** Filtering on `travelAt` (`anchor ± 3 hours`) naturally handles trips crossing midnight without date-boundary edge cases.

---

## 8. Background Worker & Email Failover

A standalone BullMQ worker process (`src/worker.ts`) runs three workers:

1. **`otp-email` Queue:** Sends registration and password-reset OTP emails. Attempts **Resend** first; on any error (quota, timeout, 5xx), automatically falls back to **Brevo**. Fails the job for BullMQ retry only if all configured providers fail.
2. **`trip-expiry` Queue (Nightly Cron, 00:00 UTC):** Batch-updates all trips with `status = 'active'` and `travelAt < now()` to `status = 'expired'`.
3. **`user-cleanup` Queue (Nightly Cron, 00:00 UTC):** Deletes unverified user records (`verified = false`) created more than 24 hours ago.
