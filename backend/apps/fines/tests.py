from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import StudentProfile
from apps.books.models import Author, Book, BookCopy, Category, Publisher
from apps.circulation.models import BookLoan, LibrarySettings
from .models import Fine, FinePayment


User = get_user_model()


class FineBaseTestCase(APITestCase):
    def setUp(self):
        self.super_admin = User.objects.create_user(
            username="superadmin",
            email="superadmin@example.com",
            password="Password123!",
            first_name="Super",
            last_name="Admin",
            role=User.Role.SUPER_ADMIN,
        )
        self.librarian = User.objects.create_user(
            username="librarian1",
            email="librarian1@example.com",
            password="Password123!",
            first_name="Lib",
            last_name="Rarian",
            role=User.Role.LIBRARIAN,
        )
        self.student1 = User.objects.create_user(
            username="student1",
            email="student1@example.com",
            password="Password123!",
            first_name="Alice",
            last_name="Walker",
            role=User.Role.STUDENT,
        )
        StudentProfile.objects.create(
            user=self.student1,
            student_id="STU-201",
            department="CS",
        )
        self.student2 = User.objects.create_user(
            username="student2",
            email="student2@example.com",
            password="Password123!",
            first_name="Bob",
            last_name="Smith",
            role=User.Role.STUDENT,
        )
        StudentProfile.objects.create(
            user=self.student2,
            student_id="STU-202",
            department="IT",
        )

        self.settings_obj = LibrarySettings.objects.create(
            max_books_per_student=3,
            loan_period_days=14,
            renewal_limit=2,
            fine_per_day=Decimal("10.00"),
            reservation_hold_days=2,
            allow_renewals=True,
        )

        self.category = Category.objects.create(name="Databases")
        self.author = Author.objects.create(name="Martin Kleppmann")
        self.publisher = Publisher.objects.create(name="O'Reilly")

        self.book = Book.objects.create(
            title="Designing Data-Intensive Applications",
            isbn="9781449373320",
            category=self.category,
            publisher=self.publisher,
            is_active=True,
        )
        self.book.authors.add(self.author)

        self.copy1 = BookCopy.objects.create(
            book=self.book,
            accession_number="FINE-ACC-001",
            status=BookCopy.Status.ISSUED,
            is_active=True,
        )
        self.copy2 = BookCopy.objects.create(
            book=self.book,
            accession_number="FINE-ACC-002",
            status=BookCopy.Status.ISSUED,
            is_active=True,
        )

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def clear_auth(self):
        self.client.credentials()

    def _create_loan_and_fine(self, student=None, amount="150.00", copy=None):
        student = student or self.student1
        copy = copy or self.copy1
        loan = BookLoan.objects.create(
            student=student,
            book_copy=copy,
            issued_by=self.librarian,
            due_date=timezone.localdate() - timedelta(days=15),
            return_date=timezone.now(),
            returned_to=self.librarian,
            status=BookLoan.Status.RETURNED,
        )
        fine = Fine.objects.create(
            loan=loan,
            student=student,
            amount=Decimal(amount),
            status=Fine.Status.UNPAID,
        )
        return loan, fine


class FineManagementAPITests(FineBaseTestCase):
    def test_01_to_03_overdue_return_creates_fine_and_ontime_does_not(self):
        overdue_loan = BookLoan.objects.create(
            student=self.student1,
            book_copy=self.copy1,
            issued_by=self.librarian,
            due_date=timezone.localdate() - timedelta(days=5),
            status=BookLoan.Status.ACTIVE,
        )
        ontime_loan = BookLoan.objects.create(
            student=self.student2,
            book_copy=self.copy2,
            issued_by=self.librarian,
            due_date=timezone.localdate() + timedelta(days=3),
            status=BookLoan.Status.ACTIVE,
        )

        self.authenticate_as(self.librarian)
        r_overdue = self.client.post(
            reverse("book-return", kwargs={"loan_id": overdue_loan.id}),
            {},
            format="json",
        )
        self.assertEqual(r_overdue.status_code, status.HTTP_200_OK)
        self.assertEqual(r_overdue.data["overdue_days"], 5)
        self.assertEqual(r_overdue.data["fine_amount"], "50.00")
        self.assertEqual(Fine.objects.filter(loan=overdue_loan).count(), 1)

        r_ontime = self.client.post(
            reverse("book-return", kwargs={"loan_id": ontime_loan.id}),
            {},
            format="json",
        )
        self.assertEqual(r_ontime.status_code, status.HTTP_200_OK)
        self.assertEqual(r_ontime.data["overdue_days"], 0)
        self.assertEqual(r_ontime.data["fine_amount"], "0.00")
        self.assertEqual(Fine.objects.filter(loan=ontime_loan).count(), 0)

    def test_04_to_06_fine_list_my_fines_and_detail_permissions(self):
        _, fine1 = self._create_loan_and_fine(
            student=self.student1, amount="100.00", copy=self.copy1
        )
        _, fine2 = self._create_loan_and_fine(
            student=self.student2, amount="80.00", copy=self.copy2
        )

        # Staff can list and search/filter
        self.authenticate_as(self.librarian)
        res_list = self.client.get(
            reverse("fine-list"), {"search": "STU-201", "status": "UNPAID"}
        )
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(res_list.data["count"], 1)
        self.assertEqual(res_list.data["results"][0]["id"], fine1.id)

        # Student cannot access staff fine list
        self.authenticate_as(self.student1)
        self.assertEqual(
            self.client.get(reverse("fine-list")).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Student can access /my/ (sees only own fine)
        my_res = self.client.get(reverse("my-fine-history"))
        self.assertEqual(my_res.status_code, status.HTTP_200_OK)
        self.assertEqual(my_res.data["total_fines"], 1)
        self.assertEqual(my_res.data["unpaid_fines"], 1)
        self.assertEqual(my_res.data["total_outstanding_amount"], "100.00")

        # Detail permissions: own -> 200, other -> 403, staff -> 200
        self.assertEqual(
            self.client.get(
                reverse("fine-detail", kwargs={"pk": fine1.id})
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get(
                reverse("fine-detail", kwargs={"pk": fine2.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.authenticate_as(self.super_admin)
        self.assertEqual(
            self.client.get(
                reverse("fine-detail", kwargs={"pk": fine2.id})
            ).status_code,
            status.HTTP_200_OK,
        )

    def test_07_to_14_full_and_multiple_partial_payments_and_validation(self):
        _, fine = self._create_loan_and_fine(
            student=self.student1, amount="150.00", copy=self.copy1
        )
        pay_url = reverse(
            "fine-payment-list-create", kwargs={"pk": fine.id}
        )
        self.authenticate_as(self.librarian)

        # 11: Zero & negative rejected
        self.assertEqual(
            self.client.post(
                pay_url,
                {"amount": "0.00", "payment_method": "CASH"},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                pay_url,
                {"amount": "-10.00", "payment_method": "CASH"},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # 10: Overpayment rejected
        self.assertEqual(
            self.client.post(
                pay_url,
                {"amount": "151.00", "payment_method": "CASH"},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # 8 & 9: 3 partial payments of 50.00 each
        p1 = self.client.post(
            pay_url,
            {
                "amount": "50.00",
                "payment_method": "CASH",
                "payment_reference": "CASH-001",
            },
            format="json",
        )
        self.assertEqual(p1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(p1.data["fine"]["paid_amount"], "50.00")
        self.assertEqual(p1.data["fine"]["outstanding_amount"], "100.00")
        self.assertEqual(
            p1.data["fine"]["status"], Fine.Status.PARTIALLY_PAID
        )

        p2 = self.client.post(
            pay_url,
            {
                "amount": "50.00",
                "payment_method": "UPI",
                "payment_reference": "UPI-002",
            },
            format="json",
        )
        self.assertEqual(p2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(p2.data["fine"]["paid_amount"], "100.00")
        self.assertEqual(p2.data["fine"]["outstanding_amount"], "50.00")
        self.assertEqual(
            p2.data["fine"]["status"], Fine.Status.PARTIALLY_PAID
        )

        p3 = self.client.post(
            pay_url,
            {
                "amount": "50.00",
                "payment_method": "CARD",
                "payment_reference": "CARD-003",
            },
            format="json",
        )
        self.assertEqual(p3.status_code, status.HTTP_201_CREATED)
        self.assertEqual(p3.data["fine"]["paid_amount"], "150.00")
        self.assertEqual(p3.data["fine"]["outstanding_amount"], "0.00")
        self.assertEqual(p3.data["fine"]["status"], Fine.Status.PAID)

        fine.refresh_from_db()
        self.assertIsNotNone(fine.paid_at)
        self.assertEqual(fine.payments.count(), 3)

        # Full one-time payment on second fine
        _, fine2 = self._create_loan_and_fine(
            student=self.student2, amount="40.00", copy=self.copy2
        )
        p_full = self.client.post(
            reverse("fine-payment-list-create", kwargs={"pk": fine2.id}),
            {"amount": "40.00", "payment_method": "CASH"},
            format="json",
        )
        self.assertEqual(p_full.status_code, status.HTTP_201_CREATED)
        self.assertEqual(p_full.data["fine"]["status"], Fine.Status.PAID)

    def test_12_and_15_to_19_waiver_and_immutable_payment_history(self):
        _, fine = self._create_loan_and_fine(
            student=self.student1, amount="120.00", copy=self.copy1
        )
        pay_url = reverse(
            "fine-payment-list-create", kwargs={"pk": fine.id}
        )
        waive_url = reverse("fine-waive", kwargs={"pk": fine.id})

        # Partial payment first
        self.authenticate_as(self.librarian)
        self.client.post(
            pay_url,
            {
                "amount": "20.00",
                "payment_method": "CASH",
                "payment_reference": "CASH-PART",
            },
            format="json",
        )

        # 16: Librarian & Student cannot waive
        self.assertEqual(
            self.client.post(
                waive_url, {"reason": "Attempt"}, format="json"
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.authenticate_as(self.student1)
        self.assertEqual(
            self.client.post(
                waive_url, {"reason": "Attempt"}, format="json"
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 17: Super Admin with empty reason rejected
        self.authenticate_as(self.super_admin)
        self.assertEqual(
            self.client.post(
                waive_url, {"reason": "   "}, format="json"
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # 15 & 18: Super Admin waives fine, preserving payment history
        w_res = self.client.post(
            waive_url,
            {"reason": "Approved by library administration."},
            format="json",
        )
        self.assertEqual(w_res.status_code, status.HTTP_200_OK)
        self.assertEqual(w_res.data["status"], Fine.Status.WAIVED)
        self.assertEqual(
            w_res.data["waiver_reason"],
            "Approved by library administration.",
        )
        self.assertEqual(w_res.data["waived_by"]["id"], self.super_admin.id)
        self.assertEqual(len(w_res.data["payments"]), 1)

        # 12: Payment against waived fine rejected
        self.authenticate_as(self.librarian)
        self.assertEqual(
            self.client.post(
                pay_url,
                {"amount": "10.00", "payment_method": "CASH"},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # 19: Payment history read-only (no PUT/PATCH/DELETE) & student ownership enforced
        self.assertEqual(
            self.client.put(pay_url, {}, format="json").status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.patch(pay_url, {}, format="json").status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.delete(pay_url).status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.authenticate_as(self.student1)
        self.assertEqual(
            self.client.get(pay_url).status_code, status.HTTP_200_OK
        )
        self.authenticate_as(self.student2)
        self.assertEqual(
            self.client.get(pay_url).status_code, status.HTTP_403_FORBIDDEN
        )

    def test_20_fine_summary_empty_and_populated(self):
        summary_url = reverse("fine-summary")

        # Empty DB
        self.authenticate_as(self.librarian)
        empty_res = self.client.get(summary_url)
        self.assertEqual(empty_res.status_code, status.HTTP_200_OK)
        self.assertEqual(empty_res.data["total_fine_records"], 0)
        self.assertEqual(empty_res.data["total_original_fine_amount"], "0.00")
        self.assertEqual(empty_res.data["total_amount_collected"], "0.00")
        self.assertEqual(empty_res.data["total_outstanding_amount"], "0.00")

        # Populated DB: 100 unpaid + 150 partially paid (50 paid)
        _, f1 = self._create_loan_and_fine(
            student=self.student1, amount="100.00", copy=self.copy1
        )
        _, f2 = self._create_loan_and_fine(
            student=self.student2, amount="150.00", copy=self.copy2
        )
        self.client.post(
            reverse("fine-payment-list-create", kwargs={"pk": f2.id}),
            {"amount": "50.00", "payment_method": "CASH"},
            format="json",
        )

        pop_res = self.client.get(summary_url)
        self.assertEqual(pop_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pop_res.data["total_fine_records"], 2)
        self.assertEqual(pop_res.data["total_original_fine_amount"], "250.00")
        self.assertEqual(pop_res.data["total_amount_collected"], "50.00")
        self.assertEqual(pop_res.data["total_outstanding_amount"], "200.00")
        self.assertEqual(pop_res.data["unpaid_fine_count"], 1)
        self.assertEqual(pop_res.data["partially_paid_fine_count"], 1)
        self.assertEqual(pop_res.data["paid_fine_count"], 0)
        self.assertEqual(pop_res.data["waived_fine_count"], 0)

        # Student cannot access summary
        self.authenticate_as(self.student1)
        self.assertEqual(
            self.client.get(summary_url).status_code, status.HTTP_403_FORBIDDEN
        )
