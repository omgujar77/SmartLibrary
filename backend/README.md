# Smart Library Management System — Backend

Django + Django REST Framework + PostgreSQL + Celery/Redis backend for the Smart Library Management System.

## 1. Setup

```powershell
python -m venv backend\venv
.\backend\venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
```

Copy `backend\.env.example` to `backend\.env` and configure your values (database, secret key, email, Redis, Cloudinary).

## 2. Database & Migrations

```powershell
cd backend
python manage.py check
python manage.py migrate
python manage.py createsuperuser
```

## 3. Running Server, Redis & Celery (Windows PowerShell)

Use separate terminals with the virtual environment activated:

1. **Django API Server**:
   ```powershell
   python manage.py runserver
   ```
2. **Redis**:
   ```powershell
   redis-server
   ```
3. **Celery Worker**:
   ```powershell
   celery -A config worker --pool=solo --loglevel=info
   ```
4. **Celery Beat**:
   ```powershell
   celery -A config beat --loglevel=info
   ```

## 4. Authentication & Roles

- JWT authentication via `POST /api/auth/login/` and `POST /api/auth/refresh/` (with refresh token rotation and blacklisting).
- Roles: `SUPER_ADMIN`, `LIBRARIAN`, `STUDENT`.

## 5. API Endpoint Groups

- `/api/health/` — Health check
- `/api/auth/` — Login, refresh, profile (`/me/`), registration, user management
- `/api/books/` — Categories, authors, publishers, books, physical copies, cover management (`/<book_id>/cover/`)
- `/api/circulation/` — Issue, return, renew, overdue list & summary
- `/api/reservations/` — Create, list, my reservations, detail, cancel, summary
- `/api/fines/` — List, detail, payments, waive, my fine history, summary
- `/api/notifications/` — My notifications, detail/delete, unread count, mark read, mark all read, preferences, summary
- `/api/dashboard/` — Role dashboards (`/super-admin/`, `/librarian/`, `/student/`) and analytics (`/analytics/*`)
- `/api/reports/` — Downloadable reports (`?format=json|csv|excel|pdf`) for books, book-copies, students, librarians, circulation, overdue, reservations, fines, fine-payments, and activity

## 6. Testing

```powershell
cd backend
python manage.py check
python manage.py test
```

## 7. Production Security Checklist

- Set `DJANGO_DEBUG=False` and a strong random `DJANGO_SECRET_KEY` in `.env`.
- Configure `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` explicitly.
- Serve behind HTTPS so `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, and HSTS headers apply automatically.
- Set SMTP credentials (`EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`) and Cloudinary credentials (`CLOUDINARY_*`) via `.env`.
- Never commit `.env`.
