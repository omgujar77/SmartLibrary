from decimal import Decimal

from django.db.models import Count, DecimalField, F, Q, Sum
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404

from rest_framework import filters, generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsSuperAdmin, IsSuperAdminOrLibrarian
from .models import Fine, FinePayment
from .pagination import FinePagination
from .serializers import (
    FineDetailSerializer,
    FineListSerializer,
    FinePaymentCreateSerializer,
    FinePaymentSerializer,
    FineWaiveSerializer,
)
from .services import record_fine_payment, waive_fine


class FineListView(generics.ListAPIView):
    serializer_class = FineListSerializer
    pagination_class = FinePagination
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "student__first_name",
        "student__last_name",
        "student__username",
        "student__student_profile__student_id",
        "loan__book_copy__book__title",
        "loan__book_copy__book__isbn",
    ]
    ordering_fields = ["amount", "created_at", "issued_at", "paid_amount"]
    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = Fine.objects.select_related(
            "student",
            "student__student_profile",
            "loan",
            "loan__book_copy",
            "loan__book_copy__book",
        )

        status_value = self.request.query_params.get("status")
        student_id = self.request.query_params.get("student")

        if status_value:
            if status_value not in Fine.Status.values:
                raise ValidationError({"status": "Invalid fine status."})
            queryset = queryset.filter(status=status_value)

        if student_id:
            queryset = queryset.filter(student_id=student_id)

        return queryset


class FineDetailView(generics.RetrieveAPIView):
    serializer_class = FineDetailSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        queryset = Fine.objects.select_related(
            "student",
            "student__student_profile",
            "loan",
            "loan__book_copy",
            "loan__book_copy__book",
            "waived_by",
        ).prefetch_related("payments__received_by")

        fine = get_object_or_404(queryset, pk=self.kwargs["pk"])

        is_staff = self.request.user.role in [
            User.Role.SUPER_ADMIN,
            User.Role.LIBRARIAN,
        ]
        if not is_staff and fine.student_id != self.request.user.id:
            raise PermissionDenied(
                "You do not have permission to view this fine."
            )

        return fine


class FinePaymentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]
        return [IsAuthenticated()]

    def get(self, request, pk):
        fine = get_object_or_404(Fine, pk=pk)
        is_staff = request.user.role in [
            User.Role.SUPER_ADMIN,
            User.Role.LIBRARIAN,
        ]
        if not is_staff and fine.student_id != request.user.id:
            raise PermissionDenied(
                "You do not have permission to view payments for this fine."
            )

        payments = (
            FinePayment.objects.select_related("received_by")
            .filter(fine=fine)
            .order_by("-payment_date")
        )
        serializer = FinePaymentSerializer(payments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, pk):
        serializer = FinePaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        fine, payment = record_fine_payment(
            fine_id=pk,
            amount=serializer.validated_data["amount"],
            payment_method=serializer.validated_data["payment_method"],
            transaction_reference=serializer.validated_data.get(
                "payment_reference", ""
            ),
            remarks=serializer.validated_data.get("remarks", ""),
            received_by=request.user,
        )

        return Response(
            {
                "payment": FinePaymentSerializer(payment).data,
                "fine": FineListSerializer(fine).data,
            },
            status=status.HTTP_201_CREATED,
        )


class FineWaiveView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, pk):
        serializer = FineWaiveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        fine = waive_fine(
            fine_id=pk,
            waived_by=request.user,
            reason=serializer.validated_data["reason"],
        )
        return Response(
            FineDetailSerializer(fine).data,
            status=status.HTTP_200_OK,
        )


class MyFineHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        fines_qs = (
            Fine.objects.select_related(
                "student",
                "student__student_profile",
                "loan",
                "loan__book_copy",
                "loan__book_copy__book",
            )
            .filter(student=request.user)
            .order_by("-created_at")
        )

        stats = fines_qs.aggregate(
            total_fines=Count("id"),
            unpaid_fines=Count("id", filter=Q(status=Fine.Status.UNPAID)),
            partially_paid_fines=Count(
                "id", filter=Q(status=Fine.Status.PARTIALLY_PAID)
            ),
            paid_fines=Count("id", filter=Q(status=Fine.Status.PAID)),
            waived_fines=Count("id", filter=Q(status=Fine.Status.WAIVED)),
            total_outstanding_amount=Coalesce(
                Sum(
                    F("amount") - F("paid_amount"),
                    filter=~Q(status=Fine.Status.WAIVED),
                ),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
        )

        payments_qs = (
            FinePayment.objects.select_related("received_by")
            .filter(fine__student=request.user)
            .order_by("-payment_date")
        )

        return Response(
            {
                "total_fines": stats["total_fines"],
                "unpaid_fines": stats["unpaid_fines"],
                "partially_paid_fines": stats["partially_paid_fines"],
                "paid_fines": stats["paid_fines"],
                "waived_fines": stats["waived_fines"],
                "total_outstanding_amount": (
                    f"{stats['total_outstanding_amount']:.2f}"
                ),
                "fines": FineListSerializer(fines_qs, many=True).data,
                "payment_history": FinePaymentSerializer(
                    payments_qs, many=True
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class FineSummaryView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        summary = Fine.objects.aggregate(
            total_fine_records=Count("id"),
            total_original_fine_amount=Coalesce(
                Sum("amount"),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
            total_amount_collected=Coalesce(
                Sum("paid_amount"),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
            total_outstanding_amount=Coalesce(
                Sum(
                    F("amount") - F("paid_amount"),
                    filter=~Q(status=Fine.Status.WAIVED),
                ),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
            unpaid_fine_count=Count(
                "id", filter=Q(status=Fine.Status.UNPAID)
            ),
            partially_paid_fine_count=Count(
                "id", filter=Q(status=Fine.Status.PARTIALLY_PAID)
            ),
            paid_fine_count=Count("id", filter=Q(status=Fine.Status.PAID)),
            waived_fine_count=Count(
                "id", filter=Q(status=Fine.Status.WAIVED)
            ),
        )

        return Response(
            {
                "total_fine_records": summary["total_fine_records"],
                "total_original_fine_amount": (
                    f"{summary['total_original_fine_amount']:.2f}"
                ),
                "total_amount_collected": (
                    f"{summary['total_amount_collected']:.2f}"
                ),
                "total_outstanding_amount": (
                    f"{summary['total_outstanding_amount']:.2f}"
                ),
                "unpaid_fine_count": summary["unpaid_fine_count"],
                "partially_paid_fine_count": summary[
                    "partially_paid_fine_count"
                ],
                "paid_fine_count": summary["paid_fine_count"],
                "waived_fine_count": summary["waived_fine_count"],
            },
            status=status.HTTP_200_OK,
        )
