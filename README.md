<div align="center">

# 🚕 UniCab

**Split the fare, not the stress.**  
*A privacy-first, multi-college cab-sharing discovery platform built for university students.*

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Express 5](https://img.shields.io/badge/Express-5.x-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7.x-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Redis & BullMQ](https://img.shields.io/badge/Redis-BullMQ-DC382D?style=flat-square&logo=redis&logoColor=white)](https://bullmq.io/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4.x-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: ISC](https://img.shields.io/badge/License-ISC-10B981?style=flat-square)](LICENSE)

[Why UniCab?](#-why-unicab) • [Key Features](#-key-features) • [Architecture](#-system-architecture) • [API Reference](#-api-reference) • [Getting Started](#-getting-started) • [Testing](#-testing)

</div>

---

## 💡 Why UniCab?

Every semester break, weekend, or exam week, hundreds of students from the same campus head to the same railway stations, airports, and metro hubs around the same time—yet end up paying full cab fares alone.

| The Old Way (WhatsApp / Telegram Groups) | The UniCab Way |
| :--- | :--- |
| ❌ Messages get buried under hundreds of texts | ✅ Structured search by **route, radius, and ±3h time window** |
| ❌ Exposing personal phone numbers to 1,000+ strangers | ✅ **Mutual-consent contact reveal** — numbers stay hidden until accepted |
| ❌ Missing someone leaving from a nearby gate or terminal | ✅ **Interactive map pin + Haversine radius matching** (`2 km` / `5 km` / `10 km`) |
| ❌ Unverified outsiders joining public invite links | ✅ **OTP-verified college emails** with automatic **per-college isolation** |

> **Scope by design:** UniCab is a **student discovery & matching platform**—it introduces compatible peers from the same college so they can coordinate and split a cab directly. It never books, dispatches, or processes payments for rides.

---

## ✨ Key Features

### 🎓 Multi-College Support with Automatic Campus Isolation
- **Institutional Email Verification:** Accepts verified academic email domains (`.edu`, `.ac.in`, `.edu.in`, or custom allowlists via `COLLEGE_EMAIL_DOMAIN`) while blocking consumer email providers.
- **Per-Campus Ride Isolation:** A student's college domain is automatically extracted from their verified email (`@college.ac.in`). Both trip search and connection requests are strictly scoped so students **only discover and connect with peers from their own institution**.

### 📍 Map Pinning, Place Autocomplete & Radius Matching
- **Type-to-Search + Interactive Map Pin:** Powered by **Leaflet + OpenStreetMap (Nominatim & Photon)**—students can search any college, station, airport, or sector, drop a draggable pin on the map, or use one-tap browser **GPS location** with automatic reverse geocoding.
- **Smart Coordinate Radius Matching:** Trips store display names alongside `(lat, lng)` coordinates. Searches match active trips within a selectable radius (**`2 km` / `5 km` / `10 km`**) for both pickup and drop-off using Haversine distance, displaying exact distance badges (e.g., `0.8 km from pickup · 1.2 km from drop`).

### 🔒 Privacy-First Mutual Consent
- **Zero PII Leakage in Search:** `GET /trips/search` never includes phone numbers or email addresses in the database `select` projection—only first name, route, distance, and departure time.
- **Guarded Contact Reveal:** Phone numbers are unlocked via `GET /connections/:id/contact` **only** after the trip owner explicitly accepts a connection request, verified on every request against the two participating user IDs.

### 🛡️ Production-Grade Security & Concurrency
- **Cookie-Only Session Auth:** Short-lived JWT access tokens (`15m`) + Redis-backed opaque refresh tokens (`2d`) delivered exclusively via `httpOnly`, `sameSite`, `secure` cookies.
- **Atomic Token Rotation (`GETDEL`):** Refresh tokens rotate on every use via Redis's atomic `GETDEL`, neutralizing replay attacks immediately.
- **Atomic Lua Rate Limiting & OTP Guards:** Sliding-window rate limiters and OTP issue/verify state machines run as single-round-trip Redis Lua scripts, eliminating TOCTOU race conditions.
- **Race-Safe State Transitions:** Accepting/declining connections and marking trips `done` push state preconditions directly into SQL `WHERE` clauses (`UPDATE ... WHERE id = $1 AND status = 'active'`).

### ⚙️ Resilient Background Jobs (BullMQ)
- **Dual-Provider Email Failover:** Transactional OTP emails try **Resend** first and automatically fail over to **Brevo** on any quota or network error.
- **Automated Nightly Maintenance:** Repeatable BullMQ jobs automatically flip past-due active trips to `expired` and purge unverified accounts older than 24 hours.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Client ["Frontend (React 19 + Vite 8 + Tailwind 4)"]
        UI["Pages & shadcn/ui"]
        Map["Leaflet Map & OSM Geocoder"]
    end

    subgraph Server ["Backend API (Node.js + Express 5 + TypeScript)"]
        Routes["Routes & Auth Middleware"]
        Controllers["Controllers & Zod Schemas"]
        Services["Services (OTP, JWT, RateLimit, Haversine)"]
    end

    subgraph Data ["Data & Queue Layer"]
        PG[("PostgreSQL 16 (Prisma)")]
        Redis[("Redis 7 (Upstash / Local)")]
        Queue[["BullMQ Queues"]]
    end

    subgraph Worker ["Background Worker Process"]
        BullWorker["BullMQ Workers (OTP / Expiry / Cleanup)"]
        Email["Resend Primary → Brevo Fallback"]
    end

    UI <-->|"HTTPS + httpOnly Cookies"| Routes
    Map <-->|"Nominatim / Photon API"| UI
    Routes --> Controllers --> Services
    Controllers <--> PG
    Services <--> Redis
    Controllers -->|"Enqueue OTP"| Queue
    Queue --> BullWorker
    BullWorker --> Email
    BullWorker <--> PG
```

### End-to-End Ride Matching Flow
1. **Register & Verify:** Sign up with your college email → verify 6-digit HMAC-hashed OTP → log in.
2. **Post or Search:** Pick or pin your **From** and **To** locations on the map and select a departure time (up to **7 days** ahead).
3. **Discover Matches:** View trips from your college departing within **±3 hours** and within your selected **map radius (`2 km` / `5 km` / `10 km`)**, sorted by closest combined distance and time.
4. **Connect & Coordinate:** Send a connection request → once the trip owner clicks **Accept**, both students can click **Reveal contact** to view each other's phone number and coordinate the cab.

---

## 🛠️ Tech Stack

### Backend
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Runtime & Framework** | Node.js ≥ 20, Express 5, TypeScript | Strict-typed REST API |
| **Database & ORM** | PostgreSQL 16, Prisma 7 (`@prisma/adapter-pg`) | Relational persistence, cascade relations, composite indexing |
| **Cache, Sessions & Locks** | Redis 7 (`ioredis`) | Refresh token store, atomic Lua rate limiting, OTP state |
| **Job Queue** | BullMQ | Async OTP email delivery & nightly cleanup cron workers |
| **Email Delivery** | Resend SDK + Brevo HTTP API | Automatic primary → backup transactional email failover |
| **Security & Validation** | Zod v4, `bcryptjs`, `jsonwebtoken`, `helmet` | Request schema validation, password hashing, JWT signing |
| **Testing** | Vitest, Supertest | Full-stack integration testing against real Postgres & Redis |

### Frontend
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework & Build** | React 19, TypeScript, Vite 8 | SPA with route-level code splitting & lazy loading |
| **Styling & Design System** | Tailwind CSS 4, shadcn/ui (`@base-ui/react`) | *"Campus Momentum"* custom theme (`navy`, `transit`, `platform`) |
| **Maps & Geocoding** | Leaflet, OpenStreetMap (Nominatim + Photon) | Zero-key place autocomplete, draggable map pin & reverse geocoding |
| **Routing & HTTP** | React Router v7, Axios | Protected routes, automatic 401 token refresh interceptor |
| **Typography & Icons** | Manrope, IBM Plex Mono, Lucide React, Sonner | Editorial headings, tabular timestamps, toast notifications |

---

## 📁 Project Structure

```text
unicab/
├── backend/
│   ├── prisma/
│   │   ├── migrations/              # SQL migration history (users, trips, connections, coordinates)
│   │   └── schema.prisma            # Prisma data model & composite indexes
│   ├── src/
│   │   ├── config/                  # Zod-validated environment configuration (env.ts)
│   │   ├── controllers/             # Request handlers (auth, trip, connection)
│   │   ├── jobs/                    # BullMQ queues & workers (email, tripExpiry, userCleanup)
│   │   ├── lib/                     # Prisma, Redis & BullMQ connection singletons
│   │   ├── middleware/              # Cookie JWT authentication middleware
│   │   ├── routes/                  # Express route definitions (/auth, /trips, /connections)
│   │   ├── schemas/                 # Zod request schemas & Haversine distance helpers
│   │   ├── services/                # OTP Lua scripts, password hashing, rate limiting, tokens
│   │   ├── app.ts                   # Express app setup (CORS, Helmet, cookies, routes)
│   │   ├── server.ts                # API HTTP server entry point
│   │   └── worker.ts                # Standalone BullMQ worker process entry point
│   ├── tests/                       # 83+ Vitest + Supertest integration & unit tests
│   └── docker-compose.yml           # Local PostgreSQL 16 + Redis 7 containers
│
├── frontend/
│   ├── src/
│   │   ├── api/                     # Axios client (auto-refresh) + resource modules (auth, trips, connections, locations)
│   │   ├── components/
│   │   │   ├── layout/              # AppLayout, Navbar, Footer, ProtectedRoute
│   │   │   ├── ui/                  # shadcn/ui primitives (Dialog, Calendar, Popover, Tabs, OtpInput, etc.)
│   │   │   ├── auth-layout.tsx      # Split navy panel shell for authentication screens
│   │   │   ├── location-picker.tsx  # Place autocomplete + interactive Leaflet map pin modal
│   │   │   ├── password-strength.tsx
│   │   │   └── trip-stub.tsx        # Ticket-style trip & connection card component
│   │   ├── hooks/                   # AuthProvider context & useAuth() hook
│   │   ├── lib/                     # Date/time slot builders, async helpers, class utilities
│   │   ├── pages/                   # Home, Login, Register, ForgotPassword, TripsSearch, Connections, Profile, FAQ, Legal
│   │   └── router/                  # Public & protected route configuration
│   └── index.html
│
└── docs/
    ├── ARCHITECTURE.md              # Deep-dive architecture, data model & security decisions
    └── WORKFLOW.md                  # End-to-end user & system workflows
```

---

## 🔌 API Reference

### Authentication (`/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/auth/register` | — | Register with college email, password, phone, and first name |
| `POST` | `/auth/verify` | — | Verify 6-digit registration OTP |
| `POST` | `/auth/resend` | — | Resend registration OTP (60s cooldown) |
| `POST` | `/auth/login` | — | Authenticate and set `access_token` + `refresh_token` cookies |
| `POST` | `/auth/forgot-password` | — | Request a password-reset OTP via email |
| `POST` | `/auth/reset-password` | — | Verify reset OTP, update password, and revoke active sessions |
| `POST` | `/auth/refresh` | Cookie | Atomically rotate refresh token and issue new cookies |
| `POST` | `/auth/logout` | Cookie | Revoke refresh token in Redis and clear auth cookies |
| `GET` | `/auth/me` | ✓ | Return current authenticated user (`id`, `email`, `firstName`, `phone`) |
| `PATCH` | `/auth/profile` | ✓ | Update authenticated user's `firstName` and/or `phone` |
| `POST` | `/auth/change-password` | ✓ | Verify `currentPassword`, set `newPassword`, and rotate session |

### Trips (`/trips`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/trips` | ✓ | Create a trip (`fromLocation`, `toLocation`, optional `fromLat`/`fromLng`/`toLat`/`toLng`, `travelAt`) |
| `GET` | `/trips/search` | ✓ | Search active trips from the same college within `±3h` and `radiusKm` (`2`–`50` km) |
| `GET` | `/trips/mine` | ✓ | List all trips posted by the current user |
| `PATCH` | `/trips/:id/done` | ✓ | Mark own active trip as `done` |

### Connections (`/connections`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/connections` | ✓ | Send a connection request on a same-college active trip |
| `PATCH` | `/connections/:id` | ✓ | Trip owner accepts or declines a pending request (`accepted` \| `declined`) |
| `GET` | `/connections/incoming` | ✓ | List pending requests on trips owned by the current user |
| `GET` | `/connections/outgoing` | ✓ | List connection requests sent by the current user |
| `GET` | `/connections/:id/contact` | ✓ | Reveal counterpart's `firstName` and `phone` (`accepted` connections only) |

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** `>= 20`
- **Docker & Docker Compose** (for local PostgreSQL and Redis)

### 1. Clone & Start Infrastructure
```bash
git clone <your-repo-url> unicab
cd unicab/backend

# Start PostgreSQL (port 5433) and Redis (port 6900)
docker compose up -d
```

### 2. Configure & Run Backend
```bash
cd backend
npm install

# Copy example environment file
cp .env.example .env

# Generate Prisma client & apply migrations
npm run prisma:generate
npm run prisma:deploy

# Start the API server (http://localhost:4000)
npm run dev

# In a separate terminal, start the BullMQ background worker
npm run worker
```

### 3. Configure & Run Frontend
```bash
cd frontend
npm install

cp .env.example .env

# Start Vite dev server (http://localhost:5173)
npm run dev
```

---

## 🔐 Environment Variables

### Backend (`backend/.env`)
| Variable | Default / Example | Description |
| :--- | :--- | :--- |
| `PORT` | `4000` | Express server port |
| `DATABASE_URL` | `postgresql://unicab:unicab@localhost:5433/unicab?schema=public` | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6900` | Redis connection string |
| `JWT_SECRET` | *(32+ char secret)* | Secret key for signing 15-minute access JWTs |
| `OTP_SECRET` | *(32+ char secret)* | Secret key for HMAC-SHA256 OTP hashing |
| `COLLEGE_EMAIL_DOMAIN` | `edu,edu.in,ac.in` | Comma-separated allowed academic suffixes or specific college domains |
| `RESEND_API_KEY` | `re_...` | Primary transactional email provider API key |
| `BREVO_API_KEY` | `xkeysib-...` | Automatic fallback email provider API key |
| `EMAIL_FROM_ADDRESS` | `support.unicab.app@gmail.com` | Sender email address for OTP emails |
| `EMAIL_FROM_NAME` | `UniCab` | Sender display name |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed frontend origin for credentialed requests |

### Frontend (`frontend/.env`)
| Variable | Default / Example | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:4000` | Backend API base URL |
| `VITE_COLLEGE_EMAIL_DOMAIN` | `edu, .ac.in, .edu.in` | Displayed hint on the registration form |

---

## 🧪 Testing

The backend test suite (**85 Vitest + Supertest tests across 12 suites**) runs against real PostgreSQL and Redis instances (`unicab_test` database and Redis DB index `1`) rather than mocks, verifying database constraints, race conditions, rate limits, coordinate Haversine matching, and per-college isolation.

```bash
cd backend

# Ensure Postgres & Redis containers are up
npm run test:db:up

# Apply migrations to test DB and run all suites
npm test

# Watch mode
npm run test:watch
```

---

## 📚 Documentation

- **[Architecture & Design Decisions](docs/ARCHITECTURE.md)** — Data modeling, concurrency/TOCTOU fixes, security posture, and infrastructure choices.
- **[Application Workflow](docs/WORKFLOW.md)** — Step-by-step lifecycle for registration, trip posting, Haversine radius matching, connections, and background jobs.

---

## 📄 License

Distributed under the **ISC License**. See [LICENSE](LICENSE) for details.
