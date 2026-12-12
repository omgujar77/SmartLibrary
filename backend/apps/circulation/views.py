
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Q
from django.utils import timezone

from rest_framework import filters, generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsSuperAdminOrLibrarian
from .models import BookLoan
from .pagination import CirculationPagination
from .serializers import (
    BookLoanCreateSerializer,
    BookReturnSerializer,
    LoanStudentSummarySerializer,
    OverdueLoanSerializer,
)
from .services import (
    calculate_loan_outstanding_fine,
    get_fine_per_day,
    renew_book_loan,
    return_book_loan,
)


class BookIssueView(generics.CreateAPIView):
    queryset = BookLoan.objects.all()
    serializer_class = BookLoanCreateSerializer
    permission_classes = [
        IsAuthenticated,
        IsSuperAdminOrLibrarian,
    ]


class BookReturnView(APIView):
    permission_classes = [
        IsAuthenticated,
        IsSuperAdminOrLibrarian,
    ]

    def post(self, request, loan_id):
        serializer = BookReturnSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        loan, overdue_days, fine_amount, fine = return_book_loan(
            loan_id=loan_id,
            returned_by=request.user,
            remarks=serializer.validated_data.get("remarks"),
        )

        return Response(
            {
                "loan_id": loan.id,
                "student": LoanStudentSummarySerializer(loan.student).data,
                "book_title": loan.book_copy.book.title,
                "accession_number": loan.book_copy.accession_number,
                "issue_date": loan.issue_date,
                "due_date": loan.due_date,
                "return_date": loan.return_date,
                "status": loan.status,
                "overdue_days": overdue_days,
                "fine_amount": f"{fine_amount:.2f}",
                "fine_id": fine.id if fine else None,
            },
            status=status.HTTP_200_OK,
        )


class BookRenewView(APIView):
    permission_classes = [
        IsAuthenticated,
        IsSuperAdminOrLibrarian,
    ]

    def post(self, request, loan_id):
        loan, previous_due_date, new_due_date, remaining_renewals = (
            renew_book_loan(loan_id=loan_id)
        )

        return Response(
            {
                "loan_id": loan.id,
                "student": LoanStudentSummarySerializer(loan.student).data,
                "book_title": loan.book_copy.book.title,
                "previous_due_date": previous_due_date,
                "new_due_date": new_due_date,
                "renewal_count": loan.renewal_count,
                "remaining_renewals": remaining_renewals,
            },
            status=status.HTTP_200_OK,
        )


class OverdueOrderingFilter(filters.OrderingFilter):
    """Maps virtual `overdue_days` ordering onto `due_date`."""

    OVERDUE_DAYS_MAP = {
        "overdue_days": "-due_date",
        "-overdue_days": "due_date",
    }

    def get_ordering(self, request, queryset, view):
        ordering = super().get_ordering(request, queryset, view)
        if not ordering:
            return ordering
        return [self.OVERDUE_DAYS_MAP.get(term, term) for term in ordering]


class OverdueLoanListView(generics.ListAPIView):
    serializer_class = OverdueLoanSerializer
    pagination_class = CirculationPagination
    permission_classes = [
        IsAuthenticated,
        IsSuperAdminOrLibrarian,
    ]
    filter_backends = [
        filters.SearchFilter,
        OverdueOrderingFilter,
    ]
    search_fields = [
        "student__first_name",
        "student__last_name",
        "student__username",
        "student__student_profile__student_id",
        "book_copy__book__title",
        "book_copy__book__isbn",
        "book_copy__accession_number",
    ]
    ordering_fields = ["due_date", "overdue_days"]
    ordering = ["due_date"]

    def get_queryset(self):
        today = timezone.localdate()
        return BookLoan.objects.select_related(
            "student",
            "student__student_profile",
            "book_copy",
            "book_copy__book",
            "fine",
        ).filter(
            status=BookLoan.Status.ACTIVE,
            due_date__lt=today,
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["reference_date"] = timezone.localdate()
        context["fine_per_day"] = get_fine_per_day()
        return context


class OverdueSummaryView(APIView):
    permission_classes = [
        IsAuthenticated,
        IsSuperAdminOrLibrarian,
    ]

    def get(self, request):
        today = timezone.localdate()
        seven_days_ago = today - timedelta(days=7)
        thirty_days_ago = today - timedelta(days=30)

        active_qs = BookLoan.objects.filter(status=BookLoan.Status.ACTIVE)
        total_active_loans = active_qs.count()
        overdue_qs = active_qs.filter(due_date__lt=today)

        counts = overdue_qs.aggregate(
            total_overdue_loans=Count("id"),
            overdue_1_to_7_days=Count(
                "id",
                filter=Q(due_date__gte=seven_days_ago),
            ),
            overdue_8_to_30_days=Count(
                "id",
                filter=Q(
                    due_date__lt=seven_days_ago,
                    due_date__gte=thirty_days_ago,
                ),
            ),
            overdue_more_than_30_days=Count(
                "id",
                filter=Q(due_date__lt=thirty_days_ago),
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

        return Response(
            {
                "total_active_loans": total_active_loans,
                "total_overdue_loans": counts["total_overdue_loans"],
                "overdue_1_to_7_days": counts["overdue_1_to_7_days"],
                "overdue_8_to_30_days": counts["overdue_8_to_30_days"],
                "overdue_more_than_30_days": counts[
                    "overdue_more_than_30_days"
                ],
                "total_outstanding_overdue_fine": (
                    f"{total_outstanding_fine:.2f}"
                ),
            },
            status=status.HTTP_200_OK,
        )

