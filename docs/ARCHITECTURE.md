# UniCab — Architecture & Decisions

A discovery/matching platform for college students traveling to the same
destinations around the same time, so they can find each other and split a cab
fare. The platform never books, manages, or guarantees rides — it only
introduces compatible students from the same college to each other.

---

## 1. Product Scope (locked)

- **Multi-college with automatic campus isolation**: students sign up with a
  verified institutional email (`.edu`, `.ac.in`, `.edu.in`, or configured
  domains in `COLLEGE_EMAIL_DOMAIN`). Both trip search and connection requests
  automatically scope matches to peers sharing the same email domain (e.g.
  `@collegeA.ac.in` only sees and connects with `@collegeA.ac.in`).
- **Flexible map-pinned & autocomplete locations**: students can search any
  place (via OpenStreetMap Nominatim/Photon autocomplete) or drop a pin on an
  interactive Leaflet map (`fromLocation`, `toLocation` plus optional
  `fromLat`, `fromLng`, `toLat`, `toLng`).
- **Matching window & radius**: `±3 hours` around a posted travel time, plus
  Haversine coordinate matching within a configurable radius (`radiusKm`,
  default `5 km`, selectable `2 km / 5 km / 10 km`) for both pickup and
  drop-off (with case-insensitive location name fallback when coordinates are
  omitted). A plain range query on the timestamp handles midnight-crossing
  windows with no special-casing (see §7).
- **Not exclusive matching.** A trip is a discovery post, not a reservation.
  Multiple students can discover and connect to the same trip. The system does
  **not** track or enforce seat capacity.
- **Trip owner marks their own trip `done`** whenever they've found enough
  people — this is a manual action, not something the system infers.
- **Contact reveal is mutual-consent only**: phone numbers are never shown in
  search results. A connecting student sends an interest request; only once
  the trip owner accepts does either party see the other's number.
- **No push/email notifications for matches.** This is a pull model — students
  check the site when they want to travel, not a push-driven app. Email is
  reserved only for OTP at registration (protects free-tier email quota, keeps
  scope small).
- **Identity verification**: registration collects college email, password,
  phone, and first name. An OTP is sent once at registration to verify
  ownership of the college email; it does **not** log the student in. After
  the email is verified, the student logs in with **email + password** like
  a normal account, and an **access token + refresh token pair** is issued
  per login (see §2 and §6 — supersedes the earlier single-JWT plan).
- **Travel date window**: trips can only be created for **7 days** out —
  bounds table size and keeps the active dataset small without relying
  solely on cleanup jobs.

---

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js + Express + strict TypeScript | Core stack, no deviation needed |
| Primary DB | PostgreSQL (Prisma) | See §3 |
| Cache / rate limit | Redis — **Upstash** free tier | Azure has no free managed Redis; Upstash gives 500K commands/mo, 256MB, no card required |
| Queue | BullMQ (backed by Upstash Redis) | OTP email delivery, decoupled from request/response cycle |
| Email | Resend (primary) → Brevo (fallback) | Provider-abstraction failover, see §6 |
| Auth | Email + password login, OTP email verification at registration, access + refresh tokens for session | OTP proves college-email ownership once; password login is the standing auth mechanism. Access token: JWT, 15 min TTL. Refresh token: opaque random value, Redis-backed, 2-day TTL, rotates on every use. Both delivered as httpOnly cookies only. |
| Containerization | Docker Compose (dev) → Azure Container Apps (prod) | Consumption plan, scale-to-zero |
| Postgres hosting | **Neon** (free tier) | Preserves full $100 Azure credit for compute |
| Backend layering | `routes/` → `controllers/` → `services/` \| `jobs/` → `lib/` | Routes are thin HTTP wiring; controllers hold request-handling logic; services hold reusable business logic (OTP, tokens, password, rate limiting) called by controllers; jobs hold BullMQ queues/producers and the task functions the worker runs; lib holds pure infra (Prisma/Redis clients, shared error helpers) with no business logic |

---

## 3. Postgres vs. Mongo — why Postgres

Originally considered PostGIS for geo-radius matching, but **time-window +
college-domain filtering + in-memory Haversine distance calculation removed
the need for PostGIS extensions.** Matching filters active trips by
`travel_at` (`±3hr` window) and `college_email` domain in Postgres, then
computes exact Haversine distance (`fromLat`/`fromLng` and `toLat`/`toLng`)
in application memory.

Postgres wins for this product because:
1. **Transactional row locking** is essential for state-change race conditions
   (a trip being marked `done` while a connection request is mid-flight). This
   needs `UPDATE ... WHERE` guaranteed atomicity, which is a Postgres strength.
2. **Relational structure** — users → trips → connections is a clean FK
   graph, with `ON DELETE CASCADE` on all three relations (deleting a user
   cleanly wipes their trips and connections; deleting a trip wipes its
   connections). No need for Mongo's flexible-schema advantage here.
3. **Composite B-tree indexing** on `(status, travel_at)` and
   `(status, from_location, to_location, travel_at)` is simple, fast, and
   fully sufficient given the bounded (7-day) working set, measuring at
   ~20ms without needing a spatial index or cache layer (see §7).

---

## 4. Data Model

```
users
  id (uuid, pk)
  college_email (unique)
  password_hash
  phone (required)
  first_name
  verified (boolean, default false)
  created_at
  updated_at

trips
  id (uuid, pk)
  user_id (fk -> users.id, ON DELETE CASCADE)
  from_location (string, place display name)
  to_location (string, place display name)
  from_lat (double precision, nullable)
  from_lng (double precision, nullable)
  to_lat (double precision, nullable)
  to_lng (double precision, nullable)
  travel_at (timestamp — collapsed from the earlier separate travel_date +
             travel_time fields, which were redundant/ambiguous about what
             travel_time's own date component meant)
  status (enum: active | done | expired)
  created_at

  UNIQUE (user_id, from_location, to_location, travel_at)  -- prevents duplicate trip creation

connections
  id (uuid, pk)
  trip_id (fk -> trips.id, ON DELETE CASCADE)
  requesting_user_id (fk -> users.id, ON DELETE CASCADE)
  status (enum: pending | accepted | declined)
  created_at

  UNIQUE (trip_id, requesting_user_id)  -- prevents duplicate connection spam
```

Locations are validated at the application layer (Zod schema: 2–200 chars,
distinct pickup/drop-off names, optional coordinates with minimum 100m
separation).

**Indexes**: composite `(status, travel_at)` and
`(status, from_location, to_location, travel_at)` on `trips` — leading with
`status` since every query filters on it first.

**IDs are UUIDs, not sequential integers** — prevents casual enumeration
(IDOR) of trips/connections that don't belong to the requester.

---

## 5. Race Conditions & Fixes

| Scenario | Root cause | Fix |
|---|---|---|
| Trip marked `done` while a connection request is mid-flight | TOCTOU — check (`SELECT`) and write (`UPDATE`) aren't atomic across an `await` boundary | Push the check into the `WHERE` clause: `UPDATE trips SET status='done' WHERE id=X AND status='active'`. If `count === 0`, the caller lost the race — handle gracefully, don't silently succeed on stale data. Same pattern for accepting/declining a connection: `WHERE id=X AND status='pending'`. |
| Duplicate trip creation (double-tap on slow network) | No idempotency guard | Unique constraint `(user_id, from_location, to_location, travel_at)` |
| Duplicate/spammed connection requests | No idempotency guard | Unique constraint `(trip_id, requesting_user_id)` |
| Two concurrent registrations for the same *new* email both see "doesn't exist" and both attempt `create()` | `findUnique`-then-`create` has a TOCTOU gap, same class of bug as the trip/connection races above | **Optimistic create-then-catch**: attempt `create()` directly, catch the unique-constraint violation (checked by duck-typing `err.code === 'P2002'`, not `instanceof`, since Prisma driver adapters don't reliably preserve that prototype chain), then fall back to a guarded `updateMany({ where: { collegeEmail, verified: false } })`. Verified under real concurrent load: zero errors, exactly one row per email. |
| OTP verified twice from two tabs | OTP checked but not consumed atomically | `DEL` the Redis OTP key as part of a successful verify — single-use, not check-then-ignore. Verifying the OTP marks the account email-verified; it does not itself issue a session — the student still logs in with email + password afterward. |
| Two concurrent OTP issue/reissue requests for the same email both pass the cooldown check before either writes | TOCTOU across the rate-limit check → cooldown check → `SET` (3 separate round-trips) | Collapsed into **one atomic Lua script** — rate-limit check, cooldown check, and `SET` happen in a single round-trip. Same pattern for OTP verify: fetch + compare + mutate (attempts increment or delete) in one atomic script, closing an analogous race on the attempts counter. |
| Refresh token replayed after rotation | A rotated-away token could still be "checked" by a naive read-then-delete | Redis's native **`GETDEL`** (atomic get-and-delete in one round-trip) — a token can never be consumed twice; a replayed token's second `GETDEL` simply finds nothing, which is itself the theft signal. |

---

## 6. Security

- **BOLA/IDOR prevention**: API responses for trip search **never include
  phone number** in the payload — this is enforced at the query `select`
  level (backend), not hidden by the frontend. The reveal-contact endpoint
  (`GET /connections/:id/contact`) re-checks authorization on every call: the
  requester must be one of the two parties (trip owner or requesting user) on
  that specific `accepted` connection — never trusts a previous accept as a
  standing authorization.
- **Rate limiting**: Redis sliding-window Lua script, atomic single
  round-trip. OTP issuance (registration reissue + resend share one bucket:
  5/hour/email, plus a 60s reissue cooldown), login attempts (5/15min/email,
  20/hour/IP), OTP verify attempts (5 wrong guesses locks the OTP), per-IP
  limits on registration/verify/resend (10-20/hour/IP) to protect Resend's
  free-tier email quota from being burned by one source, and connection
  creation (20/hour/user) to prevent connection-request spam.
- **OTP security**: hashed via HMAC-SHA256 (separate `OTP_SECRET`, not
  `JWT_SECRET`) before storage in Redis, 5-minute TTL, single-use (deleted on
  successful verify or on hitting the 5-attempt lockout).
- **Data minimization**: phone number collected at registration but never
  exposed until mutual accept.
- **Trust & safety**: block-user dropped for v1 (v2 candidate). Report-trip/
  report-user is in v1 scope but **not yet built** — email-based (sends to an
  admin address via the existing Resend/Brevo path), not DB-modeled; no
  `reports` table, no status tracking, moderation happens manually
  off-platform.
- **No logging of PII** — OTPs and phone numbers must never hit application
  logs.
- **HTTPS + httpOnly, secure, sameSite cookies** for both the access token
  and refresh token — never returned in a JSON body. `secure` is gated on
  `NODE_ENV` (enforced in production only; local dev is plain HTTP). The
  refresh cookie is scoped to `path: /auth` to keep it off unrelated
  requests.
- **CORS**: configured with `credentials: true` + an explicit origin
  (`CORS_ORIGIN` env var, defaults to `http://localhost:5173`) rather than
  the wildcard default — required for the httpOnly auth cookies to be
  sent/received once the frontend is a separate origin from the API.

---

## 7. Trip Search — No Caching (supersedes the earlier cache-aside plan)

**Dropped Redis caching for trip search entirely.** The original plan was a
cache-aside layer keyed per `(route, date)` — see the git history of this
file for that design. Reconsidered once search was actually implemented: at
the expected scale (up to ~500 users for a single college), a direct
Postgres query against the composite index (`status, from_location,
to_location, travel_at`) runs in ~20ms, nowhere near slow enough to justify
cache-aside's added complexity (invalidation on create/done/expiry, a TTL
safety net, a cache-key scheme to keep in sync with the read path).

**Search is a plain Postgres query + Haversine filter**:
```ts
const candidates = await prisma.trip.findMany({
  where: {
    status: 'active',
    travelAt: { gte: anchorTime - 3h, lte: anchorTime + 3h },
    userId: { not: requesterId }, // exclude the searcher's own trips
    user: { collegeEmail: { endsWith: `@${collegeDomain}`, mode: 'insensitive' } },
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
});
// Filtered by haversineKm(searchFrom, tripFrom) <= radiusKm && haversineKm(searchTo, tripTo) <= radiusKm
// (or exact case-insensitive location name match when coordinates are absent)
```

**Side effect**: dropping the cache also resolved an edge case the cache-key
scheme used to force a tradeoff on. A per-date cache key can't cleanly serve
a `±3hr` window that crosses midnight (e.g. an 11:30 PM trip vs. a search
anchored at 12:15 AM the next calendar date) without extra cross-date
lookups. Without a cache layer, search is a plain Postgres range query on
`travelAt`, which handles a midnight-crossing window correctly for free — no
special-casing needed. Verified manually.

---

## 8. Email (Resend → Brevo failover)

- **Resend** (primary): 100 emails/day, 3,000/month free, 10 req/sec rate limit.
- **Brevo** (fallback): 300 emails/day free, includes transactional API access.
- Implemented as a provider-abstraction list inside the BullMQ worker — try
  Resend, on **any** failure (not just quota) fall through to Brevo. Only
  throws (failing the BullMQ job) if every configured provider fails, or if
  neither `RESEND_API_KEY` nor `BREVO_API_KEY` is set.
- Since match notifications were cut, **email volume is now just OTP-at-
  registration** — comfortably inside Resend's free tier alone for a single
  college; Brevo fallback is a safety net, not a load-bearing requirement.

---

## 9. Infra / Deployment

- **Compute**: Azure Container Apps, Consumption plan. Free grant: 180,000
  vCPU-seconds, 360,000 GiB-seconds, 2,000,000 requests per subscription per
  month. **Configure `api` and `worker` containers to scale to zero** —
  minimum replicas > 0 bills at idle rates (~$10-13/month per always-on
  replica) even outside the free grant. Traffic here is bursty (spikes around
  holidays/term breaks), so scale-to-zero is the right trade: a few seconds of
  cold-start latency in exchange for staying inside the free tier.
- **Redis**: Upstash free tier — considered Redis Cloud as an alternative,
  but its free tier caps at 30MB (demo-scale), versus Upstash's 256MB / 500K
  commands per month for the same $0. Azure Cache for Redis has no free tier
  at all (Basic C0 alone runs ~$16/month for 250MB), so it's ruled out.
- **Postgres**: **Neon**, free tier — keeps the full $100 Azure credit
  available for compute rather than metering it against DB hosting.
- **Worker** (BullMQ consumer for OTP email, the nightly trip-expiry job,
  **and** the nightly stale-unverified-user cleanup job — one process,
  three `Worker` instances on three separate queues): Azure Container Apps,
  Consumption plan, its own container separate from `api` so it scales
  independently — scale-to-zero applies here too, since it's only active
  when an OTP job is queued or one of the two repeatable jobs fires
  (both midnight UTC).
- **Docker Compose (dev only)**: `api`, `worker`, `postgres`, `redis` as
  separate services — mirrors prod separation of concerns (API and worker
  scale independently in prod even though they share a compose file locally).

---

## 10. Live OTP Status — Considered, Deferred

Evaluated using Redis Pub/Sub + SSE so the registration screen could show
"sending… → sent!" in real time (worker publishes on send, API relays to the
browser via a held-open connection). Deliberately **not** built for v1:

- OTP emails send in 1-3 seconds — too short a window to justify a
  persistent-connection architecture (dedicated subscriber per client,
  late-subscriber race handling, extra Redis command overhead).
- v1 instead returns **"OTP sent, check your inbox"** immediately on
  registration submit, with no live status polling. If the email doesn't
  arrive, the existing rate-limited resend flow covers it.
- Worth revisiting if it turns out to matter in practice — the Pub/Sub +
  short-lived-status-key pattern (documented in project notes) is the
  right shape if/when it's needed, same mechanism Nexus already uses for
  its async pipeline.

## 11. Open Decisions

- [x] Travel-date window: **7 days** (today through today+6, rolling)
- [x] Postgres hosting: **Neon**
- [x] Redis hosting: **Upstash**
- [x] Worker hosting: **Azure Container Apps** (separate container from `api`)
- [x] Trip search caching: **dropped** — direct Postgres query, no Redis
      involvement (§7)
- [~] Block/report features: block dropped for v1; report is in-scope but
      **not yet built** (email-based, no DB modeling — sends to an admin
      address via Resend/Brevo, no `reports` table)
- [x] CORS `credentials`/origin configuration for cookie-based auth —
      configured (§6)
- [x] Rate limiting on connection requests — implemented, 20/hour/user (§6)
- [x] Stale unverified-account cleanup job (>24h unverified) — implemented,
      nightly BullMQ job alongside trip-expiry
