# UniCab — Application Workflow

End-to-end lifecycle of user and background workflows in UniCab.

---

## 1. Registration (One-Time OTP Email Verification)

1. Student submits **college email, password, phone number, and first name** on `/register`.
2. Backend validates that the email belongs to an allowed institutional domain (`.edu`, `.ac.in`, `.edu.in`, or `COLLEGE_EMAIL_DOMAIN`, blocking consumer email providers) and that the password meets strength requirements (`>= 8` chars, uppercase, lowercase, digit).
3. Backend hashes the password (`bcrypt`) and creates the `users` row with `verified = false`.
   - If an unverified account already exists for that email, credentials are **never overwritten**; instead, a new OTP is issued if outside the 60-second cooldown.
4. Backend generates a 6-digit OTP, hashes it with `HMAC-SHA256` (`OTP_SECRET`), stores `{ hash, attempts: 0 }` in Redis under `otp:register:{email}` (`5m` TTL), and enqueues a job on the `otp-email` BullMQ queue.
5. Worker process sends the OTP email via **Resend** (falling back to **Brevo** on failure).
6. Student submits the 6-digit OTP on `/auth/verify`.
   - **On success:** Redis key is atomically deleted (`DEL`), `users.verified` is flipped to `true`, and the frontend automatically signs the student in.
   - **On failure:** Attempts counter increments in Redis; after 5 wrong guesses, the OTP is locked and deleted.

---

## 2. Authentication & Session Lifecycle

1. Student submits **email + password** on `/login`.
2. Backend looks up the user by `college_email` and always runs `bcrypt.compare` (using a precomputed dummy hash when the email does not exist) to prevent timing-based email enumeration.
3. Failed attempts are rate-limited per `IP + email` (`5 / 15m`) and per `IP` (`20 / hr`).
4. If the password is valid and `verified === true`, the backend issues:
   - **`access_token` cookie:** Signed JWT (`15m` TTL, `httpOnly`, `sameSite`, `secure` in prod).
   - **`refresh_token` cookie:** Opaque 32-byte random token stored in Redis (`2d` TTL, path-scoped to `/auth`).
5. **Silent Token Refresh (`POST /auth/refresh`):** When an API call receives `401 Unauthorized`, the frontend Axios interceptor automatically calls `/auth/refresh`. The backend atomically consumes the old refresh token via Redis `GETDEL` and issues a fresh access + refresh cookie pair.
6. **Logout (`POST /auth/logout`):** Deletes the refresh token from Redis and clears both cookies.

---

## 3. Profile & Password Management

1. **Updating Profile Details (`PATCH /auth/profile`):**
   - From `/profile`, a logged-in student can update their **first name** and **phone number** (their verified college email is read-only).
   - Changes sync immediately to the frontend auth state.
2. **Changing Password (`POST /auth/change-password`):**
   - Student enters `currentPassword` and `newPassword` on `/profile`.
   - Backend verifies `currentPassword`, hashes `newPassword`, revokes all existing refresh tokens for that user across other devices, and issues a fresh session cookie pair for the active browser.
3. **Forgot / Reset Password (`POST /auth/forgot-password` & `/auth/reset-password`):**
   - Student requests a reset code on `/forgot-password` (`otp:reset-password:{email}` namespace in Redis, isolated from registration OTPs).
   - Submitting the valid 6-digit OTP and new password updates `password_hash` and revokes all active refresh tokens.

---

## 4. Posting a Trip

1. On `/trips/search`, the student selects a **From** and **To** location by:
   - Typing a place name in the autocomplete field (OpenStreetMap Nominatim / Photon),
   - Dropping/dragging a pin on the interactive **Leaflet map modal**, or
   - Tapping **Current location (GPS)** (browser geolocation + reverse geocoding).
2. Student picks a travel date and 15-minute time slot within the next **7 days**.
3. Backend validates that `travelAt` is in the future (`<= 7 days`), pickup and drop-off names differ, and coordinates (when present) are at least `100m` apart.
4. Trip is inserted into `trips` with `status = 'active'` and appears under **Your trips**.

---

## 5. Discovering Matches (Pull-Based Radius Search)

1. Student enters or pins their desired **From** and **To** locations, selects a target **Date & Time**, and chooses a **Match radius** (`2 km`, `5 km`, or `10 km`, default `5 km`).
2. Backend queries Postgres for `status = 'active'` trips within `±3 hours` of `travelAt`, excluding the searcher's own trips, and **restricted to users whose `college_email` shares the searcher's college domain**.
3. Candidate trips are matched if:
   - Both pickup and drop-off coordinates are within `radiusKm` (via Haversine distance), or
   - Both location names match case-insensitively when coordinates are absent.
4. Results are sorted by closest combined distance and departure time. Each card displays the student's **first name**, **route**, **distance badge** (e.g., `0.8 km from pickup · 1.2 km from drop`), and **departure time**—never their phone number or email.

---

## 6. Connecting & Mutual-Consent Contact Reveal

1. Student clicks **Connect** on a matching trip (`POST /connections`, rate-limited to `20 / hr / user`).
2. Backend verifies the trip is `active`, not owned by the requester, and belongs to a student from the **same college email domain**, then creates a `connections` row with `status = 'pending'`.
3. On `/connections`:
   - **Incoming tab:** Shows pending requests on the user's own trips with **Accept** and **Decline** actions.
   - **Outgoing tab:** Shows the live status (`Pending`, `Accepted`, `Declined`) of requests the user has sent.
4. When the trip owner clicks **Accept** (`PATCH /connections/:id` with `status = 'accepted'`), both participants unlock the **Reveal contact** button (`GET /connections/:id/contact`), displaying the other student's first name and clickable phone number (`tel:`) to coordinate the ride directly.

---

## 7. Closing Trips & Nightly Background Jobs

1. **Manual Close (`PATCH /trips/:id/done`):** Trip owner marks their trip `done` once they have found ride partners; it immediately stops appearing in search results.
2. **Nightly Trip Expiry (`trip-expiry` queue, 00:00 UTC):** Repeatable BullMQ job marks all `active` trips whose `travel_at` has passed as `expired`.
3. **Nightly Unverified Account Cleanup (`user-cleanup` queue, 00:00 UTC):** Repeatable BullMQ job deletes `users` rows where `verified = false` and `created_at` is older than 24 hours.
