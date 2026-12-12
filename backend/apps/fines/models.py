
from django.db import models
from django.db.models import Q
from django.core.validators import MinValueValidator
from django.utils import timezone


class Fine(models.Model):

    class Status(models.TextChoices):
        UNPAID = "UNPAID", "Unpaid"
        PARTIALLY_PAID = "PARTIALLY_PAID", "Partially Paid"
        PAID = "PAID", "Paid"
        WAIVED = "WAIVED", "Waived"

    loan = models.OneToOneField(
        "circulation.BookLoan",
        on_delete=models.PROTECT,
        related_name="fine"
    )

    student = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="fines"
    )

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0)]
    )

    paid_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)]
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.UNPAID
    )

    reason = models.CharField(
        max_length=255,
        default="Overdue book return"
    )

    issued_at = models.DateTimeField(
        default=timezone.now
    )

    paid_at = models.DateTimeField(
        null=True,
        blank=True
    )

    waived_at = models.DateTimeField(
        null=True,
        blank=True
    )

    waived_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="waived_fines"
    )

    waiver_reason = models.TextField(
        blank=True
    )

    remarks = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-issued_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(amount__gte=0),
                name="fine_amount_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(paid_amount__gte=0),
                name="fine_paid_amount_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(paid_amount__lte=models.F("amount")),
                name="fine_payment_not_exceed_amount"
            ),
        ]
        indexes = [
            models.Index(fields=["student", "status"]),
            models.Index(fields=["status", "issued_at"]),
        ]

    def __str__(self):
        return f"Fine #{self.pk} - {self.student.username}"

    @property
    def outstanding_amount(self):
        return self.amount - self.paid_amount



class FinePayment(models.Model):

    class PaymentMethod(models.TextChoices):
        CASH = "CASH", "Cash"
        UPI = "UPI", "UPI"
        CARD = "CARD", "Card"
        BANK_TRANSFER = "BANK_TRANSFER", "Bank Transfer"
        OTHER = "OTHER", "Other"

    fine = models.ForeignKey(
        Fine,
        on_delete=models.PROTECT,
        related_name="payments"
    )

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)]
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CASH
    )

    transaction_reference = models.CharField(
        max_length=100,
        blank=True
    )

    received_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="received_fine_payments"
    )

    payment_date = models.DateTimeField(
        default=timezone.now
    )

    remarks = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-payment_date"]
        indexes = [
            models.Index(fields=["fine", "payment_date"]),
        ]

    def __str__(self):
        return f"₹{self.amount} - Fine #{self.fine_id}"
