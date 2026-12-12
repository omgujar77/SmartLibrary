from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.utils import timezone

from rest_framework.exceptions import ValidationError

from apps.books.models import Book, BookCopy
from apps.circulation.models import BookLoan
from apps.circulation.services import (
    calculate_loan_outstanding_fine,
    calculate_loan_overdue_days,
    get_fine_per_day,
)
from apps.fines.models import Fine, FinePayment
from apps.notifications.models import ActivityLog
from apps.reservations.models import Reservation


User = get_user_model()


def parse_report_filters(query_params):
    export_format = query_params.get("format", "json").strip().lower()
    if export_format not in ["json", "csv", "excel", "pdf"]:
        raise ValidationError({
            "format": "Invalid format. Allowed values: json, csv, excel, pdf."
        })

    raw_start = query_params.get("start_date")
    raw_end = query_params.get("end_date")

    try:
        start_date = date.fromisoformat(raw_start) if raw_start else None
    except ValueError:
        raise ValidationError({
            "start_date": "Invalid date format. Use YYYY-MM-DD."
        })

    try:
        end_date = date.fromisoformat(raw_end) if raw_end else None
    except ValueError:
        raise ValidationError({
            "end_date": "Invalid date format. Use YYYY-MM-DD."
        })

    if start_date and end_date and start_date > end_date:
        raise ValidationError({
            "date_range": "start_date cannot be after end_date."
        })

    return {
        "format": export_format,
        "start_date": start_date,
        "end_date": end_date,
        "search": (query_params.get("search") or "").strip(),
        "status": (query_params.get("status") or "").strip(),
        "category": (query_params.get("category") or "").strip(),
        "student_id": (query_params.get("student_id") or "").strip(),
        "book_id": (query_params.get("book_id") or "").strip(),
        "department": (query_params.get("department") or "").strip(),
    }


def _parse_int_filter(value, field_name):
    if not value:
        return None
    try:
        return int(value)
    except ValueError:
        raise ValidationError({field_name: f"Invalid {field_name}."})


def _user_display(user):
    if not user:
        return ""
    return user.get_full_name() or user.username


def _student_id_value(user):
    profile = getattr(user, "student_profile", None)
    return profile.student_id if profile else ""


def build_books_report(filters, user):
    qs = (
        Book.objects.select_related("category", "publisher")
        .prefetch_related("authors")
        .annotate(
            total_copies=Count("copies", distinct=True),
            available_copies=Count(
                "copies",
                filter=Q(copies__status=BookCopy.Status.AVAILABLE),
                distinct=True,
            ),
            issued_copies=Count(
                "copies",
                filter=Q(copies__status=BookCopy.Status.ISSUED),
                distinct=True,
            ),
            damaged_copies=Count(
                "copies",
                filter=Q(copies__status=BookCopy.Status.DAMAGED),
                distinct=True,
            ),
            lost_copies=Count(
                "copies",
                filter=Q(copies__status=BookCopy.Status.LOST),
                distinct=True,
            ),
            maintenance_copies=Count(
                "copies",
                filter=Q(copies__status=BookCopy.Status.MAINTENANCE),
                distinct=True,
            ),
        )
        .order_by("title")
    )

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(title__icontains=s)
            | Q(isbn__icontains=s)
            | Q(authors__name__icontains=s)
        ).distinct()

    if filters["category"]:
        cat_id = _parse_int_filter(filters["category"], "category")
        qs = qs.filter(category_id=cat_id)

    if filters["status"]:
        st = filters["status"].lower()
        if st in ["active", "true"]:
            qs = qs.filter(is_active=True)
        elif st in ["inactive", "false"]:
            qs = qs.filter(is_active=False)
        else:
            raise ValidationError({
                "status": "For books report, status must be 'active' or 'inactive'."
            })

    if filters["start_date"]:
        qs = qs.filter(created_at__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(created_at__date__lte=filters["end_date"])

    headers = [
        "Book Title",
        "ISBN",
        "Authors",
        "Category",
        "Publisher",
        "Publication Year",
        "Language",
        "Total Copies",
        "Available",
        "Issued",
        "Damaged",
        "Lost",
        "Maintenance",
        "Status",
    ]

    def row_mapper(book):
        authors = ", ".join(a.name for a in book.authors.all())
        return [
            book.title,
            book.isbn or "",
            authors,
            book.category.name if book.category else "",
            book.publisher.name if book.publisher else "",
            book.publication_year or "",
            book.get_language_display(),
            book.total_copies,
            book.available_copies,
            book.issued_copies,
            book.damaged_copies,
            book.lost_copies,
            book.maintenance_copies,
            "Active" if book.is_active else "Inactive",
        ]

    return {
        "title": "Books Inventory Report",
        "filename": "books_report",
        "sheet_name": "Books Report",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [],
    }


def build_book_copies_report(filters, user):
    qs = BookCopy.objects.select_related("book", "book__category").order_by(
        "accession_number"
    )

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(accession_number__icontains=s)
            | Q(barcode__icontains=s)
            | Q(book__title__icontains=s)
            | Q(book__isbn__icontains=s)
        )

    if filters["book_id"]:
        qs = qs.filter(book_id=_parse_int_filter(filters["book_id"], "book_id"))

    if filters["category"]:
        qs = qs.filter(
            book__category_id=_parse_int_filter(filters["category"], "category")
        )

    if filters["status"]:
        if filters["status"] not in BookCopy.Status.values:
            raise ValidationError({"status": "Invalid book copy status."})
        qs = qs.filter(status=filters["status"])

    if filters["start_date"]:
        qs = qs.filter(created_at__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(created_at__date__lte=filters["end_date"])

    headers = [
        "Accession Number",
        "Barcode",
        "Book Title",
        "ISBN",
        "Copy Status",
        "Shelf Location",
        "Purchase Date",
        "Purchase Price",
        "Active Status",
    ]

    def row_mapper(copy):
        return [
            copy.accession_number,
            copy.barcode or "",
            copy.book.title,
            copy.book.isbn or "",
            copy.status,
            copy.shelf_location,
            copy.purchase_date,
            copy.purchase_price,
            "Active" if copy.is_active else "Inactive",
        ]

    return {
        "title": "Book Copies Report",
        "filename": "book_copies_report",
        "sheet_name": "Book Copies",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [7],
    }


def build_students_report(filters, user):
    qs = (
        User.objects.filter(role=User.Role.STUDENT)
        .select_related("student_profile")
        .order_by("username")
    )

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(first_name__icontains=s)
            | Q(last_name__icontains=s)
            | Q(username__icontains=s)
            | Q(email__icontains=s)
            | Q(student_profile__student_id__icontains=s)
        )

    if filters["department"]:
        qs = qs.filter(
            student_profile__department__icontains=filters["department"]
        )

    if filters["status"]:
        st = filters["status"].lower()
        if st in ["active", "true"]:
            qs = qs.filter(is_active=True)
        elif st in ["inactive", "false"]:
            qs = qs.filter(is_active=False)
        else:
            raise ValidationError({
                "status": "Status must be 'active' or 'inactive'."
            })

    if filters["start_date"]:
        qs = qs.filter(date_joined__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(date_joined__date__lte=filters["end_date"])

    headers = [
        "Student Name",
        "Username",
        "Email",
        "Student ID",
        "Department",
        "Course",
        "Year of Study",
        "Phone",
        "Enrollment Date",
        "Account Status",
    ]

    def row_mapper(stu):
        prof = getattr(stu, "student_profile", None)
        return [
            _user_display(stu),
            stu.username,
            stu.email,
            prof.student_id if prof else "",
            prof.department if prof else "",
            prof.course if prof else "",
            prof.year_of_study if prof and prof.year_of_study else "",
            prof.phone if prof else "",
            prof.enrollment_date if prof else None,
            "Active" if stu.is_active else "Inactive",
        ]

    return {
        "title": "Students Report",
        "filename": "students_report",
        "sheet_name": "Students",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [],
    }


def build_librarians_report(filters, user):
    qs = (
        User.objects.filter(role=User.Role.LIBRARIAN)
        .select_related("librarian_profile")
        .order_by("username")
    )

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(first_name__icontains=s)
            | Q(last_name__icontains=s)
            | Q(username__icontains=s)
            | Q(email__icontains=s)
            | Q(librarian_profile__employee_id__icontains=s)
        )

    if filters["status"]:
        st = filters["status"].lower()
        if st in ["active", "true"]:
            qs = qs.filter(is_active=True)
        elif st in ["inactive", "false"]:
            qs = qs.filter(is_active=False)
        else:
            raise ValidationError({
                "status": "Status must be 'active' or 'inactive'."
            })

    if filters["start_date"]:
        qs = qs.filter(date_joined__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(date_joined__date__lte=filters["end_date"])

    headers = [
        "Librarian Name",
        "Username",
        "Email",
        "Employee ID",
        "Designation",
        "Phone",
        "Joining Date",
        "Account Status",
    ]

    def row_mapper(lib):
        prof = getattr(lib, "librarian_profile", None)
        return [
            _user_display(lib),
            lib.username,
            lib.email,
            prof.employee_id if prof else "",
            prof.designation if prof else "",
            prof.phone if prof else "",
            prof.joining_date if prof else None,
            "Active" if lib.is_active else "Inactive",
        ]

    return {
        "title": "Librarians Report",
        "filename": "librarians_report",
        "sheet_name": "Librarians",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [],
    }


def build_circulation_report(filters, user):
    qs = BookLoan.objects.select_related(
        "student",
        "student__student_profile",
        "book_copy",
        "book_copy__book",
        "issued_by",
        "returned_to",
    ).order_by("-issue_date")

    if user.role == User.Role.STUDENT:
        qs = qs.filter(student=user)
    elif filters["student_id"]:
        qs = qs.filter(
            student_id=_parse_int_filter(filters["student_id"], "student_id")
        )

    if filters["book_id"]:
        qs = qs.filter(
            book_copy__book_id=_parse_int_filter(filters["book_id"], "book_id")
        )

    if filters["status"]:
        if filters["status"] not in BookLoan.Status.values:
            raise ValidationError({"status": "Invalid loan status."})
        qs = qs.filter(status=filters["status"])

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(student__first_name__icontains=s)
            | Q(student__last_name__icontains=s)
            | Q(student__username__icontains=s)
            | Q(student__student_profile__student_id__icontains=s)
            | Q(book_copy__book__title__icontains=s)
            | Q(book_copy__accession_number__icontains=s)
        )

    if filters["start_date"]:
        qs = qs.filter(issue_date__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(issue_date__date__lte=filters["end_date"])

    today = timezone.localdate()
    headers = [
        "Student Name",
        "Student ID",
        "Book Title",
        "Accession Number",
        "Issue Date",
        "Due Date",
        "Return Date",
        "Loan Status",
        "Overdue Days",
        "Issued By",
        "Returned To",
    ]

    def row_mapper(loan):
        return [
            _user_display(loan.student),
            _student_id_value(loan.student),
            loan.book_copy.book.title,
            loan.book_copy.accession_number,
            loan.issue_date,
            loan.due_date,
            loan.return_date,
            loan.status,
            calculate_loan_overdue_days(loan, reference_date=today),
            _user_display(loan.issued_by),
            _user_display(loan.returned_to),
        ]

    return {
        "title": "Circulation Report",
        "filename": "circulation_report",
        "sheet_name": "Circulation",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [],
    }


def build_overdue_report(filters, user):
    today = timezone.localdate()
    qs = (
        BookLoan.objects.select_related(
            "student",
            "student__student_profile",
            "book_copy",
            "book_copy__book",
            "fine",
        )
        .filter(status=BookLoan.Status.ACTIVE, due_date__lt=today)
        .order_by("due_date")
    )

    if user.role == User.Role.STUDENT:
        qs = qs.filter(student=user)
    elif filters["student_id"]:
        qs = qs.filter(
            student_id=_parse_int_filter(filters["student_id"], "student_id")
        )

    if filters["book_id"]:
        qs = qs.filter(
            book_copy__book_id=_parse_int_filter(filters["book_id"], "book_id")
        )

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(student__first_name__icontains=s)
            | Q(student__last_name__icontains=s)
            | Q(student__username__icontains=s)
            | Q(student__student_profile__student_id__icontains=s)
            | Q(book_copy__book__title__icontains=s)
            | Q(book_copy__accession_number__icontains=s)
        )

    if filters["start_date"]:
        qs = qs.filter(due_date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(due_date__lte=filters["end_date"])

    fine_per_day = get_fine_per_day()
    headers = [
        "Student Name",
        "Student ID",
        "Book Title",
        "Accession Number",
        "Issue Date",
        "Due Date",
        "Days Overdue",
        "Applicable Fine",
    ]

    def row_mapper(loan):
        return [
            _user_display(loan.student),
            _student_id_value(loan.student),
            loan.book_copy.book.title,
            loan.book_copy.accession_number,
            loan.issue_date,
            loan.due_date,
            calculate_loan_overdue_days(loan, reference_date=today),
            calculate_loan_outstanding_fine(
                loan, fine_per_day=fine_per_day, reference_date=today
            ),
        ]

    return {
        "title": "Overdue Books Report",
        "filename": "overdue_books_report",
        "sheet_name": "Overdue Books",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [7],
    }


def build_reservations_report(filters, user):
    qs = Reservation.objects.select_related(
        "student",
        "student__student_profile",
        "book",
        "assigned_copy",
    ).order_by("-created_at")

    if user.role == User.Role.STUDENT:
        qs = qs.filter(student=user)
    elif filters["student_id"]:
        qs = qs.filter(
            student_id=_parse_int_filter(filters["student_id"], "student_id")
        )

    if filters["book_id"]:
        qs = qs.filter(book_id=_parse_int_filter(filters["book_id"], "book_id"))

    if filters["status"]:
        if filters["status"] not in Reservation.Status.values:
            raise ValidationError({"status": "Invalid reservation status."})
        qs = qs.filter(status=filters["status"])

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(student__first_name__icontains=s)
            | Q(student__last_name__icontains=s)
            | Q(student__username__icontains=s)
            | Q(student__student_profile__student_id__icontains=s)
            | Q(book__title__icontains=s)
        )

    if filters["start_date"]:
        qs = qs.filter(created_at__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(created_at__date__lte=filters["end_date"])

    headers = [
        "Student Name",
        "Student ID",
        "Book Title",
        "Queue Position",
        "Status",
        "Created Date",
        "Ready Date",
        "Expiry Date",
        "Fulfilled Date",
        "Cancelled Date",
    ]

    def row_mapper(res):
        return [
            _user_display(res.student),
            _student_id_value(res.student),
            res.book.title,
            res.queue_position,
            res.status,
            res.created_at,
            res.ready_at,
            res.expires_at,
            res.fulfilled_at,
            res.cancelled_at,
        ]

    return {
        "title": "Reservations Report",
        "filename": "reservations_report",
        "sheet_name": "Reservations",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [],
    }


def build_fines_report(filters, user):
    qs = (
        Fine.objects.select_related(
            "student",
            "student__student_profile",
            "loan",
            "loan__book_copy",
            "loan__book_copy__book",
        )
        .annotate(payment_count=Count("payments"))
        .order_by("-created_at")
    )

    if user.role == User.Role.STUDENT:
        qs = qs.filter(student=user)
    elif filters["student_id"]:
        qs = qs.filter(
            student_id=_parse_int_filter(filters["student_id"], "student_id")
        )

    if filters["status"]:
        if filters["status"] not in Fine.Status.values:
            raise ValidationError({"status": "Invalid fine status."})
        qs = qs.filter(status=filters["status"])

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(student__first_name__icontains=s)
            | Q(student__last_name__icontains=s)
            | Q(student__username__icontains=s)
            | Q(student__student_profile__student_id__icontains=s)
            | Q(loan__book_copy__book__title__icontains=s)
        )

    if filters["start_date"]:
        qs = qs.filter(created_at__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(created_at__date__lte=filters["end_date"])

    headers = [
        "Student Name",
        "Student ID",
        "Book Title",
        "Loan ID",
        "Fine Amount",
        "Paid Amount",
        "Outstanding Amount",
        "Fine Status",
        "Created Date",
        "Payments Count",
    ]

    def row_mapper(fine):
        outstanding = (
            Decimal("0.00")
            if fine.status == Fine.Status.WAIVED
            else fine.outstanding_amount
        )
        return [
            _user_display(fine.student),
            _student_id_value(fine.student),
            fine.loan.book_copy.book.title,
            f"LOAN-{fine.loan_id}",
            fine.amount,
            fine.paid_amount,
            outstanding,
            fine.status,
            fine.created_at,
            fine.payment_count,
        ]

    return {
        "title": "Fines Report",
        "filename": "fines_report",
        "sheet_name": "Fines",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [4, 5, 6],
    }


def build_fine_payments_report(filters, user):
    qs = FinePayment.objects.select_related(
        "fine",
        "fine__student",
        "fine__student__student_profile",
        "received_by",
    ).order_by("-payment_date")

    if user.role == User.Role.STUDENT:
        qs = qs.filter(fine__student=user)
    elif filters["student_id"]:
        qs = qs.filter(
            fine__student_id=_parse_int_filter(
                filters["student_id"], "student_id"
            )
        )

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(transaction_reference__icontains=s)
            | Q(fine__student__first_name__icontains=s)
            | Q(fine__student__last_name__icontains=s)
            | Q(fine__student__username__icontains=s)
            | Q(fine__student__student_profile__student_id__icontains=s)
        )

    if filters["start_date"]:
        qs = qs.filter(payment_date__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(payment_date__date__lte=filters["end_date"])

    headers = [
        "Payment Reference",
        "Student Name",
        "Fine Reference",
        "Payment Amount",
        "Payment Method",
        "Received By",
        "Payment Date",
    ]

    def row_mapper(payment):
        return [
            payment.transaction_reference or f"PAY-{payment.id}",
            _user_display(payment.fine.student),
            f"FINE-{payment.fine_id}",
            payment.amount,
            payment.payment_method,
            _user_display(payment.received_by),
            payment.payment_date,
        ]

    return {
        "title": "Fine Payments Report",
        "filename": "fine_payments_report",
        "sheet_name": "Fine Payments",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [3],
    }


def build_activity_report(filters, user):
    qs = ActivityLog.objects.select_related("actor").order_by("-created_at")

    if user.role == User.Role.LIBRARIAN:
        qs = qs.exclude(actor__role=User.Role.SUPER_ADMIN)

    if filters["status"]:
        if filters["status"] not in ActivityLog.ActionType.values:
            raise ValidationError({"status": "Invalid activity action type."})
        qs = qs.filter(action=filters["status"])

    if filters["search"]:
        s = filters["search"]
        qs = qs.filter(
            Q(description__icontains=s)
            | Q(actor__username__icontains=s)
            | Q(entity_type__icontains=s)
        )

    if filters["start_date"]:
        qs = qs.filter(created_at__date__gte=filters["start_date"])
    if filters["end_date"]:
        qs = qs.filter(created_at__date__lte=filters["end_date"])

    headers = [
        "Activity Type",
        "Description",
        "User",
        "Entity Type",
        "Entity ID",
        "Timestamp",
    ]

    def row_mapper(log):
        return [
            log.action,
            log.description,
            _user_display(log.actor) or "System",
            log.entity_type,
            log.entity_id,
            log.created_at,
        ]

    return {
        "title": "Library Activity Report",
        "filename": "library_activity_report",
        "sheet_name": "Activity Log",
        "headers": headers,
        "queryset": qs,
        "row_mapper": row_mapper,
        "currency_columns": [],
    }
