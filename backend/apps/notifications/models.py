
from django.db import models
from django.utils import timezone


class Notification(models.Model):

    class NotificationType(models.TextChoices):
        GENERAL = "GENERAL", "General"
        ACCOUNT = "ACCOUNT", "Account"
        BOOK_ISSUED = "BOOK_ISSUED", "Book Issued"
        BOOK_RETURNED = "BOOK_RETURNED", "Book Returned"
        BOOK_RENEWED = "BOOK_RENEWED", "Book Renewed"
        BOOK_DUE = "BOOK_DUE", "Book Due"
        BOOK_OVERDUE = "BOOK_OVERDUE", "Book Overdue"
        DUE_REMINDER = "DUE_REMINDER", "Due Reminder"
        OVERDUE = "OVERDUE", "Overdue"
        RESERVATION = "RESERVATION", "Reservation"
        RESERVATION_READY = "RESERVATION_READY", "Reservation Ready"
        RESERVATION_EXPIRED = "RESERVATION_EXPIRED", "Reservation Expired"
        RESERVATION_CANCELLED = "RESERVATION_CANCELLED", "Reservation Cancelled"
        FINE = "FINE", "Fine"
        FINE_GENERATED = "FINE_GENERATED", "Fine Generated"
        PAYMENT_RECEIVED = "PAYMENT_RECEIVED", "Payment Received"
        PAYMENT_REMINDER = "PAYMENT_REMINDER", "Payment Reminder"
        SYSTEM = "SYSTEM", "System"

    recipient = models.ForeignKey(
        "accounts.User",
        on_delete=models.CASCADE,
        related_name="notifications"
    )

    title = models.CharField(
        max_length=200
    )

    message = models.TextField()

    notification_type = models.CharField(
        max_length=30,
        choices=NotificationType.choices,
        default=NotificationType.GENERAL
    )

    related_url = models.CharField(
        max_length=255,
        blank=True
    )

    is_read = models.BooleanField(
        default=False
    )

    read_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(
        default=timezone.now
    )

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient", "is_read"]),
            models.Index(fields=["recipient", "created_at"]),
        ]

    def __str__(self):
        return f"{self.title} - {self.recipient.username}"



class ActivityLog(models.Model):

    class ActionType(models.TextChoices):
        CREATE = "CREATE", "Create"
        UPDATE = "UPDATE", "Update"
        DELETE = "DELETE", "Delete"
        LOGIN = "LOGIN", "Login"
        LOGOUT = "LOGOUT", "Logout"
        ISSUE = "ISSUE", "Book Issued"
        RETURN = "RETURN", "Book Returned"
        RESERVE = "RESERVE", "Book Reserved"
        PAYMENT = "PAYMENT", "Payment"
        OTHER = "OTHER", "Other"

    actor = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_logs"
    )

    action = models.CharField(
        max_length=20,
        choices=ActionType.choices
    )

    description = models.TextField()

    entity_type = models.CharField(
        max_length=100,
        blank=True
    )

    entity_id = models.CharField(
        max_length=100,
        blank=True
    )

    ip_address = models.GenericIPAddressField(
        null=True,
        blank=True
    )

    metadata = models.JSONField(
        default=dict,
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["actor", "created_at"]),
            models.Index(fields=["action", "created_at"]),
            models.Index(fields=["entity_type", "entity_id"]),
        ]

    def __str__(self):
        return f"{self.action} - {self.description[:50]}"


class NotificationPreference(models.Model):

    user = models.OneToOneField(
        "accounts.User",
        on_delete=models.CASCADE,
        related_name="notification_preferences",
    )

    email_notifications_enabled = models.BooleanField(default=True)
    in_app_notifications_enabled = models.BooleanField(default=True)
    due_date_reminders_enabled = models.BooleanField(default=True)
    overdue_reminders_enabled = models.BooleanField(default=True)
    reservation_notifications_enabled = models.BooleanField(default=True)
    fine_payment_notifications_enabled = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Preferences - {self.user.username}"
