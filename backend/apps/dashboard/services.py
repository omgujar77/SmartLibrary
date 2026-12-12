from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, DecimalField, F, Q, Sum
from django.db.models.functions import Coalesce, TruncDate, TruncMonth
from django.utils import timezone

from rest_framework.exceptions import ValidationError

from apps.books.models import Book, BookCopy, Category
from apps.circulation.models import BookLoan
from apps.circulation.services import (
    calculate_loan_outstanding_fine,
    get_fine_per_day,
    get_library_settings,
)
from apps.fines.models import Fine, FinePayment
from apps.notifications.models import ActivityLog, Notification
from apps.reservations.models import Reservation


User = get_user_model()


def _serialize_activity_logs(queryset, limit=10):
    logs = queryset.select_related("actor").order_by("-created_at")[:limit]
    return [
        {
            "id": log.id,
            "action": log.action,
            "description": log.description,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "actor": (
                {
                    "id": log.actor.id,
                    "username": log.actor.username,
                    "role": log.actor.role,
                }
                if log.actor
                else None
            ),
            "created_at": log.created_at,
        }
        for log in logs
    ]


def get_super_admin_dashboard_data():
    today = timezone.localdate()

    user_stats = User.objects.aggregate(
        total_users=Count("id"),
        total_students=Count("id", filter=Q(role=User.Role.STUDENT)),
        total_librarians=Count("id", filter=Q(role=User.Role.LIBRARIAN)),
        active_users=Count("id", filter=Q(is_active=True)),
        inactive_users=Count("id", filter=Q(is_active=False)),
    )
    recent_users = list(
        User.objects.order_by("-date_joined")
        .values("id", "username", "email", "role", "is_active", "date_joined")[:5]
    )

    book_stats = Book.objects.aggregate(
        total_book_titles=Count("id"),
        active_books=Count("id", filter=Q(is_active=True)),
        inactive_books=Count("id", filter=Q(is_active=False)),
    )
    copy_stats = BookCopy.objects.aggregate(
        total_physical_copies=Count("id"),
        available_copies=Count("id", filter=Q(status=BookCopy.Status.AVAILABLE)),
        issued_copies=Count("id", filter=Q(status=BookCopy.Status.ISSUED)),
        damaged_copies=Count("id", filter=Q(status=BookCopy.Status.DAMAGED)),
        lost_copies=Count("id", filter=Q(status=BookCopy.Status.LOST)),
        maintenance_copies=Count(
            "id", filter=Q(status=BookCopy.Status.MAINTENANCE)
        ),
    )

    circulation_stats = BookLoan.objects.aggregate(
        total_issued_loans=Count("id"),
        currently_active_loans=Count(
            "id", filter=Q(status=BookLoan.Status.ACTIVE)
        ),
        returned_loans=Count("id", filter=Q(status=BookLoan.Status.RETURNED)),
        overdue_loans=Count(
            "id",
            filter=Q(status=BookLoan.Status.ACTIVE, due_date__lt=today),
        ),
        todays_issues=Count("id", filter=Q(issue_date__date=today)),
        todays_returns=Count("id", filter=Q(return_date__date=today)),
    )

    reservation_stats = Reservation.objects.aggregate(
        total_reservations=Count("id"),
        waiting_reservations=Count(
            "id", filter=Q(status=Reservation.Status.WAITING)
        ),
        ready_reservations=Count(
            "id", filter=Q(status=Reservation.Status.READY)
        ),
        fulfilled_reservations=Count(
            "id", filter=Q(status=Reservation.Status.FULFILLED)
        ),
        cancelled_reservations=Count(
            "id", filter=Q(status=Reservation.Status.CANCELLED)
        ),
        expired_reservations=Count(
            "id", filter=Q(status=Reservation.Status.EXPIRED)
        ),
    )

    fine_stats = Fine.objects.aggregate(
        total_fines_generated=Count("id"),
        total_outstanding_amount=Coalesce(
            Sum(
                F("amount") - F("paid_amount"),
                filter=~Q(status=Fine.Status.WAIVED),
            ),
            Decimal("0.00"),
            output_field=DecimalField(max_digits=12, decimal_places=2),
        ),
        total_amount_collected=Coalesce(
            Sum("paid_amount"),
            Decimal("0.00"),
            output_field=DecimalField(max_digits=12, decimal_places=2),
        ),
        partially_paid_fines=Count(
            "id", filter=Q(status=Fine.Status.PARTIALLY_PAID)
        ),
        unpaid_fines=Count("id", filter=Q(status=Fine.Status.UNPAID)),
        waived_fines=Count("id", filter=Q(status=Fine.Status.WAIVED)),
    )

    return {
        "user_statistics": {
            **user_stats,
            "recently_registered_users": recent_users,
        },
        "book_statistics": {
            **book_stats,
            **copy_stats,
        },
        "circulation_statistics": circulation_stats,
        "reservation_statistics": reservation_stats,
        "fine_statistics": {
            "total_fines_generated": fine_stats["total_fines_generated"],
            "total_outstanding_amount": (
                f"{fine_stats['total_outstanding_amount']:.2f}"
            ),
            "total_amount_collected": (
                f"{fine_stats['total_amount_collected']:.2f}"
            ),
            "partially_paid_fines": fine_stats["partially_paid_fines"],
            "unpaid_fines": fine_stats["unpaid_fines"],
            "waived_fines": fine_stats["waived_fines"],
        },
        "recent_activity": _serialize_activity_logs(
            ActivityLog.objects.all(), limit=10
        ),
    }


def get_librarian_dashboard_data():
    today = timezone.localdate()
    now = timezone.now()
    library_settings = get_library_settings()
    approaching_days = 2
    approaching_cutoff = today + timedelta(days=approaching_days)

    total_books = Book.objects.count()
    copy_stats = BookCopy.objects.aggregate(
        total_copies=Count("id"),
        available_copies=Count("id", filter=Q(status=BookCopy.Status.AVAILABLE)),
        issued_copies=Count("id", filter=Q(status=BookCopy.Status.ISSUED)),
        damaged_copies=Count("id", filter=Q(status=BookCopy.Status.DAMAGED)),
        lost_copies=Count("id", filter=Q(status=BookCopy.Status.LOST)),
    )

    circulation_stats = BookLoan.objects.aggregate(
        currently_issued_books=Count(
            "id", filter=Q(status=BookLoan.Status.ACTIVE)
        ),
        overdue_books=Count(
            "id",
            filter=Q(status=BookLoan.Status.ACTIVE, due_date__lt=today),
        ),
        todays_issues=Count("id", filter=Q(issue_date__date=today)),
        todays_returns=Count("id", filter=Q(return_date__date=today)),
        loans_approaching_due_date=Count(
            "id",
            filter=Q(
                status=BookLoan.Status.ACTIVE,
                due_date__gte=today,
                due_date__lte=approaching_cutoff,
            ),
        ),
    )

    reservation_stats = Reservation.objects.aggregate(
        waiting_reservations=Count(
            "id", filter=Q(status=Reservation.Status.WAITING)
        ),
        ready_reservations=Count(
            "id", filter=Q(status=Reservation.Status.READY)
        ),
        reservations_requiring_attention=Count(
            "id",
            filter=Q(
                status=Reservation.Status.READY,
                expires_at__isnull=False,
                expires_at__lte=now + timedelta(hours=24),
            ),
        ),
    )

    fine_stats = Fine.objects.aggregate(
        total_outstanding_fines=Coalesce(
            Sum(
                F("amount") - F("paid_amount"),
                filter=~Q(status=Fine.Status.WAIVED),
            ),
            Decimal("0.00"),
            output_field=DecimalField(max_digits=12, decimal_places=2),
        ),
        unpaid_fines=Count("id", filter=Q(status=Fine.Status.UNPAID)),
        partially_paid_fines=Count(
            "id", filter=Q(status=Fine.Status.PARTIALLY_PAID)
        ),
    )
    todays_collections = FinePayment.objects.filter(
        payment_date__date=today
    ).aggregate(
        total=Coalesce(
            Sum("amount"),
            Decimal("0.00"),
            output_field=DecimalField(max_digits=12, decimal_places=2),
        )
    )["total"]

    # Exclude Super Admin actor records from Librarian operational activity
    library_logs = ActivityLog.objects.exclude(
        actor__role=User.Role.SUPER_ADMIN
    )

    return {
        "book_statistics": {
            "total_books": total_books,
            "total_copies": copy_stats["total_copies"],
            "available_copies": copy_stats["available_copies"],
            "issued_copies": copy_stats["issued_copies"],
            "damaged_and_lost_copies": (
                copy_stats["damaged_copies"] + copy_stats["lost_copies"]
            ),
        },
        "circulation_overview": circulation_stats,
        "reservation_overview": reservation_stats,
        "fine_overview": {
            "total_outstanding_fines": (
                f"{fine_stats['total_outstanding_fines']:.2f}"
            ),
            "todays_fine_collections": f"{todays_collections:.2f}",
            "unpaid_fines": fine_stats["unpaid_fines"],
            "partially_paid_fines": fine_stats["partially_paid_fines"],
        },
        "recent_library_activity": _serialize_activity_logs(
            library_logs, limit=10
        ),
    }


def get_student_dashboard_data(student):
    today = timezone.localdate()
    library_settings = get_library_settings()
    allow_renewals = (
        library_settings.allow_renewals if library_settings else True
    )
    renewal_limit = (
        library_settings.renewal_limit if library_settings else 2
    )

    active_loans = list(
        BookLoan.objects.select_related("book_copy", "book_copy__book")
        .filter(student=student, status=BookLoan.Status.ACTIVE)
        .order_by("due_date")
    )
    total_borrowing_history = BookLoan.objects.filter(student=student).count()

    # Prefetch books that have active reservations by other students in 1 query
    active_book_ids = [loan.book_copy.book_id for loan in active_loans]
    reserved_book_ids = set(
        Reservation.objects.filter(
            book_id__in=active_book_ids,
            status__in=[Reservation.Status.WAITING, Reservation.Status.READY],
        )
        .exclude(student=student)
        .values_list("book_id", flat=True)
    )

    borrowed_books = []
    for loan in active_loans:
        is_overdue = loan.due_date < today
        delta_days = (loan.due_date - today).days
        days_overdue = abs(delta_days) if is_overdue else 0
        days_remaining = delta_days if not is_overdue else 0

        renewal_eligible = (
            student.is_active
            and allow_renewals
            and not is_overdue
            and loan.renewal_count < renewal_limit
            and loan.book_copy.book_id not in reserved_book_ids
        )

        borrowed_books.append(
            {
                "loan_id": loan.id,
                "book_title": loan.book_copy.book.title,
                "accession_number": loan.book_copy.accession_number,
                "issue_date": loan.issue_date,
                "due_date": loan.due_date,
                "is_overdue": is_overdue,
                "days_remaining": days_remaining,
                "days_overdue": days_overdue,
                "renewal_count": loan.renewal_count,
                "renewal_eligible": renewal_eligible,
            }
        )

    active_reservations = list(
        Reservation.objects.select_related("book", "assigned_copy")
        .filter(
            student=student,
            status__in=[Reservation.Status.WAITING, Reservation.Status.READY],
        )
        .order_by("queue_position", "reserved_at")
    )
    my_reservations = [
        {
            "reservation_id": res.id,
            "book_title": res.book.title,
            "queue_position": res.queue_position,
            "status": res.status,
            "expires_at": res.expires_at,
            "assigned_copy": (
                res.assigned_copy.accession_number
                if res.assigned_copy
                else None
            ),
        }
        for res in active_reservations
    ]

    fine_stats = Fine.objects.filter(student=student).aggregate(
        total_outstanding_amount=Coalesce(
            Sum(
                F("amount") - F("paid_amount"),
                filter=~Q(status=Fine.Status.WAIVED),
            ),
            Decimal("0.00"),
            output_field=DecimalField(max_digits=12, decimal_places=2),
        ),
        total_amount_paid=Coalesce(
            Sum("paid_amount"),
            Decimal("0.00"),
            output_field=DecimalField(max_digits=12, decimal_places=2),
        ),
        unpaid_fines=Count("id", filter=Q(status=Fine.Status.UNPAID)),
        partially_paid_fines=Count(
            "id", filter=Q(status=Fine.Status.PARTIALLY_PAID)
        ),
    )

    recent_payments = [
        {
            "payment_id": p.id,
            "fine_id": p.fine_id,
            "amount": f"{p.amount:.2f}",
            "payment_method": p.payment_method,
            "payment_reference": p.transaction_reference,
            "payment_date": p.payment_date,
        }
        for p in FinePayment.objects.filter(fine__student=student)
        .order_by("-payment_date")[:10]
    ]

    notif_stats = Notification.objects.filter(recipient=student).aggregate(
        total_notifications=Count("id"),
        unread_notifications=Count("id", filter=Q(is_read=False)),
    )
    recent_notifications = list(
        Notification.objects.filter(recipient=student)
        .order_by("-created_at")
        .values(
            "id",
            "title",
            "message",
            "notification_type",
            "is_read",
            "created_at",
        )[:10]
    )

    return {
        "my_borrowing": {
            "currently_borrowed_count": len(borrowed_books),
            "total_borrowing_history": total_borrowing_history,
            "currently_borrowed_books": borrowed_books,
        },
        "my_reservations": my_reservations,
        "my_fines": {
            "total_outstanding_amount": (
                f"{fine_stats['total_outstanding_amount']:.2f}"
            ),
            "total_amount_paid": f"{fine_stats['total_amount_paid']:.2f}",
            "unpaid_fines": fine_stats["unpaid_fines"],
            "partially_paid_fines": fine_stats["partially_paid_fines"],
            "recent_payment_history": recent_payments,
        },
        "my_notifications": {
            "total_notifications": notif_stats["total_notifications"],
            "unread_notifications": notif_stats["unread_notifications"],
            "recent_notifications": recent_notifications,
        },
    }


def parse_analytics_params(query_params):
    today = timezone.localdate()
    default_start = today - timedelta(days=29)

    raw_start = query_params.get("start_date")
    raw_end = query_params.get("end_date")
    group_by = query_params.get("group_by", "day").strip().lower()

    if group_by not in ["day", "month"]:
        raise ValidationError({"group_by": "Must be 'day' or 'month'."})

    try:
        start_date = (
            date.fromisoformat(raw_start) if raw_start else default_start
        )
    except ValueError:
        raise ValidationError({
            "start_date": "Invalid date format. Use YYYY-MM-DD."
        })

    try:
        end_date = date.fromisoformat(raw_end) if raw_end else today
    except ValueError:
        raise ValidationError({
            "end_date": "Invalid date format. Use YYYY-MM-DD."
        })

    if start_date > end_date:
        raise ValidationError({
            "date_range": "start_date cannot be after end_date."
        })

    return start_date, end_date, group_by


def get_circulation_trends(start_date, end_date, group_by):
    trunc_fn = TruncMonth if group_by == "month" else TruncDate

    issue_rows = (
        BookLoan.objects.filter(
            issue_date__date__gte=start_date,
            issue_date__date__lte=end_date,
        )
        .annotate(period=trunc_fn("issue_date"))
        .values("period")
        .annotate(count=Count("id"))
        .order_by("period")
    )

    return_rows = (
        BookLoan.objects.filter(
            status=BookLoan.Status.RETURNED,
            return_date__isnull=False,
            return_date__date__gte=start_date,
            return_date__date__lte=end_date,
        )
        .annotate(period=trunc_fn("return_date"))
        .values("period")
        .annotate(count=Count("id"))
        .order_by("period")
    )

    merged = {}
    for row in issue_rows:
        key = row["period"].strftime(
            "%Y-%m" if group_by == "month" else "%Y-%m-%d"
        )
        merged.setdefault(key, {"period": key, "issues": 0, "returns": 0})
        merged[key]["issues"] = row["count"]

    for row in return_rows:
        key = row["period"].strftime(
            "%Y-%m" if group_by == "month" else "%Y-%m-%d"
        )
        merged.setdefault(key, {"period": key, "issues": 0, "returns": 0})
        merged[key]["returns"] = row["count"]

    return [merged[k] for k in sorted(merged.keys())]


def get_popular_books(start_date=None, end_date=None, limit=10):
    qs = BookLoan.objects.all()
    if start_date is not None:
        qs = qs.filter(issue_date__date__gte=start_date)
    if end_date is not None:
        qs = qs.filter(issue_date__date__lte=end_date)

    rows = (
        qs.values(
            book_id=F("book_copy__book_id"),
            title=F("book_copy__book__title"),
            isbn=F("book_copy__book__isbn"),
            category=F("book_copy__book__category__name"),
        )
        .annotate(borrow_count=Count("id"))
        .order_by("-borrow_count", "title")[:limit]
    )
    return list(rows)


def get_category_distribution():
    return list(
        Category.objects.annotate(
            book_count=Count("books", distinct=True),
            active_book_count=Count(
                "books", filter=Q(books__is_active=True), distinct=True
            ),
        )
        .values("id", "name", "book_count", "active_book_count")
        .order_by("-book_count", "name")
    )


def get_fine_collection_trends(start_date, end_date, group_by):
    trunc_fn = TruncMonth if group_by == "month" else TruncDate
    rows = (
        FinePayment.objects.filter(
            payment_date__date__gte=start_date,
            payment_date__date__lte=end_date,
        )
        .annotate(period=trunc_fn("payment_date"))
        .values("period")
        .annotate(
            total_collected=Coalesce(
                Sum("amount"),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
            payment_count=Count("id"),
        )
        .order_by("period")
    )

    return [
        {
            "period": row["period"].strftime(
                "%Y-%m" if group_by == "month" else "%Y-%m-%d"
            ),
            "total_collected": f"{row['total_collected']:.2f}",
            "payment_count": row["payment_count"],
        }
        for row in rows
    ]


def get_overdue_analysis():
    today = timezone.localdate()
    seven_days_ago = today - timedelta(days=7)
    thirty_days_ago = today - timedelta(days=30)

    overdue_qs = BookLoan.objects.filter(
        status=BookLoan.Status.ACTIVE,
        due_date__lt=today,
    )

    counts = overdue_qs.aggregate(
        total_overdue_loans=Count("id"),
        overdue_1_to_7_days=Count(
            "id", filter=Q(due_date__gte=seven_days_ago)
        ),
        overdue_8_to_30_days=Count(
            "id",
            filter=Q(
                due_date__lt=seven_days_ago,
                due_date__gte=thirty_days_ago,
            ),
        ),
        overdue_more_than_30_days=Count(
            "id", filter=Q(due_date__lt=thirty_days_ago)
        ),
    )

    fine_per_day = get_fine_per_day()
    total_outstanding_fine = Decimal("0.00")
    for loan in overdue_qs.select_related("fine"):
        total_outstanding_fine += calculate_loan_outstanding_fine(
            loan,
            fine_per_day=fine_per_day,
            reference_date=today,
        )

    by_category = list(
        overdue_qs.values(category=F("book_copy__book__category__name"))
        .annotate(overdue_count=Count("id"))
        .order_by("-overdue_count", "category")
    )

    return {
        "total_overdue_loans": counts["total_overdue_loans"],
        "overdue_1_to_7_days": counts["overdue_1_to_7_days"],
        "overdue_8_to_30_days": counts["overdue_8_to_30_days"],
        "overdue_more_than_30_days": counts["overdue_more_than_30_days"],
        "total_outstanding_overdue_fine": f"{total_outstanding_fine:.2f}",
        "by_category": by_category,
    }
