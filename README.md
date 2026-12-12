# Smart Library Management System

A full-stack role-based library management platform built with **Django REST Framework**, **PostgreSQL**, **Celery & Redis**, and **React + Vite + Tailwind CSS**.

---

## 1. Project Overview

Smart Library Management System digitizes catalog management, physical copy tracking, book circulation, FIFO reservations, overdue fine calculation and payment tracking, in-app and email notifications, background reminders, role-based analytics dashboards, and CSV/Excel/PDF reporting.

---

## 2. Main Features

- **Authentication & Role-Based Access Control (RBAC)**: JWT authentication (`SimpleJWT`) with access/refresh token rotation and blacklisting.
- **User Management**: Student self-registration, librarian onboarding (`SUPER_ADMIN`), user search/filtering, profile management, and account activation/deactivation.
- **Book & Physical Copy Management**: Categories, authors, publishers, books, Cloudinary book-cover uploads, and copy-level status tracking (`AVAILABLE`, `ISSUED`, `DAMAGED`, `LOST`, `MAINTENANCE`).
- **Book Circulation**: Book issue, return, renewal, borrowing-limit enforcement, and overdue tracking.
- **Reservations**: FIFO waiting queue per book, automatic copy assignment (`READY`), configurable hold expiry, and cancellation.
- **Fines & Payments**: Automatic overdue fine calculation, partial/full payment recording, and Super Admin waivers.
- **Notifications**: In-app notifications, unread badge/dropdown, user notification preferences, and email delivery.
- **Background Processing**: Celery + Redis scheduled tasks for due-date reminders, overdue alerts, reservation expiry, fine reminders, and notification cleanup.
- **Role-Based Dashboards & Analytics**: Tailored views and Recharts analytics for Super Admin, Librarian, and Student roles.
- **Reports & Exports**: Live paginated previews and downloadable **CSV**, **Excel (`.xlsx`)**, and **PDF** exports across 10 report types.

---

## 3. User Roles

| Role | Access Scope |
| --- | --- |
| `SUPER_ADMIN` | Full system access: user/librarian management, books/copies, circulation, reservations, fines & waivers, all 10 reports, Super Admin dashboard, and profile editing. |
| `LIBRARIAN` | Library operations: books/copies, circulation, reservations, fine payments, 9 reports (excludes `librarians/`), and Librarian dashboard. |
| `STUDENT` | Self-service portal: catalog browsing, personal reservations, personal fines, notifications/preferences, 5 personal reports, Student dashboard, and read-only profile. |

---

## 4. Technology Stack

### Backend
- Python, Django 5.2, Django REST Framework
- `djangorestframework-simplejwt` (JWT with token blacklist)
- PostgreSQL (`psycopg`)
- Celery + Redis + `django-environ` + `django-cors-headers`
- Cloudinary (`cloudinary`, `django-cloudinary-storage`, `pillow`)
- `openpyxl` (Excel exports), `reportlab` (PDF exports)

### Frontend
- React 19, Vite 8, Tailwind CSS v4
- React Router DOM 7, Axios
- React Hook Form, Zod, `@hookform/resolvers`
- Recharts, Lucide React, React Hot Toast, Day.js

---

## 5. Project Structure

```text
SmartLibrary/
├── backend/
│   ├── config/              # Django settings, URLs, Celery app, WSGI/ASGI
│   ├── apps/
│   │   ├── accounts/        # Auth, JWT, users, roles, profiles
│   │   ├── books/           # Categories, authors, publishers, books, copies, covers
│   │   ├── circulation/     # Issue, return, renew, overdue tracking
│   │   ├── reservations/    # FIFO reservation queue & expiry
│   │   ├── fines/           # Fines, payments, waivers
│   │   ├── notifications/   # In-app notifications, emails, preferences, tasks
│   │   ├── dashboard/       # Role dashboards & analytics
│   │   └── reports/         # JSON previews & CSV/Excel/PDF exporters
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # Shared UI primitives & layout (Sidebar, Topbar, AppLayout)
│   │   ├── contexts/        # AuthContext
│   │   ├── features/        # Feature modules (auth, dashboard, books, users, circulation, reservations, fines, notifications, reports, profile)
│   │   ├── pages/           # Global error pages (404, Unauthorized)
│   │   ├── routes/          # AppRoutes & ProtectedRoute
│   │   ├── services/        # Axios API client & interceptors
│   │   └── utils/           # Date & token storage helpers
│   ├── package.json
│   └── .env.example
└── README.md
```

---

## 6. Prerequisites

- **Python** 3.11+
- **Node.js** 18+ and **npm**
- **PostgreSQL** 14+
- **Redis** 6+ (required for Celery worker and Beat background tasks)

---

## 7. Backend Setup

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` with your local PostgreSQL, Redis, email, and Cloudinary settings.

---

## 8. Frontend Setup

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

Ensure `frontend/.env` sets `VITE_API_BASE_URL` (for local development: `http://127.0.0.1:8000`).

---

## 9. PostgreSQL Configuration

Create the database and user referenced in `backend/.env` (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`). Example SQL:

```sql
CREATE DATABASE smartlibrary_db;
CREATE USER smartlibrary_user WITH PASSWORD 'change_this_password';
ALTER ROLE smartlibrary_user SET client_encoding TO 'utf8';
ALTER ROLE smartlibrary_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE smartlibrary_user SET timezone TO 'Asia/Kolkata';
GRANT ALL PRIVILEGES ON DATABASE smartlibrary_db TO smartlibrary_user;
```

---

## 10. Redis Configuration

Start Redis locally before launching Celery workers:

```powershell
redis-server
```

Configure `REDIS_URL`, `CELERY_BROKER_URL`, and `CELERY_RESULT_BACKEND` in `backend/.env` (default: `redis://127.0.0.1:6379/0`).

---

## 11. Environment Variables

Never commit real `.env` files. Reference templates:
- Backend: `backend/.env.example` (`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `DB_*`, `EMAIL_*`, `REDIS_URL`, `CELERY_*`, `CLOUDINARY_*`)
- Frontend: `frontend/.env.example` (`VITE_API_BASE_URL`)

---

## 12. Database Migrations & Superuser

```powershell
cd backend
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py createsuperuser
```

---

## 13. Running the Development Servers

1. **Django API** (`http://127.0.0.1:8000`):
   ```powershell
   cd backend
   .\venv\Scripts\python.exe manage.py runserver
   ```
2. **React Frontend** (`http://localhost:5173`):
   ```powershell
   cd frontend
   npm run dev
   ```

---

## 14. Running Celery Worker and Beat

In separate terminals with `backend\venv` activated:

```powershell
cd backend
.\venv\Scripts\celery.exe -A config worker --pool=solo --loglevel=info
```

```powershell
cd backend
.\venv\Scripts\celery.exe -A config beat --loglevel=info
```

---

## 15. Testing Instructions

### Backend
```powershell
cd backend
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\venv\Scripts\python.exe manage.py test apps
```

### Frontend
```powershell
cd frontend
npx eslint src
npm run build
```

---

## 16. Production Build

### Frontend
```powershell
cd frontend
# Set VITE_API_BASE_URL to your production API origin before building
npm run build
```
Serve `frontend/dist/` with SPA fallback routing (`index.html` for unknown client-side routes such as `/app/dashboard`).

### Backend
```powershell
cd backend
.\venv\Scripts\python.exe manage.py migrate --noinput
.\venv\Scripts\python.exe manage.py collectstatic --noinput
```

---

## 17. Deployment Requirements

- **Required Services**:
  - **PostgreSQL** database
  - **Redis** broker/backend
  - **Django WSGI/ASGI server** (e.g., Gunicorn / Uvicorn behind Nginx or a reverse proxy terminating HTTPS)
  - **Celery Worker** and **Celery Beat** processes
  - **Cloudinary** account (for book-cover uploads)
  - **SMTP email provider** (for email notifications; defaults to console backend in local dev)
- **Production Security Checklist**:
  - Set `DJANGO_DEBUG=False` and a strong unique `DJANGO_SECRET_KEY`
  - Configure `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` for your production domains
  - Serve over HTTPS (`SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, and `SECURE_HSTS_SECONDS` are enabled automatically when `DJANGO_DEBUG=False`)
  - Set `VITE_API_BASE_URL` in the frontend build environment to the production HTTPS API URL
#   S m a r t L i b r a r y  
 