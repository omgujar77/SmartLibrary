
from django.contrib import admin

from .models import Notification, ActivityLog, NotificationPreference


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):

    list_display = (
        "recipient",
        "title",
        "notification_type",
        "is_read",
        "created_at",
    )

    list_filter = (
        "notification_type",
        "is_read",
    )

    search_fields = (
        "recipient__username",
        "title",
        "message",
    )


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):

    list_display = (
        "actor",
        "action",
        "entity_type",
        "entity_id",
        "created_at",
    )

    list_filter = ("action", "created_at")

    search_fields = (
        "actor__username",
        "description",
        "entity_type",
        "entity_id",
    )

    readonly_fields = (
        "actor",
        "action",
        "description",
        "entity_type",
        "entity_id",
        "ip_address",
        "metadata",
        "created_at",
    )


@admin.register(NotificationPreference)
class NotificationPreferenceAdmin(admin.ModelAdmin):

    list_display = (
        "user",
        "email_notifications_enabled",
        "in_app_notifications_enabled",
        "due_date_reminders_enabled",
        "overdue_reminders_enabled",
        "reservation_notifications_enabled",
        "fine_payment_notifications_enabled",
    )
    search_fields = ("user__username", "user__email")
