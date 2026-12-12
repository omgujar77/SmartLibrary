
from django.contrib import admin

from .models import Reservation


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):

    list_display = (
        "student",
        "book",
        "queue_position",
        "status",
        "reserved_at",
        "expires_at",
    )

    list_filter = ("status", "reserved_at")

    search_fields = (
        "student__username",
        "book__title",
    )
