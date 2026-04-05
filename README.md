## Live API
Base URL: https://finance-backend-gray-six.vercel.app

Health Check: https://finance-backend-gray-six.vercel.app/health


# Finance Data Processing and Access Control Backend

A clean, well-structured REST API for a finance dashboard system with role-based access control, financial record management, and aggregated analytics.

---

## Tech Stack

| Layer        | Technology              |
|--------------|-------------------------|
| Runtime      | Node.js                 |
| Framework    | Express.js              |
| Database     | MongoDB with Mongoose   |
| Auth         | JWT (JSON Web Tokens)   |
| Validation   | express-validator       |
| Rate Limiting| express-rate-limit      |
| Testing      | Jest + Supertest        |

---

## Project Structure

```
finance-backend/
├── src/
│   ├── app.js                  # Express app setup, middleware, routes
│   ├── config/
│   │   └── db.js               # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js   # Register, login, profile
│   │   ├── userController.js   # Admin user management
│   │   ├── recordController.js # Financial record CRUD
│   │   └── dashboardController.js # Aggregated analytics
│   ├── middleware/
│   │   ├── auth.js             # JWT verification
│   │   ├── roles.js            # Role-based access control
│   │   └── rateLimiter.js      # Request rate limiting
│   ├── models/
│   │   ├── User.js             # User schema with roles
│   │   └── FinancialRecord.js  # Financial record schema
│   ├── routes/
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── records.js
│   │   └── dashboard.js
│   ├── utils/
│   │   └── response.js         # Standardised response helpers
│   └── validators/
│       └── index.js            # express-validator rule sets
├── tests/
│   ├── auth.test.js            # Auth integration tests
│   └── records.test.js         # Records + dashboard tests
├── server.js                   # Entry point
├── .env.example
└── README.md
```

---

## Setup & Running

### 1. Clone and install

```bash
git clone <your-repo-url>
cd finance-backend
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```
PORT=5000
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/finance_db
JWT_SECRET=choose_a_strong_secret
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

### 3. Run the server

```bash
npm run dev     # development (nodemon)
npm start       # production
```

### 4. Run tests

```bash
npm test
```

> Tests use a local MongoDB at `mongodb://127.0.0.1:27017/finance_test`.  
> Make sure MongoDB is running locally, or set `MONGO_URI` to a test Atlas cluster.

---

## Role System

| Role     | Permissions                                                       |
|----------|-------------------------------------------------------------------|
| `viewer`  | View dashboard summary and recent activity only                  |
| `analyst` | View records, category breakdown, monthly trends, recent activity|
| `admin`   | Full access: create/update/delete records + manage users         |

**Bootstrap rule:** The first user to register automatically becomes `admin`. All subsequent registrations default to `viewer`. Admins can promote users via `PATCH /api/users/:id/role`.

---

## API Reference

### Auth

| Method | Endpoint              | Access  | Description             |
|--------|-----------------------|---------|-------------------------|
| POST   | `/api/auth/register`  | Public  | Register new user       |
| POST   | `/api/auth/login`     | Public  | Login and get JWT token |
| GET    | `/api/auth/me`        | Any     | Get current user info   |

**Register body:**
```json
{ "name": "Alice", "email": "alice@example.com", "password": "secret123" }
```

**Login body:**
```json
{ "email": "alice@example.com", "password": "secret123" }
```

**Token usage:** Include in every protected request:
```
Authorization: Bearer <token>
```

---

### Users (Admin only)

| Method | Endpoint                   | Description             |
|--------|----------------------------|-------------------------|
| GET    | `/api/users`               | List all users          |
| GET    | `/api/users/:id`           | Get user by ID          |
| PATCH  | `/api/users/:id/role`      | Update user role        |
| PATCH  | `/api/users/:id/status`    | Toggle active/inactive  |

**Query params for GET /api/users:**
- `page`, `limit` — pagination
- `role` — filter by role (viewer/analyst/admin)
- `isActive` — filter by status (true/false)
- `search` — search by name or email

---

### Financial Records

| Method | Endpoint                    | Access           | Description              |
|--------|-----------------------------|------------------|--------------------------|
| POST   | `/api/records`              | Admin            | Create a record          |
| GET    | `/api/records`              | Analyst, Admin   | List records             |
| GET    | `/api/records/:id`          | Analyst, Admin   | Get record by ID         |
| PUT    | `/api/records/:id`          | Admin            | Update a record          |
| DELETE | `/api/records/:id`          | Admin            | Soft-delete a record     |
| PATCH  | `/api/records/:id/restore`  | Admin            | Restore a deleted record |

**Record body:**
```json
{
  "amount": 5000,
  "type": "income",
  "category": "salary",
  "date": "2026-03-01",
  "description": "March salary"
}
```

**Valid categories:** `salary`, `freelance`, `investment`, `rent`, `food`, `transport`, `utilities`, `entertainment`, `healthcare`, `education`, `other`

**Query params for GET /api/records:**
- `page`, `limit` — pagination (default: page=1, limit=10)
- `type` — filter by `income` or `expense`
- `category` — filter by category name
- `startDate`, `endDate` — ISO date range filter
- `search` — search within description
- `sortBy` — `date`, `amount`, or `createdAt` (default: `date`)
- `sortOrder` — `asc` or `desc` (default: `desc`)

---

### Dashboard

| Method | Endpoint                          | Access                | Description                          |
|--------|-----------------------------------|-----------------------|--------------------------------------|
| GET    | `/api/dashboard/summary`          | Viewer, Analyst, Admin| Total income, expenses, net balance  |
| GET    | `/api/dashboard/recent-activity`  | Viewer, Analyst, Admin| Last N records (default 10, max 50)  |
| GET    | `/api/dashboard/category-breakdown`| Analyst, Admin       | Per-category income/expense totals   |
| GET    | `/api/dashboard/monthly-trends`   | Analyst, Admin        | Month-wise totals for a given year   |

**Query params:**
- `startDate`, `endDate` — filter summary and category breakdown by date
- `limit` — for recent-activity (max 50)
- `year` — for monthly-trends (default: current year)

**Sample summary response:**
```json
{
  "success": true,
  "summary": {
    "totalIncome": 85000,
    "totalExpenses": 32000,
    "netBalance": 53000,
    "incomeCount": 12,
    "expenseCount": 28
  }
}
```

---

## Key Design Decisions

### Soft Delete
Records are never permanently deleted. A `DELETE` request sets `isDeleted: true` and `deletedAt` timestamp. A Mongoose query middleware automatically filters out deleted records on all `find` operations. Admins can restore records via `PATCH /api/records/:id/restore`.

### Access Control
Role authorization is implemented as a composable middleware (`authorize(...roles)`). Routes clearly declare which roles they accept. This keeps business rules visible at the route level rather than buried inside controllers.

### Input Validation
All write endpoints run `express-validator` rules before controllers execute. Validation errors are returned as structured arrays with field-level messages, making frontend integration straightforward.

### Consistent API Responses
All responses follow a uniform shape:
```json
{ "success": true/false, "message": "...", "data": ... }
```
This is enforced via `sendSuccess` and `sendError` utilities in `utils/response.js`.

### Rate Limiting
- Auth routes: 10 requests / 15 minutes (brute-force protection)
- All other API routes: 100 requests / 15 minutes

### Database Indexing
`FinancialRecord` has compound indexes on `type + date`, `category`, and `isDeleted` to keep dashboard aggregation queries fast even with large datasets.

---

## Assumptions Made

1. A single organisation uses this system; no multi-tenancy is required.
2. Financial amounts are stored in a base currency (e.g. INR or USD); currency conversion is out of scope.
3. The first registered user bootstraps the system as admin. This is acceptable for an assessment context; in production, this would be seeded via a script.
4. Soft delete is preferred over hard delete to preserve audit history — a natural choice for financial data.
5. Mongoose's `select: false` on the password field is sufficient for password security in conjunction with bcrypt hashing.

---

## Tradeoffs Considered

| Decision | Chosen Approach | Alternative Considered |
|---|---|---|
| Auth | Stateless JWT | Sessions — more complex, not needed here |
| Database | MongoDB | PostgreSQL — relational fits too, but Mongo is faster to model flexible financial entries |
| Soft delete filter | Mongoose pre-hook | Manual filter in every query — error-prone |
| Role system | Flat enum (3 roles) | Permission bitflags — overkill for this scope |
| Test DB | Local MongoDB | In-memory MongoDB — adds dependency complexity |

---

## Health Check

```
GET /health
→ { "success": true, "message": "Finance Backend is running", "timestamp": "..." }
```
