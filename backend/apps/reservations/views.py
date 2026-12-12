from django.db.models import Count, Q
from django.shortcuts import get_object_or_404

from rest_framework import filters, generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsStudent, IsSuperAdminOrLibrarian
from .models import Reservation
from .pagination import ReservationPagination
from .serializers import ReservationCreateSerializer, ReservationSerializer
from .services import cancel_reservation


class ReservationListCreateView(generics.ListCreateAPIView):
    pagination_class = ReservationPagination
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "student__first_name",
        "student__last_name",
        "student__username",
        "student__student_profile__student_id",
        "book__title",
        "book__isbn",
    ]
    ordering_fields = ["queue_position", "created_at", "reserved_at"]
    ordering = ["queue_position", "created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsStudent()]
        return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return ReservationCreateSerializer
        return ReservationSerializer

    def get_queryset(self):
        queryset = Reservation.objects.select_related(
            "student",
            "student__student_profile",
            "book",
            "assigned_copy",
        )

        status_value = self.request.query_params.get("status")
        book_id = self.request.query_params.get("book")

        if status_value:
            if status_value not in Reservation.Status.values:
                raise ValidationError({"status": "Invalid reservation status."})
            queryset = queryset.filter(status=status_value)

        if book_id:
            queryset = queryset.filter(book_id=book_id)

        return queryset


class MyReservationListView(generics.ListAPIView):
    serializer_class = ReservationSerializer
    pagination_class = ReservationPagination
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["book__title"]
    ordering_fields = ["created_at", "reserved_at", "queue_position"]
    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = Reservation.objects.select_related(
            "student",
            "student__student_profile",
            "book",
            "assigned_copy",
        ).filter(student=self.request.user)

        status_value = self.request.query_params.get("status")
        if status_value:
            if status_value not in Reservation.Status.values:
                raise ValidationError({"status": "Invalid reservation status."})
            queryset = queryset.filter(status=status_value)

        return queryset


class ReservationDetailView(generics.RetrieveAPIView):
    serializer_class = ReservationSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        queryset = Reservation.objects.select_related(
            "student",
            "student__student_profile",
            "book",
            "assigned_copy",
        )
        obj = get_object_or_404(queryset, pk=self.kwargs["pk"])

        is_staff = self.request.user.role in [
            User.Role.SUPER_ADMIN,
            User.Role.LIBRARIAN,
        ]
        if not is_staff and obj.student_id != self.request.user.id:
            raise PermissionDenied(
                "You do not have permission to view this reservation."
            )

        return obj


class ReservationCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        reservation, reassigned = cancel_reservation(
            reservation_id=pk,
            actor=request.user,
        )
        data = ReservationSerializer(reservation).data
        data["reassigned_reservation_id"] = (
            reassigned.id if reassigned is not None else None
        )
        return Response(data, status=status.HTTP_200_OK)


class ReservationSummaryView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        summary = Reservation.objects.aggregate(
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
            books_with_active_waiting_queues=Count(
                "book",
                filter=Q(status=Reservation.Status.WAITING),
                distinct=True,
            ),
        )
        return Response(summary, status=status.HTTP_200_OK)
