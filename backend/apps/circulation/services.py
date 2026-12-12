from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from rest_framework.exceptions import NotFound, ValidationError

from apps.books.models import BookCopy
from apps.fines.models import Fine
from apps.notifications.services import (
    notify_book_renewed,
    notify_book_returned,
    notify_fine_generated,
)
from apps.reservations.models import Reservation
from apps.reservations.services import assign_copy_to_next_waiting_reservation
from .models import BookLoan, LibrarySettings


User = get_user_model()

DEFAULT_FINE_PER_DAY = Decimal("5.00")
DEFAULT_LOAN_PERIOD_DAYS = 14
DEFAULT_RENEWAL_LIMIT = 2


def get_library_settings():
    return LibrarySettings.objects.order_by("pk").first()


def get_fine_per_day(library_settings=None):
    if library_settings is None:
        library_settings = get_library_settings()
    if library_settings is not None:
        return Decimal(library_settings.fine_per_day)
    return DEFAULT_FINE_PER_DAY


def calculate_loan_overdue_days(loan, reference_date=None):
    if reference_date is None:
        reference_date = timezone.localdate()

    if loan.status != BookLoan.Status.ACTIVE or loan.due_date >= reference_date:
        return 0

    return (reference_date - loan.due_date).days


def calculate_loan_outstanding_fine(loan, fine_per_day=None, reference_date=None):
    fine = getattr(loan, "fine", None)
    if fine is not None:
        if fine.status == Fine.Status.WAIVED:
            return Decimal("0.00")
        return max(fine.amount - fine.paid_amount, Decimal("0.00")).quantize(
            Decimal("0.01")
        )

    days_overdue = calculate_loan_overdue_days(
        loan,
        reference_date=reference_date,
    )
    if days_overdue <= 0:
        return Decimal("0.00")

    if fine_per_day is None:
        fine_per_day = get_fine_per_day()

    return (Decimal(days_overdue) * fine_per_day).quantize(Decimal("0.01"))


@transaction.atomic
def return_book_loan(*, loan_id, returned_by, remarks=None):
    try:
        loan = (
            BookLoan.objects.select_related(
                "student",
                "student__student_profile",
                "book_copy",
                "book_copy__book",
            )
            .select_for_update(of=("self",))
            .get(pk=loan_id)
        )
    except BookLoan.DoesNotExist:
        raise NotFound("Book loan not found.")

    book_copy = (
        BookCopy.objects.select_related("book")
        .select_for_update()
        .get(pk=loan.book_copy_id)
    )

    if loan.status == BookLoan.Status.RETURNED:
        raise ValidationError({
            "detail": "This book loan has already been returned."
        })

    if loan.status == BookLoan.Status.LOST:
        raise ValidationError({
            "detail": "A lost book loan cannot be returned through the normal return endpoint."
        })

    if loan.status != BookLoan.Status.ACTIVE:
        raise ValidationError({
            "detail": "Only active book loans can be returned."
        })

    if book_copy.status != BookCopy.Status.ISSUED:
        raise ValidationError({
            "detail": "This physical book copy is not currently marked as ISSUED."
        })

    today = timezone.localdate()
    overdue_days = (today - loan.due_date).days if loan.due_date < today else 0

    loan.return_date = timezone.now()
    loan.returned_to = returned_by
    loan.status = BookLoan.Status.RETURNED
    if remarks:
        loan.remarks = remarks
    loan.save(
        update_fields=[
            "return_date",
            "returned_to",
            "status",
            "remarks",
            "updated_at",
        ]
    )

    # Inactive copies or copies of inactive books must not automatically become AVAILABLE.
    if book_copy.is_active and book_copy.book.is_active:
        book_copy.status = BookCopy.Status.AVAILABLE
        book_copy.save(update_fields=["status", "updated_at"])
        assign_copy_to_next_waiting_reservation(book_copy)

    fine_amount = Decimal("0.00")
    fine = None
    fine_created = False

    if overdue_days > 0:
        existing_fine = Fine.objects.filter(loan=loan).first()
        if existing_fine is not None:
            fine = existing_fine
            fine_amount = existing_fine.amount
        else:
            fine_per_day = get_fine_per_day()
            calculated_fine = (Decimal(overdue_days) * fine_per_day).quantize(
                Decimal("0.01")
            )
            if calculated_fine > 0:
                fine = Fine.objects.create(
                    loan=loan,
                    student=loan.student,
                    amount=calculated_fine,
                    reason=(
                        f"Overdue book return ({overdue_days} day(s) overdue)"
                    ),
                )
                fine_amount = fine.amount
                fine_created = True

    notify_book_returned(loan)
    if fine_created and fine is not None:
        notify_fine_generated(fine)

    return loan, overdue_days, fine_amount, fine


@transaction.atomic
def renew_book_loan(*, loan_id):
    try:
        loan = (
            BookLoan.objects.select_related(
                "student",
                "student__student_profile",
                "book_copy",
                "book_copy__book",
            )
            .select_for_update(of=("self",))
            .get(pk=loan_id)
        )
    except BookLoan.DoesNotExist:
        raise NotFound("Book loan not found.")

    if loan.status == BookLoan.Status.RETURNED:
        raise ValidationError({
            "detail": "Returned loans cannot be renewed."
        })

    if loan.status == BookLoan.Status.LOST:
        raise ValidationError({
            "detail": "Lost loans cannot be renewed."
        })

    if loan.status != BookLoan.Status.ACTIVE:
        raise ValidationError({
            "detail": "Only active loans can be renewed."
        })

    student = User.objects.select_for_update().get(pk=loan.student_id)
    if not student.is_active or student.role != User.Role.STUDENT:
        raise ValidationError({
            "detail": "Student account is inactive or invalid."
        })

    today = timezone.localdate()
    if loan.due_date < today:
        raise ValidationError({
            "detail": "Overdue loans cannot be renewed. Please return the book instead."
        })

    library_settings = get_library_settings()
    allow_renewals = (
        library_settings.allow_renewals if library_settings else True
    )
    if not allow_renewals:
        raise ValidationError({
            "detail": "Book renewals are currently disabled."
        })

    renewal_limit = (
        library_settings.renewal_limit
        if library_settings is not None
        else DEFAULT_RENEWAL_LIMIT
    )
    if loan.renewal_count >= renewal_limit:
        raise ValidationError({
            "detail": f"Maximum renewal limit of {renewal_limit} reached."
        })

    has_active_reservation = (
        Reservation.objects.filter(
            book=loan.book_copy.book,
            status__in=[
                Reservation.Status.WAITING,
                Reservation.Status.READY,
            ],
        )
        .exclude(student=student)
        .exists()
    )
    if has_active_reservation:
        raise ValidationError({
            "detail": (
                "This book has an active reservation by another student "
                "and cannot be renewed."
            )
        })

    loan_period_days = (
        library_settings.loan_period_days
        if library_settings is not None
        else DEFAULT_LOAN_PERIOD_DAYS
    )

    previous_due_date = loan.due_date
    new_due_date = previous_due_date + timedelta(days=loan_period_days)

    loan.due_date = new_due_date
    loan.renewal_count += 1
    loan.save(update_fields=["due_date", "renewal_count", "updated_at"])

    remaining_renewals = max(renewal_limit - loan.renewal_count, 0)

    notify_book_renewed(loan, previous_due_date)

    return loan, previous_due_date, new_due_date, remaining_renewals
