
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from rest_framework import serializers

from apps.books.models import Book, BookCopy
from apps.notifications.services import notify_book_issued
from apps.reservations.models import Reservation
from apps.reservations.services import recalculate_book_queue
from .models import BookLoan, LibrarySettings
from .services import (
    calculate_loan_outstanding_fine,
    calculate_loan_overdue_days,
)


User = get_user_model()


class BookLoanCreateSerializer(serializers.ModelSerializer):
    student_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(
            role=User.Role.STUDENT,
            is_active=True,
        ),
        source="student",
        write_only=True,
    )

    copy_id = serializers.PrimaryKeyRelatedField(
        queryset=BookCopy.objects.all(),
        source="book_copy",
        write_only=True,
    )

    student = serializers.PrimaryKeyRelatedField(read_only=True)
    book_copy = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = BookLoan
        fields = [
            "id",
            "student_id",
            "student",
            "copy_id",
            "book_copy",
            "issued_by",
            "issue_date",
            "due_date",
            "return_date",
            "status",
            "remarks",
        ]

        read_only_fields = [
            "id",
            "student",
            "book_copy",
            "issued_by",
            "issue_date",
            "due_date",
            "return_date",
            "status",
        ]

    @transaction.atomic
    def create(self, validated_data):
        student = validated_data["student"]
        book_copy = validated_data["book_copy"]

        # Lock the student to prevent simultaneous borrowing-limit bypass.
        try:
            student = User.objects.select_for_update().get(
                pk=student.pk,
                role=User.Role.STUDENT,
                is_active=True,
            )
        except User.DoesNotExist:
            raise serializers.ValidationError({
                "student_id": "Student does not exist or is inactive."
            })

        # Lock the physical copy to prevent simultaneous issuance.
        try:
            book_copy = BookCopy.objects.select_for_update().get(
                pk=book_copy.pk
            )
        except BookCopy.DoesNotExist:
            raise serializers.ValidationError({
                "copy_id": "Physical book copy does not exist."
            })

        if not book_copy.is_active:
            raise serializers.ValidationError({
                "copy_id": "This physical copy is inactive."
            })

        if not book_copy.book.is_active:
            raise serializers.ValidationError({
                "copy_id": "This book is inactive."
            })

        if book_copy.status != BookCopy.Status.AVAILABLE:
            raise serializers.ValidationError({
                "copy_id": "This physical copy is not available."
            })

        ready_reservation = (
            Reservation.objects.select_for_update(of=("self",))
            .filter(
                assigned_copy=book_copy,
                status=Reservation.Status.READY,
            )
            .first()
        )
        if ready_reservation is not None:
            if ready_reservation.student_id != student.id:
                raise serializers.ValidationError({
                    "copy_id": (
                        "This physical copy is reserved for another student."
                    )
                })
            if ready_reservation.is_expired:
                raise serializers.ValidationError({
                    "copy_id": (
                        "The reservation for this physical copy has expired."
                    )
                })

        active_loans = BookLoan.objects.filter(
            student=student,
            status=BookLoan.Status.ACTIVE,
        ).count()

        library_settings = LibrarySettings.objects.order_by("pk").first()

        max_books = (
            library_settings.max_books_per_student
            if library_settings
            else 3
        )

        if active_loans >= max_books:
            raise serializers.ValidationError({
                "student_id": (
                    f"Student has reached the borrowing limit "
                    f"of {max_books} books."
                )
            })

        loan_period = (
            library_settings.loan_period_days
            if library_settings
            else 14
        )

        due_date = timezone.localdate() + timedelta(
            days=loan_period
        )

        loan = BookLoan.objects.create(
            student=student,
            book_copy=book_copy,
            issued_by=self.context["request"].user,
            due_date=due_date,
            remarks=validated_data.get("remarks", ""),
            status=BookLoan.Status.ACTIVE,
        )

        book_copy.status = BookCopy.Status.ISSUED
        book_copy.save(update_fields=["status", "updated_at"])

        if ready_reservation is not None:
            book = Book.objects.select_for_update().get(pk=book_copy.book_id)
            ready_reservation.status = Reservation.Status.FULFILLED
            ready_reservation.fulfilled_at = timezone.now()
            ready_reservation.save(
                update_fields=["status", "fulfilled_at", "updated_at"]
            )
            recalculate_book_queue(book)

        notify_book_issued(loan)

        return loan


class LoanStudentSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    student_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "full_name",
            "student_id",
        ]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    def get_student_id(self, obj):
        profile = getattr(obj, "student_profile", None)
        return profile.student_id if profile else None


class BookReturnSerializer(serializers.Serializer):
    remarks = serializers.CharField(required=False, allow_blank=True)


class OverdueLoanSerializer(serializers.ModelSerializer):
    loan_id = serializers.IntegerField(source="id", read_only=True)
    student = LoanStudentSummarySerializer(read_only=True)
    book_title = serializers.CharField(
        source="book_copy.book.title",
        read_only=True,
    )
    isbn = serializers.CharField(
        source="book_copy.book.isbn",
        read_only=True,
    )
    accession_number = serializers.CharField(
        source="book_copy.accession_number",
        read_only=True,
    )
    days_overdue = serializers.SerializerMethodField()
    calculated_fine_amount = serializers.SerializerMethodField()

    class Meta:
        model = BookLoan
        fields = [
            "loan_id",
            "student",
            "book_title",
            "isbn",
            "accession_number",
            "issue_date",
            "due_date",
            "days_overdue",
            "calculated_fine_amount",
        ]

    def get_days_overdue(self, obj):
        reference_date = self.context.get("reference_date")
        return calculate_loan_overdue_days(obj, reference_date=reference_date)

    def get_calculated_fine_amount(self, obj):
        fine_per_day = self.context.get("fine_per_day")
        reference_date = self.context.get("reference_date")
        amount = calculate_loan_outstanding_fine(
            obj,
            fine_per_day=fine_per_day,
            reference_date=reference_date,
        )
        return f"{amount:.2f}"

