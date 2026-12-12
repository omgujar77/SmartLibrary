from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.books.models import Book, BookCopy
from apps.circulation.models import LibrarySettings
from apps.notifications.services import (
    notify_reservation_cancelled,
    notify_reservation_expired,
    notify_reservation_ready,
)
from .models import Reservation


User = get_user_model()

DEFAULT_RESERVATION_HOLD_DAYS = 2


def get_reservation_hold_days():
    library_settings = LibrarySettings.objects.order_by("pk").first()
    if library_settings is not None:
        return library_settings.reservation_hold_days
    return DEFAULT_RESERVATION_HOLD_DAYS


def recalculate_book_queue(book):
    """
    Compacts active (WAITING / READY) queue_position values to 1..N
    in FIFO order. Caller must hold a row lock on `book`.
    """
    active_reservations = (
        Reservation.objects.select_for_update()
        .filter(
            book=book,
            status__in=[
                Reservation.Status.WAITING,
                Reservation.Status.READY,
            ],
        )
        .order_by("queue_position", "reserved_at")
    )

    for idx, reservation in enumerate(active_reservations, start=1):
        if reservation.queue_position != idx:
            reservation.queue_position = idx
            reservation.save(update_fields=["queue_position", "updated_at"])


@transaction.atomic
def create_reservation(*, student, book_id):
    try:
        student = User.objects.select_for_update().get(pk=student.pk)
    except User.DoesNotExist:
        raise ValidationError({"detail": "Student account does not exist."})

    if not student.is_active or student.role != User.Role.STUDENT:
        raise ValidationError({
            "detail": "Only active student accounts can reserve books."
        })

    try:
        book = Book.objects.select_for_update().get(pk=book_id)
    except Book.DoesNotExist:
        raise ValidationError({"book_id": "Book does not exist."})

    if not book.is_active:
        raise ValidationError({"book_id": "This book is inactive."})

    has_active_reservation = Reservation.objects.filter(
        student=student,
        book=book,
        status__in=[
            Reservation.Status.WAITING,
            Reservation.Status.READY,
        ],
    ).exists()
    if has_active_reservation:
        raise ValidationError({
            "book_id": "You already have an active reservation for this book."
        })

    has_active_copies = BookCopy.objects.filter(
        book=book,
        is_active=True,
    ).exists()
    if not has_active_copies:
        raise ValidationError({
            "book_id": "No active physical copies exist for this book."
        })

    has_immediately_available_copy = (
        BookCopy.objects.filter(
            book=book,
            is_active=True,
            status=BookCopy.Status.AVAILABLE,
        )
        .exclude(reservations__status=Reservation.Status.READY)
        .exists()
    )
    if has_immediately_available_copy:
        raise ValidationError({
            "book_id": (
                "Copies of this book are currently available for immediate "
                "borrowing. Reservation is not required."
            )
        })

    max_pos = (
        Reservation.objects.filter(
            book=book,
            status__in=[
                Reservation.Status.WAITING,
                Reservation.Status.READY,
            ],
        ).aggregate(max_pos=Max("queue_position"))["max_pos"]
        or 0
    )

    return Reservation.objects.create(
        student=student,
        book=book,
        queue_position=max_pos + 1,
        status=Reservation.Status.WAITING,
    )


@transaction.atomic
def assign_copy_to_next_waiting_reservation(book_copy):
    """
    Assigns `book_copy` to the earliest eligible WAITING reservation for
    `book_copy.book`. Returns the updated READY Reservation, or None.
    """
    book = Book.objects.select_for_update().get(pk=book_copy.book_id)
    book_copy = BookCopy.objects.select_for_update().get(pk=book_copy.pk)

    if (
        not book.is_active
        or not book_copy.is_active
        or book_copy.status != BookCopy.Status.AVAILABLE
    ):
        return None

    already_assigned = Reservation.objects.filter(
        assigned_copy=book_copy,
        status=Reservation.Status.READY,
    ).exists()
    if already_assigned:
        return None

    next_reservation = (
        Reservation.objects.select_for_update(of=("self",))
        .select_related("student")
        .filter(
            book=book,
            status=Reservation.Status.WAITING,
            student__is_active=True,
            student__role=User.Role.STUDENT,
        )
        .order_by("queue_position", "reserved_at")
        .first()
    )
    if next_reservation is None:
        return None

    now = timezone.now()
    hold_days = get_reservation_hold_days()

    next_reservation.assigned_copy = book_copy
    next_reservation.status = Reservation.Status.READY
    next_reservation.ready_at = now
    next_reservation.expires_at = now + timedelta(days=hold_days)
    next_reservation.save(
        update_fields=[
            "assigned_copy",
            "status",
            "ready_at",
            "expires_at",
            "updated_at",
        ]
    )
    notify_reservation_ready(next_reservation)
    return next_reservation


@transaction.atomic
def cancel_reservation(*, reservation_id, actor):
    try:
        reservation = (
            Reservation.objects.select_related(
                "book",
                "student",
                "assigned_copy",
            )
            .select_for_update(of=("self",))
            .get(pk=reservation_id)
        )
    except Reservation.DoesNotExist:
        raise NotFound("Reservation not found.")

    is_staff = actor.role in [
        User.Role.SUPER_ADMIN,
        User.Role.LIBRARIAN,
    ]
    if not is_staff and reservation.student_id != actor.id:
        raise PermissionDenied(
            "You do not have permission to cancel this reservation."
        )

    if reservation.status not in [
        Reservation.Status.WAITING,
        Reservation.Status.READY,
    ]:
        raise ValidationError({
            "detail": (
                f"Cannot cancel a reservation with status "
                f"{reservation.status}."
            )
        })

    book = Book.objects.select_for_update().get(pk=reservation.book_id)
    released_copy = (
        reservation.assigned_copy
        if reservation.status == Reservation.Status.READY
        else None
    )

    reservation.status = Reservation.Status.CANCELLED
    reservation.cancelled_at = timezone.now()
    reservation.assigned_copy = None
    reservation.save(
        update_fields=[
            "status",
            "cancelled_at",
            "assigned_copy",
            "updated_at",
        ]
    )

    recalculate_book_queue(book)
    notify_reservation_cancelled(reservation)

    reassigned = None
    if released_copy is not None:
        reassigned = assign_copy_to_next_waiting_reservation(released_copy)

    return reservation, reassigned


def expire_single_reservation(reservation_id):
    with transaction.atomic():
        try:
            reservation = (
                Reservation.objects.select_related("book", "assigned_copy")
                .select_for_update(of=("self",))
                .get(pk=reservation_id)
            )
        except Reservation.DoesNotExist:
            return False, False

        now = timezone.now()
        if (
            reservation.status != Reservation.Status.READY
            or reservation.expires_at is None
            or reservation.expires_at >= now
        ):
            return False, False

        book = Book.objects.select_for_update().get(pk=reservation.book_id)
        released_copy = reservation.assigned_copy

        reservation.status = Reservation.Status.EXPIRED
        reservation.assigned_copy = None
        reservation.save(
            update_fields=["status", "assigned_copy", "updated_at"]
        )

        recalculate_book_queue(book)
        notify_reservation_expired(reservation)

        reassigned = None
        if released_copy is not None:
            reassigned = assign_copy_to_next_waiting_reservation(
                released_copy
            )

        return True, reassigned is not None


def expire_due_reservations():
    """
    Expires all READY reservations whose `expires_at` has passed, releases
    their assigned copies, and offers them to the next eligible WAITING
    reservations. Safe to call repeatedly.
    """
    now = timezone.now()
    due_ids = list(
        Reservation.objects.filter(
            status=Reservation.Status.READY,
            expires_at__isnull=False,
            expires_at__lt=now,
        ).values_list("id", flat=True)
    )

    expired_count = 0
    reassigned_count = 0

    for reservation_id in due_ids:
        expired, reassigned = expire_single_reservation(reservation_id)
        if expired:
            expired_count += 1
            if reassigned:
                reassigned_count += 1

    return {
        "expired_count": expired_count,
        "reassigned_count": reassigned_count,
    }
