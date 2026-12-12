from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from rest_framework.exceptions import NotFound, ValidationError

from apps.notifications.services import notify_payment_received
from .models import Fine, FinePayment


@transaction.atomic
def record_fine_payment(
    *,
    fine_id,
    amount,
    payment_method,
    received_by,
    transaction_reference="",
    remarks="",
):
    try:
        fine = (
            Fine.objects.select_related(
                "student",
                "student__student_profile",
                "loan",
                "loan__book_copy",
                "loan__book_copy__book",
            )
            .select_for_update(of=("self",))
            .get(pk=fine_id)
        )
    except Fine.DoesNotExist:
        raise NotFound("Fine record not found.")

    if fine.status == Fine.Status.WAIVED:
        raise ValidationError({
            "detail": "Payments cannot be recorded against a waived fine."
        })

    if fine.status == Fine.Status.PAID or fine.outstanding_amount <= Decimal(
        "0.00"
    ):
        raise ValidationError({
            "detail": "This fine is already fully paid."
        })

    amount = Decimal(amount).quantize(Decimal("0.01"))
    if amount <= Decimal("0.00"):
        raise ValidationError({
            "amount": "Payment amount must be greater than zero."
        })

    outstanding = Decimal(fine.outstanding_amount).quantize(Decimal("0.01"))
    if amount > outstanding:
        raise ValidationError({
            "amount": (
                f"Payment amount ({amount:.2f}) cannot exceed the "
                f"outstanding balance ({outstanding:.2f})."
            )
        })

    payment = FinePayment.objects.create(
        fine=fine,
        amount=amount,
        payment_method=payment_method,
        transaction_reference=transaction_reference or "",
        received_by=received_by,
        remarks=remarks or "",
    )

    fine.paid_amount = (Decimal(fine.paid_amount) + amount).quantize(
        Decimal("0.01")
    )

    if fine.paid_amount >= Decimal(fine.amount):
        fine.status = Fine.Status.PAID
        fine.paid_at = timezone.now()
    elif fine.paid_amount > Decimal("0.00"):
        fine.status = Fine.Status.PARTIALLY_PAID
    else:
        fine.status = Fine.Status.UNPAID

    fine.save(
        update_fields=["paid_amount", "status", "paid_at", "updated_at"]
    )

    notify_payment_received(fine, payment)

    return fine, payment


@transaction.atomic
def waive_fine(*, fine_id, waived_by, reason):
    try:
        fine = (
            Fine.objects.select_related(
                "student",
                "student__student_profile",
                "loan",
                "loan__book_copy",
                "loan__book_copy__book",
            )
            .select_for_update(of=("self",))
            .get(pk=fine_id)
        )
    except Fine.DoesNotExist:
        raise NotFound("Fine record not found.")

    if fine.status == Fine.Status.WAIVED:
        raise ValidationError({"detail": "This fine has already been waived."})

    if fine.status == Fine.Status.PAID:
        raise ValidationError({
            "detail": "A fully paid fine cannot be waived."
        })

    cleaned_reason = (reason or "").strip()
    if not cleaned_reason:
        raise ValidationError({
            "reason": "A non-empty waiver reason is required."
        })

    fine.status = Fine.Status.WAIVED
    fine.waived_by = waived_by
    fine.waived_at = timezone.now()
    fine.waiver_reason = cleaned_reason
    fine.save(
        update_fields=[
            "status",
            "waived_by",
            "waived_at",
            "waiver_reason",
            "updated_at",
        ]
    )

    return fine
