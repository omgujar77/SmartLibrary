
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.core.validators import MinValueValidator


class BookLoan(models.Model):

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        RETURNED = "RETURNED", "Returned"
        LOST = "LOST", "Lost"

    student = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="book_loans"
    )

    book_copy = models.ForeignKey(
        "books.BookCopy",
        on_delete=models.PROTECT,
        related_name="loans"
    )

    issued_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="issued_loans"
    )

    returned_to = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="returned_loans"
    )

    issue_date = models.DateTimeField(
        default=timezone.now
    )

    due_date = models.DateField()

    return_date = models.DateTimeField(
        null=True,
        blank=True
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE
    )

    renewal_count = models.PositiveSmallIntegerField(
        default=0
    )

    remarks = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-issue_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["book_copy"],
                condition=Q(status="ACTIVE"),
                name="unique_active_loan_per_copy"
            )
        ]
        indexes = [
            models.Index(fields=["student", "status"]),
            models.Index(fields=["due_date", "status"]),
        ]

    def __str__(self):
        return (
            f"{self.student.username} - "
            f"{self.book_copy.accession_number}"
        )

    @property
    def is_overdue(self):
        return (
            self.status == self.Status.ACTIVE
            and self.due_date < timezone.localdate()
        )

    @property
    def days_overdue(self):
        if not self.is_overdue:
            return 0

        return (timezone.localdate() - self.due_date).days


class LibrarySettings(models.Model):

    max_books_per_student = models.PositiveSmallIntegerField(
        default=3,
        validators=[MinValueValidator(1)]
    )

    loan_period_days = models.PositiveSmallIntegerField(
        default=14,
        validators=[MinValueValidator(1)]
    )

    renewal_limit = models.PositiveSmallIntegerField(
        default=2
    )

    fine_per_day = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=5.00,
        validators=[MinValueValidator(0)]
    )

    reservation_hold_days = models.PositiveSmallIntegerField(
        default=2,
        validators=[MinValueValidator(1)]
    )

    allow_renewals = models.BooleanField(
        default=True
    )

    updated_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="updated_library_settings"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return "Library Settings"
