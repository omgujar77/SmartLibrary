from rest_framework import serializers

from .models import Notification, NotificationPreference


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id",
            "title",
            "message",
            "notification_type",
            "related_url",
            "is_read",
            "read_at",
            "created_at",
        ]
        read_only_fields = fields


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = [
            "email_notifications_enabled",
            "in_app_notifications_enabled",
            "due_date_reminders_enabled",
            "overdue_reminders_enabled",
            "reservation_notifications_enabled",
            "fine_payment_notifications_enabled",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]
