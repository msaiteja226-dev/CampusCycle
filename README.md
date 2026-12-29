# CampusCycle — Student Reuse & Exchange Backend

REST API backend for **CampusCycle**, a verified college community platform for selling, exchanging, and donating second-hand student items with atomic reservations, handover confirmations, streamed image/CSV handling, and role-based moderation.

## Live Deployment

- **Frontend URL:** https://campuscycle-frontend-iogm.onrender.com
- **Backend Base URL:** https://campuscycle-e1ej.onrender.com
- **Health Check:** https://campuscycle-e1ej.onrender.com/api/health

## Tech Stack

- **Runtime & Framework:** Node.js, Express
- **Database:** MongoDB Atlas (replica set) with Mongoose
- **Security & Auth:** `bcryptjs`, `jsonwebtoken`, `express-rate-limit`, `cors`, `dotenv`
- **Email & Files:** `nodemailer` (console fallback when SMTP is unconfigured), `multer`, `fs` / `stream`
- **Testing:** Node.js built-in test runner (`node --test`), `supertest`, `mongodb-memory-server`

---

## Project Structure

```text
Backend_Project/
├── server.js
├── config/db.js
├── models/          # User, Listing, Request, Transaction, Report
├── controllers/     # Auth, User, Listing, Request, Transaction, Report, Admin
├── routes/          # Express route definitions
├── middleware/      # Auth, validation, upload, rateLimiter, errorHandler
├── utils/           # Email, tokens, fileValidation, csvExport, queryHelpers
├── scripts/         # seedAdmin.js
├── uploads/         # Local dev image storage
├── tests/           # Automated test suite
├── postman/         # CampusCycle.postman_collection.json
├── .env.example
├── .gitignore
├── README.md
└── TEST_RESULTS.md
```

---

## Setup & Running

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   Copy `.env.example` to `.env` and fill in your values (never commit `.env`):
   - `MONGO_URI`: MongoDB Atlas connection string (replica set required for transactions)
   - `JWT_SECRET`: long random secret
   - `ALLOWED_EMAIL_DOMAIN`: college domain (e.g., `aurora.edu.in`)
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: initial admin credentials
   - `SMTP_*`: optional; when omitted, verification links print to the server console

3. **Seed the initial admin user:**
   ```bash
   npm run seed:admin
   ```

4. **Start the server:**
   ```bash
   npm run dev     # development with nodemon
   npm start       # production
   ```

5. **Run automated tests:**
   ```bash
   npm test
   ```
   By default, tests spin up an isolated single-node replica set via `mongodb-memory-server`. To run against an external replica set test DB, set `MONGO_TEST_URI`.

---

## React Frontend (`frontend/`)

A Vite + React frontend is included in `frontend/`:

1. **Install frontend dependencies:**
   ```bash
   cd frontend
   npm install
   ```
2. **Start the React dev server** (proxies `/api` to `http://localhost:3000`):
   ```bash
   npm run dev
   ```
3. **Production build:**
   ```bash
   npm run build
   ```
   For separate frontend hosting (e.g., Render Static Site or Vercel), set `VITE_API_URL=https://campuscycle-e1ej.onrender.com` and add the frontend URL to `CORS_ORIGIN` on the backend.

---

## API Endpoints

All responses follow `{ "success": boolean, "message": string, "data"?: object }`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register `student` with college domain check |
| `POST` | `/api/auth/verify-email` | Public | Single-use hashed token verification |
| `POST` | `/api/auth/resend-verification` | Public (rate limited) | Rotate and resend verification link |
| `POST` | `/api/auth/login` | Public (rate limited) | Authenticate and issue JWT |
| `GET` | `/api/users/me` | Authenticated | Get own profile |
| `PUT` | `/api/users/me` | Authenticated | Update allowlisted profile fields (`name`, `department`, `year`) |
| `GET` | `/api/listings` | Verified users | Search, filter, sort (allowlisted), paginate available items |
| `GET` | `/api/listings/:id` | Verified users | Get listing details (respects moderation/owner visibility) |
| `POST` | `/api/listings` | Verified student | Create sale, exchange, or donation listing |
| `PUT` | `/api/listings/:id` | Verified owner | Update available listing |
| `DELETE` | `/api/listings/:id` | Verified owner | Delete available listing |
| `POST` | `/api/listings/:id/images` | Verified owner | Upload JPEG/PNG/WebP images (magic-byte verified) |
| `GET` | `/api/listings/:id/images/:imageId` | Verified users | Stream listing image from disk |
| `POST` | `/api/listings/:id/requests` | Verified non-owner | Submit request (blocks duplicate pending requests) |
| `GET` | `/api/requests` | Verified users | List own incoming and outgoing requests |
| `PATCH` | `/api/requests/:id/status` | Participants | Transactional `accepted`, `rejected`, or `cancelled` |
| `POST` | `/api/requests/:id/confirm` | Participants | Record handover confirmation; creates `Transaction` when both confirm |
| `GET` | `/api/transactions` | Verified / Admin | Own history (or all history for admin) |
| `GET` | `/api/transactions/export` | Verified users | Streamed CSV export with formula-injection neutralization |
| `POST` | `/api/reports` | Verified student | Report a listing |
| `GET` | `/api/admin/reports` | Admin / Moderator | List moderation reports |
| `PATCH` | `/api/admin/reports/:id` | Admin / Moderator | Review/resolve/dismiss report |
| `PATCH` | `/api/admin/listings/:id/hide` | Admin / Moderator | Hide listing (`hiddenByModeration: true`) |
| `PATCH` | `/api/admin/users/:id/status` | Admin / Moderator | Suspend/activate users (moderators: students only) |
| `PATCH` | `/api/admin/users/:id/role` | Admin only | Change user role |
