from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.circulation.models import BookLoan
from apps.circulation.serializers import LoanStudentSummarySerializer
from .models import Fine, FinePayment


User = get_user_model()


class StaffUserSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "full_name"]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username


class FinePaymentSerializer(serializers.ModelSerializer):
    fine_id = serializers.IntegerField(read_only=True)
    payment_reference = serializers.CharField(
        source="transaction_reference",
        read_only=True,
    )
    received_by = StaffUserSummarySerializer(read_only=True)

    class Meta:
        model = FinePayment
        fields = [
            "id",
            "fine_id",
            "amount",
            "payment_method",
            "payment_reference",
            "received_by",
            "payment_date",
            "remarks",
        ]


class FineLoanSummarySerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(
        source="book_copy.book.title",
        read_only=True,
    )
    accession_number = serializers.CharField(
        source="book_copy.accession_number",
        read_only=True,
    )

    class Meta:
        model = BookLoan
        fields = [
            "id",
            "issue_date",
            "due_date",
            "return_date",
            "status",
            "book_title",
            "accession_number",
        ]


class FineListSerializer(serializers.ModelSerializer):
    loan_id = serializers.IntegerField(read_only=True)
    student = LoanStudentSummarySerializer(read_only=True)
    book_title = serializers.CharField(
        source="loan.book_copy.book.title",
        read_only=True,
    )
    accession_number = serializers.CharField(
        source="loan.book_copy.accession_number",
        read_only=True,
    )
    outstanding_amount = serializers.SerializerMethodField()

    class Meta:
        model = Fine
        fields = [
            "id",
            "loan_id",
            "student",
            "book_title",
            "accession_number",
            "amount",
            "paid_amount",
            "outstanding_amount",
            "status",
            "created_at",
        ]

    def get_outstanding_amount(self, obj):
        if obj.status == Fine.Status.WAIVED:
            return "0.00"
        return f"{Decimal(obj.outstanding_amount):.2f}"


class FineDetailSerializer(FineListSerializer):
    loan = FineLoanSummarySerializer(read_only=True)
    payments = FinePaymentSerializer(many=True, read_only=True)
    waived_by = StaffUserSummarySerializer(read_only=True)

    class Meta(FineListSerializer.Meta):
        fields = FineListSerializer.Meta.fields + [
            "reason",
            "issued_at",
            "paid_at",
            "waived_at",
            "waived_by",
            "waiver_reason",
            "remarks",
            "loan",
            "payments",
        ]


class FinePaymentCreateSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    payment_method = serializers.ChoiceField(
        choices=FinePayment.PaymentMethod.choices,
        default=FinePayment.PaymentMethod.CASH,
    )
    payment_reference = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=100,
        default="",
    )
    remarks = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
    )


class FineWaiveSerializer(serializers.Serializer):
    reason = serializers.CharField(required=True, allow_blank=True)
