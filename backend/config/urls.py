from django.contrib import admin
from django.urls import path, include

from config.views import health_check


urlpatterns = [
    path("admin/", admin.site.urls),

    path("api/health/", health_check, name="health-check"),

    path("api/auth/", include("apps.accounts.urls")),
    path("api/books/", include("apps.books.urls")),
    path("api/circulation/", include("apps.circulation.urls")),
    path("api/reservations/", include("apps.reservations.urls")),
    path("api/fines/", include("apps.fines.urls")),
    path("api/notifications/", include("apps.notifications.urls")),
    path("api/dashboard/", include("apps.dashboard.urls")),
    path("api/reports/", include("apps.reports.urls")),
]