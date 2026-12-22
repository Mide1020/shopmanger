# ShopManager

A full-stack retail & e-commerce management platform featuring a **FastAPI** REST API and a **React 19** admin dashboard. Built to manage the entire store lifecycle—catalog & image galleries, inventory alerts, POS order processing, customer CRM, automated PDF invoicing, and real-time analytics.

> **Live Demo:** `[Add Vercel URL]` · **API Docs:** `[Add Render/Railway URL]/docs` · **Demo Admin:** `[email / password]`

---

## Screenshots

> Capture screenshots of your running dashboard and place them in `docs/screenshots/`, then uncomment the links below.

<!--
![Executive Dashboard](docs/screenshots/dashboard.png)
![Dark Mode & POS Order Builder](docs/screenshots/orders-pos.png)
![Products & Inventory Alerts](docs/screenshots/products.png)
-->

---

## Features

### Backend (FastAPI + PostgreSQL)
- **Authentication & RBAC:** JWT access & refresh tokens with role separation (`admin` vs. `customer`) and email verification flow.
- **Products & Image Galleries:** Full CRUD with pagination, search, category filtering, and multi-image support.
- **Inventory & Low-Stock Alerts:** Threshold-based low-stock detection and atomic stock adjustments.
- **Safe Order Processing:** Row-level locking (`SELECT ... FOR UPDATE`) to prevent stock race conditions under concurrent orders.
- **Customer CRM:** Contact profiles, tags, notes, and delete protection for customers with purchase history.
- **Automated PDF Invoicing:** Unique invoice numbering and streamed PDF receipt downloads via ReportLab.
- **Analytics Endpoints:** Lifetime, daily, and weekly revenue, order status breakdown, customer counts, and top-selling products.
- **Caching & Resilience:** Redis response caching with automatic fallback to in-memory cache, plus SlowAPI rate limiting.
- **Testing & CI:** Pytest suite (including concurrency tests) running in GitHub Actions against PostgreSQL and Redis.

### Frontend (React 19 + Vite)
- **Protected Admin Portal:** Auth context with JWT verification, role guard, automatic `401` logout redirect, and responsive sidebar layout.
- **Executive Dashboard:** Date-range spotlight filter (*All Time*, *Today*, *Last 7 Days*, *This Month*), revenue KPIs, order breakdown, and top-selling leaderboard.
- **Product Catalog:** Thumbnail previews, add/edit modal, category filter, search, and multi-photo gallery manager.
- **POS & Orders:** Cart builder with stock validation, barcode/SKU quick-scan input, live status toggles, and printable order receipts.
- **Customer Lifetime Value (LTV):** Total spend, order count, average order value, and full purchase history modal per customer.
- **CSV / Excel Exports:** One-click exports across Dashboard, Products, Orders, Customers, and Invoices.
- **Light & Dark Mode:** Persistent theme switcher respecting system preference.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy, Alembic, Pydantic v2, ReportLab, SlowAPI |
| **Database & Cache** | PostgreSQL, Redis *(optional fallback to in-memory)* |
| **Frontend** | React 19, Vite, React Router v7, Axios, custom CSS design tokens |
| **Testing & DevOps** | Pytest, Docker, Docker Compose, GitHub Actions CI |

---

## Project Structure

```text
shopmanager/
├── app/
│   ├── crud/          # Database operations & row-level locking
│   ├── models/        # SQLAlchemy ORM models
│   ├── routes/        # Versioned FastAPI routers (/api/v1)
│   ├── schemas/       # Pydantic request/response schemas
│   ├── services/      # Business logic & PDF generation
│   └── utils/         # Auth, hashing, rate limiting
├── alembic/           # Database migrations
├── frontend/          # React 19 + Vite admin dashboard
├── scripts/           # DB seeding & migration helpers
├── tests/             # Pytest suite (auth, CRUD, concurrency)
├── Dockerfile
└── docker-compose.yml
```

---

## Local Setup

### 1. Backend
```bash
# Clone the repo and install dependencies
git clone https://github.com/Mide1020/shopmanager.git
cd shopmanager
python -m venv venv
venv\Scripts\activate      # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env       # Update DATABASE_URL and SECRET_KEY

# Run migrations and seed sample data
alembic upgrade head
python scripts/seed_db.py  # Creates sample products, customer & admin account

# Start the API server
uvicorn app.main:app --reload
```
API runs at `http://127.0.0.1:8000` (interactive docs at `/docs`).

### 2. Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Dashboard runs at `http://127.0.0.1:5173` (Vite proxies `/api` requests to the backend).

Default seeded admin login:
- **Email:** `admin@shopmanager.com`
- **Password:** `admin1234`

*(Or create a custom admin with `python seed_admin.py --email you@example.com --password yourpass --name "Admin"`.)*

### 3. Docker (Backend + DB + Redis)
```bash
docker compose up --build
```

---

## Running Tests

```bash
# Backend test suite
pytest -v

# Frontend lint & production build
cd frontend
npm run lint
npm run build
```

---

## Deployment Notes

- **Backend (Render / Railway / Fly.io):** Deploy from the root `Dockerfile`, attach a managed PostgreSQL database, and set `DATABASE_URL`, `SECRET_KEY`, `ALGORITHM=HS256`, and `ALLOWED_ORIGINS=https://your-frontend-domain`.
- **Frontend (Vercel / Netlify):** Set the root directory to `frontend`, build command to `npm run build`, output directory to `dist`, and environment variable `VITE_API_URL=https://your-backend-domain/api/v1`. SPA routing is configured in `frontend/vercel.json`.
