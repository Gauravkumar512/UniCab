# UniCab — Campus Cab-Share Platform

A discovery/matching platform for college students traveling to the same destinations around the same time, so they can find each other and split a cab fare. The platform **introduces compatible students** from the same college — it never books, manages, or guarantees rides.

---

## How It Works

1. **Register** with your college email (verified via OTP), set a password.
2. **Post a trip** — search or drop a map pin for your pickup/drop-off location and pick a travel date+time (up to 7 days out).
3. **Search for rides** — find students from your college on the same route within a ±3 hour window and your chosen map radius.
4. **Connect** — send an interest request; the trip owner accepts or declines.
5. **Coordinate** — once accepted, both parties see each other's phone number and coordinate directly.

---

## Tech Stack

### Backend

| Layer | Choice |
|---|---|
| Runtime | Node.js + Express 5 + TypeScript |
| Database | PostgreSQL (Prisma ORM) |
| Cache / Queue | Redis (Upstash) + BullMQ |
| Auth | Email + password login, OTP email verification, access + refresh tokens (httpOnly cookies) |
| Email | Resend (primary) → Brevo (failover) |
| Validation | Zod |
| Containerization | Docker Compose (dev) |

### Frontend

| Layer | Choice |
|---|---|
| Framework | React 19 + TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS 4 |
| Components | shadcn/ui (Base UI primitives) |
| Maps & Geocoding | Leaflet + OpenStreetMap (Nominatim & Photon autocomplete + reverse geocoding) |
| Routing | react-router-dom v7 |
| HTTP | Axios (cookie-based, `withCredentials`) |
| Icons | lucide-react |
| Fonts | Manrope, IBM Plex Mono |
| Toasts | Sonner |

---

## Project Structure

```
unicab/
├── backend/
│   ├── prisma/                 # Prisma schema + migrations
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/             # Environment config (env.ts)
│   │   ├── controllers/        # Request handlers
│   │   │   ├── authController.ts
│   │   │   ├── tripController.ts
│   │   │   └── connectionController.ts
│   │   ├── jobs/               # BullMQ queues & task functions
│   │   │   ├── queue.ts        # OTP email queue
│   │   │   ├── email.ts        # Email send logic (Resend → Brevo)
│   │   │   ├── expiryQueue.ts  # Trip expiry repeatable job
│   │   │   ├── tripExpiry.ts   # Expire stale trips
│   │   │   ├── userCleanupQueue.ts
│   │   │   └── userCleanup.ts  # Delete unverified accounts (>24h)
│   │   ├── lib/                # Infra clients (Prisma, Redis, BullMQ)
│   │   ├── middleware/         # Express middleware (auth)
│   │   ├── routes/             # Route definitions
│   │   ├── schemas/            # Zod request validation schemas
│   │   ├── services/           # Business logic (OTP, tokens, rate limit)
│   │   ├── app.ts              # Express app setup
│   │   ├── server.ts           # HTTP server entry point
│   │   └── worker.ts           # BullMQ worker process
│   ├── docker-compose.yml      # Postgres + Redis for local dev
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/                # Axios client + per-resource API modules
│   │   │   ├── client.ts       # Base Axios instance (cookie auth, auto-refresh)
│   │   │   ├── auth.ts         # register, login, verify, resend, logout, me
│   │   │   ├── trips.ts        # createTrip, searchTrips, getMyTrips, markDone
│   │   │   ├── connections.ts  # create, respond, incoming, outgoing, contact
│   │   │   └── locations.ts    # Place search autocomplete & reverse geocoding
│   │   ├── components/
│   │   │   ├── layout/         # AppLayout, Navbar, Footer, ProtectedRoute
│   │   │   ├── ui/             # shadcn/ui primitives (button, card, checkbox, dialog, etc.)
│   │   │   ├── auth-layout.tsx     # Split navy-panel shell shared by Sign in / Create account
│   │   │   ├── location-picker.tsx # Autocomplete + interactive Leaflet map pin picker
│   │   │   ├── password-strength.tsx
│   │   │   ├── empty-state.tsx
│   │   │   ├── legal-page.tsx
│   │   │   └── trip-stub.tsx
│   │   ├── hooks/
│   │   │   └── use-auth.tsx    # Auth context provider + useAuth hook
│   │   ├── lib/                # Utility helpers (cn, datetime, async)
│   │   ├── pages/              # Page components (see Routes below)
│   │   ├── router/
│   │   │   └── app-router.tsx  # Route definitions (public + protected)
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css           # Tailwind directives + CSS custom properties
│   └── package.json
│
├── docs/
│   ├── ARCHITECTURE.md         # Architecture decisions & rationale
│   └── WORKFLOW.md             # End-to-end application workflow
│
└── README.md
```

---

## API Endpoints

### Auth (`/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | — | Register with college email, password, phone, name |
| POST | `/auth/login` | — | Login with email + password |
| POST | `/auth/verify` | — | Verify OTP from registration email |
| POST | `/auth/resend` | — | Resend OTP |
| POST | `/auth/forgot-password` | — | Request password reset OTP |
| POST | `/auth/reset-password` | — | Verify reset OTP and update password |
| POST | `/auth/refresh` | Cookie | Rotate access + refresh tokens |
| POST | `/auth/logout` | Cookie | Revoke refresh token, clear cookies |
| GET | `/auth/me` | ✓ | Get current authenticated user |

### Trips (`/trips`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/trips` | ✓ | Create a new trip (with optional map coordinates) |
| GET | `/trips/search` | ✓ | Search matching trips from your college (±3hr window + radius match) |
| GET | `/trips/mine` | ✓ | Get all trips posted by current user |
| PATCH | `/trips/:id/done` | ✓ | Mark own trip as done |

### Connections (`/connections`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/connections` | ✓ | Send a connection request on a trip |
| PATCH | `/connections/:id` | ✓ | Accept or decline a connection request |
| GET | `/connections/incoming` | ✓ | Get incoming requests for your trips |
| GET | `/connections/outgoing` | ✓ | Get your outgoing connection requests |
| GET | `/connections/:id/contact` | ✓ | Reveal contact info (accepted connections only) |

### Misc

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check |

---

## Frontend Routes

| Path | Auth | Page |
|---|---|---|
| `/` | Public | Landing page |
| `/login` | Public | Login |
| `/register` | Public | Registration + OTP verification |
| `/forgot-password` | Public | Forgot & reset password flow |
| `/trips/search` | Protected | Post a trip (search or map pin), search rides by radius, send connect requests |
| `/connections` | Protected | View incoming requests, accept/decline, reveal contact |
| `/faq` | Public | FAQ & help (searchable, categorized) |
| `/terms` | Public | Terms of service |
| `/privacy` | Public | Privacy policy |
| `/support` | Public | Support / contact |

---

## Getting Started

### Prerequisites

- Node.js ≥ 20
- Docker & Docker Compose (for local Postgres + Redis)

### 1. Backend

```bash
cd backend

# Start Postgres + Redis containers
docker compose up -d

# Install dependencies
npm install

# Copy env and configure
cp .env.example .env
# Edit .env — set JWT_SECRET, OTP_SECRET, email API keys, etc.

# Generate Prisma client + run migrations
npm run prisma:generate
npm run prisma:migrate

# Start the API server (default: http://localhost:4000)
npm run dev

# Start the BullMQ worker (separate terminal)
npm run worker
```

### 2. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Copy env and configure
cp .env.example .env
# Edit .env if needed (defaults point to localhost:4000)

# Start dev server (default: http://localhost:5173)
npm run dev
```

See `backend/.env.example` and `frontend/.env.example` for the full list of required environment variables.

---

## Testing

Backend tests (Vitest + Supertest) run against the same local Postgres/Redis
containers as dev — no mocked database, so constraint/race-condition bugs
actually surface.

```bash
cd backend

# Start Postgres + Redis (safe to re-run if already up)
npm run test:db:up

# Apply pending migrations to the test DB, then run the suite
npm test

# Watch mode
npm run test:watch
```

Test config lives in `backend/tests/` — `tests/.env.test` (gitignored) points
at the compose Postgres/Redis with separate JWT/OTP secrets, `tests/setup.ts`
truncates tables and flushes Redis between tests, and `tests/helpers/agent.ts`
gives each test a verified, logged-in user via a cookie-jar Supertest agent.
Covers the full auth lifecycle, trip/connection authorization rules, the
nightly expiry/cleanup jobs, and core services (OTP, tokens, rate limiting).

---

## Architecture

The backend follows a layered architecture:

```
routes/ → controllers/ → services/ | jobs/ → lib/
```

- **Routes** — thin HTTP wiring, no logic
- **Controllers** — request handling, validation, response shaping
- **Services** — reusable business logic (OTP, tokens, passwords, rate limiting)
- **Jobs** — BullMQ queue definitions and task functions (email, trip expiry, user cleanup)
- **Lib** — pure infrastructure (Prisma client, Redis client, error helpers)

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed design decisions and [docs/WORKFLOW.md](docs/WORKFLOW.md) for end-to-end application workflows.

---

## Key Design Decisions

- **Cookie-based auth** — access + refresh tokens delivered as `httpOnly`, `secure`, `sameSite` cookies. No tokens in `localStorage` or headers.
- **Multi-college support with automatic campus isolation** — students register with any verified institutional email (`.edu`, `.ac.in`, `.edu.in`), and trip search/connections automatically isolate matches to peers sharing the same college email domain.
- **Map pin & autocomplete locations with Haversine radius matching** — students can type any location or drop a pin on an interactive OpenStreetMap (Leaflet) view; searches match trips within a configurable pickup/drop-off radius (2 km / 5 km / 10 km) without requiring PostGIS.
- **Pull-based matching** — students check the site themselves; no push notifications or match alerts.
- **Mutual-consent contact reveal** — phone numbers never appear in search results. Only shown after the trip owner explicitly accepts a connection request.
- **No caching on search** — direct Postgres query on active time-windowed trips followed by in-memory Haversine filtering runs in milliseconds at campus scale, avoiding cache invalidation complexity.

---

## Contributing

This is currently a solo-maintained project, but contributions are welcome.

- **Bugs / feature requests** — open a GitHub issue with steps to reproduce (for bugs) or the problem you're trying to solve (for features).
- **Pull requests** — fork the repo, create a branch off `main`, and keep PRs scoped to one change. Match the existing layered architecture (`routes/ → controllers/ → services/ | jobs/ → lib/` on the backend) and run `npm run build` / `tsc --noEmit` and `npm test` (backend) before submitting.
- **Local setup** — see [Getting Started](#getting-started) above.

## License

ISC — see [LICENSE](LICENSE).
