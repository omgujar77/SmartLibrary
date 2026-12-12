
from django.db import models
from django.db.models import Q
from django.utils import timezone


class Reservation(models.Model):

    class Status(models.TextChoices):
        WAITING = "WAITING", "Waiting"
        READY = "READY", "Ready for Collection"
        FULFILLED = "FULFILLED", "Fulfilled"
        CANCELLED = "CANCELLED", "Cancelled"
        EXPIRED = "EXPIRED", "Expired"

    student = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="reservations"
    )

    book = models.ForeignKey(
        "books.Book",
        on_delete=models.PROTECT,
        related_name="reservations"
    )

    assigned_copy = models.ForeignKey(
        "books.BookCopy",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reservations"
    )

    queue_position = models.PositiveIntegerField()

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.WAITING
    )

    reserved_at = models.DateTimeField(
        default=timezone.now
    )

    ready_at = models.DateTimeField(
        null=True,
        blank=True
    )

    expires_at = models.DateTimeField(
        null=True,
        blank=True
    )

    fulfilled_at = models.DateTimeField(
        null=True,
        blank=True
    )

    cancelled_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["queue_position", "reserved_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "book"],
                condition=Q(status__in=["WAITING", "READY"]),
                name="unique_active_student_reservation"
            ),
            models.UniqueConstraint(
                fields=["book", "queue_position"],
                condition=Q(status__in=["WAITING", "READY"]),
                name="unique_active_book_queue_position"
            ),
            models.UniqueConstraint(
                fields=["assigned_copy"],
                condition=Q(status="READY") & Q(assigned_copy__isnull=False),
                name="unique_ready_reservation_per_copy"
            ),
        ]
        indexes = [
            models.Index(fields=["book", "status", "queue_position"]),
            models.Index(fields=["student", "status"]),
            models.Index(fields=["expires_at", "status"]),
        ]

    def __str__(self):
        return (
            f"{self.student.username} - "
            f"{self.book.title} - {self.status}"
        )

    @property
    def is_expired(self):
        return (
            self.status == self.Status.READY
            and self.expires_at is not None
            and self.expires_at < timezone.now()
        )
