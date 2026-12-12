
from django.contrib import admin

from .models import Fine, FinePayment


@admin.register(Fine)
class FineAdmin(admin.ModelAdmin):

    list_display = (
        "student",
        "loan",
        "amount",
        "paid_amount",
        "status",
        "issued_at",
    )

    list_filter = ("status", "issued_at")

    search_fields = (
        "student__username",
        "loan__book_copy__book__title",
    )


@admin.register(FinePayment)
class FinePaymentAdmin(admin.ModelAdmin):

    list_display = (
        "fine",
        "amount",
        "payment_method",
        "received_by",
        "payment_date",
    )

    list_filter = ("payment_method", "payment_date")
