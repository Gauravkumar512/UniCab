# UniCab — Application Workflow

How the system behaves end-to-end, step by step.

---

## 1. Registration (one-time, OTP-verified email)

1. Student submits **college email, password, phone, first name** on the
   registration form.
2. Backend validates the email domain belongs to an allowed academic domain
   (`.edu`, `.ac.in`, `.edu.in`, or configured `COLLEGE_EMAIL_DOMAIN`,
   blocking consumer email providers) and the password meets minimum strength
   requirements.
3. Backend generates an OTP, **hashes it** (HMAC-SHA256, separate
   `OTP_SECRET`), and stores it as one JSON value under one Redis key —
   `otp:{email}` → `{ hash, attempts: 0 }`, 5-minute TTL — so a resend or
   re-registration overwrites the whole value atomically rather than
   leaving a stale attempts-counter behind. The password is hashed (bcrypt)
   and the `users` row is created immediately, but the account is treated as
   **unverified** until OTP success — unverified accounts cannot log in.
4. OTP email is pushed onto the `otp-email` BullMQ queue — the registration
   request returns immediately with **"OTP sent, check your inbox"** without
   waiting on the SMTP round trip. No live delivery-status tracking (no
   SSE/Pub-Sub) for v1 — considered and deliberately deferred, see
   ARCHITECTURE.md §10. If the email doesn't arrive, the user relies on the
   rate-limited resend flow.
5. Worker process picks up the job, sends via Resend; if Resend's daily/rate
   quota is hit, automatically falls back to Brevo.
6. Student enters the OTP. Backend compares against the hashed value in
   Redis. On success: `DEL` the key immediately (single-use, prevents replay
   from a second tab), mark the account **verified**. This step does **not**
   issue a JWT — the student still has to log in.
7. On failure: OTP stays valid until it naturally expires or the 5-minute TTL
   runs out — no silent re-issuing without rate limiting (Redis sliding
   window caps OTP requests per email to prevent abuse).

Email verification happens **once** per student, at registration. All future
sessions come from the login flow below, not from OTP.

---

## 2. Login

1. Student submits **email + password**.
2. Backend looks up the user by `college_email`, rejects if the account is
   not yet email-verified (registration OTP step incomplete). A nonexistent
   email still runs a real `bcrypt.compare` against a precomputed dummy
   hash rather than short-circuiting, so response timing doesn't leak which
   emails are registered.
3. Backend compares the submitted password against `password_hash` (bcrypt)
   — checked *before* the verified-status check, so a wrong password always
   gets the generic "invalid email or password" regardless of verification
   state, and only a *correct* password on an unverified account gets the
   more specific "please verify your email" message.
4. On success: issue **both an access token and a refresh token** (httpOnly,
   secure, sameSite cookies — see ARCHITECTURE.md §6), not a single JWT.
   Access token: 15 min TTL. Refresh token: opaque random value, 2-day TTL,
   Redis-backed. On failure: generic "invalid email or password" — never
   reveal whether the email exists.
5. Rate limiting applies to login attempts per email (5/15min) and per IP
   (20/hour) to prevent credential-stuffing/brute force, same Redis
   sliding-window pattern as OTP requests. No account-lockout mechanism —
   an unauthenticated "lock after N failures" would let an attacker lock out
   a real student just by guessing wrong on purpose.

**Session renewal & end**: `POST /auth/refresh` reads the refresh cookie,
atomically rotates it (Redis `GETDEL` — a token can only ever be used once;
a replayed token is the theft signal), and issues a fresh access+refresh
pair. `POST /auth/logout` revokes the refresh token and clears both
cookies. A previously-issued access token keeps working until its own
15-minute expiry even after logout — logout revokes the *refresh* token
only, since access tokens are deliberately stateless JWTs with no
server-side revocation list. `GET /auth/me` returns the current user (looked
up fresh from Postgres, not trusted from the JWT) — the frontend's
"am I logged in" check on page load.

---

## 3. Posting a Trip

1. Logged-in student searches or pins a **from location** and a **to
   location** (via OpenStreetMap Nominatim/Photon place autocomplete or by
   dropping a pin on the interactive Leaflet map, which captures both the
   location name and `(lat, lng)` coordinates), and picks a single **travel
   date+time** (`travelAt`, bounded to the next **7 days** — today through
   today+6, rolling; a same-day trip is allowed as long as the time itself is
   still in the future).
2. Zod validation on the backend rejects `travelAt` outside the allowed
   window, rejects identical pickup/drop-off names or pins closer than 100m,
   before touching the database.
3. `INSERT` into `trips` with `status = 'active'`. Unique constraint on
   `(user_id, from_location, to_location, travel_at)` rejects an accidental
   duplicate submit — implemented as an optimistic `create()` with a
   duck-typed `P2002` catch, responding `409` rather than crashing.

---

## 4. Discovering Matches (pull-based, no push)

1. Student opens the "Find a ride" view — this is a manual, on-demand action.
   There is no background notification pushing anyone here.
2. Backend receives `{ fromLocation, toLocation, fromLat, fromLng, toLat,
   toLng, radiusKm, travelAt }` (the student's intended route, coordinates,
   match radius, and travel time anchor).
3. **Direct Postgres query + Haversine radius filter** — no caching layer
   (see ARCHITECTURE.md §7). Query: `status = 'active'`, `travel_at` within
   `±3hr` of the anchor, **scoped to the searcher's own college email
   domain** (`collegeEmail endsWith @<domain>`), and **excluding the
   searcher's own trips** (`userId != requester's id`). Candidate trips are
   matched if both pickup and drop-off fall within `radiusKm` (default 5 km)
   using Haversine distance, or by case-insensitive location name match when
   coordinates are omitted, and sorted by closest combined distance + time.
4. Because this is a plain range query on `travel_at` rather than a
   per-calendar-date cache key, a `±3hr` window that crosses midnight (e.g.
   an 11:30 PM trip vs. a search anchored at 12:15 AM the next day) is
   matched correctly with no special-casing.
5. Student sees a list of candidate trips (first name, route, distance from
   their pickup/drop-off, and travel time — no phone number, ever, at this
   stage) — enforced by the query's `select` clause, not hidden by the
   frontend.

---

## 5. Connecting

1. Student sends a connect/interest request on a trip they found. Rejected
   with `400` if the trip isn't `active` or if the student is the trip's own
   owner, and rejected with `403` if the trip owner belongs to a different
   college email domain. Rate-limited to 20 connection requests/hour per user
   to prevent spam.
2. `INSERT` into `connections` with `status = 'pending'`. Unique constraint
   on `(trip_id, requesting_user_id)` blocks duplicate/spam requests to the
   same trip.
3. Trip owner sees pending requests via `GET /connections/incoming` when
   they next open their dashboard (pull model — no push here either). This
   returns all pending requests across every trip the owner has, not scoped
   per-trip — there's no separate outgoing-requests view for the requester
   yet (deferred, not needed by anything else so far).
4. Owner accepts or declines:
   - **Accept**: `UPDATE connections SET status='accepted' WHERE id=X AND
     status='pending'` — atomic check-and-write, prevents a double-accept or
     accept-after-decline race.
   - **Decline**: same atomic pattern, `status='declined'`.
5. **Only after `status='accepted'`** does either party gain access to a
   reveal-contact endpoint. That endpoint re-verifies on every call that the
   requester is one of the two parties on *that specific* accepted
   connection — never trusts a previous accept as a standing authorization.
6. Phone numbers exchanged. Coordination (how many people, luggage, exact
   pickup point) happens between the students directly — **outside the
   platform's responsibility**, same as VITCabs' own scope.

---

## 6. Closing a Trip

1. Trip owner taps "Mark as done" whenever they've found enough people —
   this is a manual decision, the system never infers or enforces a seat cap.
   Only the trip's owner can do this (`403` otherwise).
2. `UPDATE trips SET status='done' WHERE id=X AND status='active'` — atomic
   check-and-write; if another concurrent action already changed the trip's
   state, this returns `count = 0` and the caller is told the trip was
   already closed instead of silently succeeding on stale data.
3. No cache to invalidate (caching was dropped, see ARCHITECTURE.md §7) — the trip disappears from
   future search results immediately since search always queries Postgres
   directly and filters on `status = 'active'`.
4. Any still-pending connection requests on this trip are **left as-is, not
   auto-declined** — the trip disappearing from search makes them moot on
   their own, so no cascading write is needed.

---

## 7. Expiry & Cleanup (background jobs)

1. A nightly BullMQ repeatable job (`trip-expiry` queue, midnight UTC,
   consumed by the same worker process that handles OTP email — three
   `Worker` instances on three separate queues, one process) scans `trips`
   where `travel_at` is in the past and `status = 'active'`.
2. Flips them to `status = 'expired'` in a single batch `updateMany`.
3. No cache to invalidate (caching was dropped, see ARCHITECTURE.md §7) — expired trips simply stop
   matching future searches since search filters on `status = 'active'`
   directly against Postgres.
4. Expired trips remain in the same table (not moved to a separate archive
   table for v1) — filtered out by the `status` leading column on every
   query, so they add negligible query cost while still being available for
   future analytics if needed.
5. Any still-pending connection requests on an expired trip are left as-is,
   same as the mark-done case in §6.
6. A second nightly repeatable job (`user-cleanup` queue, also midnight UTC,
   same worker process) deletes any `users` row that's still `verified =
   false` more than 24 hours after `created_at` — a student who never
   finished OTP verification. Cascades to delete any trips/connections that
   row somehow had (in practice none, since an unverified user can't post a
   trip in the first place).

---

## 8. What the system deliberately does NOT do

- Does not enforce seat capacity or exclusivity on a trip.
- Does not send any email or push notification when a match is found —
  students check the site themselves.
- Does not book, manage, or guarantee any ride.
- Does not reveal any contact information outside of mutual accept.
- Does not allow trips beyond the fixed **7-day** window, by design, to
  keep the active dataset small.
