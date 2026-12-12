from rest_framework import serializers

from apps.books.models import Book, BookCopy
from apps.circulation.serializers import LoanStudentSummarySerializer
from .models import Reservation
from .services import create_reservation


class ReservationBookSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "title", "isbn"]


class ReservationCopySummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = BookCopy
        fields = ["id", "accession_number", "status"]


class ReservationSerializer(serializers.ModelSerializer):
    student = LoanStudentSummarySerializer(read_only=True)
    book = ReservationBookSummarySerializer(read_only=True)
    assigned_copy = ReservationCopySummarySerializer(read_only=True)

    class Meta:
        model = Reservation
        fields = [
            "id",
            "student",
            "book",
            "assigned_copy",
            "queue_position",
            "status",
            "reserved_at",
            "ready_at",
            "expires_at",
            "fulfilled_at",
            "cancelled_at",
            "created_at",
            "updated_at",
        ]


class ReservationCreateSerializer(serializers.Serializer):
    book_id = serializers.IntegerField(write_only=True)

    def create(self, validated_data):
        return create_reservation(
            student=self.context["request"].user,
            book_id=validated_data["book_id"],
        )

    def to_representation(self, instance):
        return ReservationSerializer(instance, context=self.context).data
