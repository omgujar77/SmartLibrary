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
from apps.fines.models import Fine
from apps.reservations.models import Reservation
from .models import BookLoan, LibrarySettings


User = get_user_model()


class CirculationBaseTestCase(APITestCase):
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
        self.student = User.objects.create_user(
            username="student1",
            email="student1@example.com",
            password="Password123!",
            first_name="Alice",
            last_name="Walker",
            role=User.Role.STUDENT,
        )
        StudentProfile.objects.create(
            user=self.student,
            student_id="STU-001",
            department="Computer Science",
        )

        self.other_student = User.objects.create_user(
            username="student2",
            email="student2@example.com",
            password="Password123!",
            first_name="Bob",
            last_name="Smith",
            role=User.Role.STUDENT,
        )
        StudentProfile.objects.create(
            user=self.other_student,
            student_id="STU-002",
            department="Mathematics",
        )

        self.inactive_student = User.objects.create_user(
            username="inactive_student",
            email="inactive@example.com",
            password="Password123!",
            first_name="Inactive",
            last_name="Student",
            role=User.Role.STUDENT,
            is_active=False,
        )

        self.settings_obj = LibrarySettings.objects.create(
            max_books_per_student=2,
            loan_period_days=14,
            renewal_limit=2,
            fine_per_day=Decimal("5.00"),
            reservation_hold_days=2,
            allow_renewals=True,
        )

        self.category = Category.objects.create(name="Computer Science")
        self.author = Author.objects.create(name="Robert Martin")
        self.publisher = Publisher.objects.create(name="Prentice Hall")

        self.book = Book.objects.create(
            title="Clean Code",
            isbn="9780132350884",
            category=self.category,
            publisher=self.publisher,
            is_active=True,
        )
        self.book.authors.add(self.author)

        self.inactive_book = Book.objects.create(
            title="Archived Book",
            isbn="9780000000001",
            category=self.category,
            publisher=self.publisher,
            is_active=False,
        )
        self.inactive_book.authors.add(self.author)

        self.copy_available = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-001",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )
        self.copy_available_2 = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-002",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )
        self.copy_available_3 = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-003",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def clear_auth(self):
        self.client.credentials()


class BookIssueAPITests(CirculationBaseTestCase):
    def setUp(self):
        super().setUp()
        self.issue_url = reverse("book-issue")

    def test_01_issue_available_copy_to_active_student(self):
        self.authenticate_as(self.librarian)
        response = self.client.post(
            self.issue_url,
            {
                "student_id": self.student.id,
                "copy_id": self.copy_available.id,
                "remarks": "Issued for academic purposes",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # 14, 15, 16: due date, copy status, loan record
        self.copy_available.refresh_from_db()
        self.assertEqual(self.copy_available.status, BookCopy.Status.ISSUED)

        loan = BookLoan.objects.get(pk=response.data["id"])
        self.assertEqual(loan.student, self.student)
        self.assertEqual(loan.book_copy, self.copy_available)
        self.assertEqual(loan.issued_by, self.librarian)
        self.assertEqual(loan.status, BookLoan.Status.ACTIVE)
        self.assertEqual(loan.remarks, "Issued for academic purposes")
        self.assertEqual(loan.renewal_count, 0)
        expected_due = timezone.localdate() + timedelta(
            days=self.settings_obj.loan_period_days
        )
        self.assertEqual(loan.due_date, expected_due)

    def test_02_issue_same_physical_copy_again_fails(self):
        self.authenticate_as(self.librarian)
        first = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": self.copy_available.id},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        second = self.client.post(
            self.issue_url,
            {
                "student_id": self.other_student.id,
                "copy_id": self.copy_available.id,
            },
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(
            "copy_id" in second.data or "non_field_errors" in second.data
        )
        self.assertEqual(BookLoan.objects.count(), 1)
        self.copy_available.refresh_from_db()
        self.assertEqual(self.copy_available.status, BookCopy.Status.ISSUED)

    def test_03_issue_inactive_physical_copy_fails(self):
        inactive_copy = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-INACT",
            status=BookCopy.Status.AVAILABLE,
            is_active=False,
        )
        self.authenticate_as(self.librarian)
        response = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": inactive_copy.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("copy_id", response.data)
        self.assertEqual(BookLoan.objects.count(), 0)
        inactive_copy.refresh_from_db()
        self.assertEqual(inactive_copy.status, BookCopy.Status.AVAILABLE)

    def test_04_issue_damaged_physical_copy_fails(self):
        damaged_copy = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-DMG",
            status=BookCopy.Status.DAMAGED,
            is_active=True,
        )
        self.authenticate_as(self.librarian)
        response = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": damaged_copy.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(BookLoan.objects.count(), 0)
        damaged_copy.refresh_from_db()
        self.assertEqual(damaged_copy.status, BookCopy.Status.DAMAGED)

    def test_05_issue_lost_physical_copy_fails(self):
        lost_copy = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-LOST",
            status=BookCopy.Status.LOST,
            is_active=True,
        )
        self.authenticate_as(self.librarian)
        response = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": lost_copy.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(BookLoan.objects.count(), 0)
        lost_copy.refresh_from_db()
        self.assertEqual(lost_copy.status, BookCopy.Status.LOST)

    def test_06_issue_maintenance_physical_copy_fails(self):
        maint_copy = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-MAINT",
            status=BookCopy.Status.MAINTENANCE,
            is_active=True,
        )
        self.authenticate_as(self.librarian)
        response = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": maint_copy.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(BookLoan.objects.count(), 0)
        maint_copy.refresh_from_db()
        self.assertEqual(maint_copy.status, BookCopy.Status.MAINTENANCE)

    def test_07_issue_copy_of_inactive_book_fails(self):
        copy_inactive_book = BookCopy.objects.create(
            book=self.inactive_book,
            accession_number="ACC-IB",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )
        self.authenticate_as(self.librarian)
        response = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": copy_inactive_book.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("copy_id", response.data)
        self.assertEqual(BookLoan.objects.count(), 0)
        copy_inactive_book.refresh_from_db()
        self.assertEqual(copy_inactive_book.status, BookCopy.Status.AVAILABLE)

    def test_08_issue_to_inactive_student_fails(self):
        self.authenticate_as(self.librarian)
        response = self.client.post(
            self.issue_url,
            {
                "student_id": self.inactive_student.id,
                "copy_id": self.copy_available.id,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(BookLoan.objects.count(), 0)
        self.copy_available.refresh_from_db()
        self.assertEqual(self.copy_available.status, BookCopy.Status.AVAILABLE)

    def test_09_issue_to_non_student_fails(self):
        self.authenticate_as(self.super_admin)
        response = self.client.post(
            self.issue_url,
            {
                "student_id": self.librarian.id,
                "copy_id": self.copy_available.id,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(BookLoan.objects.count(), 0)

    def test_10_and_11_borrowing_limit_enforced(self):
        self.authenticate_as(self.librarian)
        r1 = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": self.copy_available.id},
            format="json",
        )
        r2 = self.client.post(
            self.issue_url,
            {
                "student_id": self.student.id,
                "copy_id": self.copy_available_2.id,
            },
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r2.status_code, status.HTTP_201_CREATED)

        r3 = self.client.post(
            self.issue_url,
            {
                "student_id": self.student.id,
                "copy_id": self.copy_available_3.id,
            },
            format="json",
        )
        self.assertEqual(r3.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("student_id", r3.data)
        self.assertEqual(BookLoan.objects.count(), 2)
        self.copy_available_3.refresh_from_db()
        self.assertEqual(
            self.copy_available_3.status, BookCopy.Status.AVAILABLE
        )

    def test_12_issue_with_student_token_forbidden(self):
        self.authenticate_as(self.student)
        response = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": self.copy_available.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(BookLoan.objects.count(), 0)

    def test_13_issue_unauthenticated_unauthorized(self):
        self.clear_auth()
        response = self.client.post(
            self.issue_url,
            {"student_id": self.student.id, "copy_id": self.copy_available.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(BookLoan.objects.count(), 0)


class BookReturnAPITests(CirculationBaseTestCase):
    def _create_active_loan(self, due_date=None, copy=None):
        copy = copy or self.copy_available
        copy.status = BookCopy.Status.ISSUED
        copy.save(update_fields=["status"])
        return BookLoan.objects.create(
            student=self.student,
            book_copy=copy,
            issued_by=self.librarian,
            due_date=due_date or (timezone.localdate() + timedelta(days=7)),
            status=BookLoan.Status.ACTIVE,
        )

    def test_return_active_non_overdue_loan(self):
        loan = self._create_active_loan()
        self.authenticate_as(self.librarian)
        url = reverse("book-return", kwargs={"loan_id": loan.id})
        response = self.client.post(
            url, {"remarks": "Returned in good condition"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["loan_id"], loan.id)
        self.assertEqual(response.data["status"], BookLoan.Status.RETURNED)
        self.assertEqual(response.data["overdue_days"], 0)
        self.assertEqual(response.data["fine_amount"], "0.00")
        self.assertIsNone(response.data["fine_id"])

        loan.refresh_from_db()
        self.copy_available.refresh_from_db()
        self.assertEqual(loan.status, BookLoan.Status.RETURNED)
        self.assertEqual(loan.returned_to, self.librarian)
        self.assertIsNotNone(loan.return_date)
        self.assertEqual(
            self.copy_available.status, BookCopy.Status.AVAILABLE
        )
        self.assertEqual(Fine.objects.count(), 0)

    def test_return_overdue_loan_creates_fine(self):
        overdue_days = 4
        loan = self._create_active_loan(
            due_date=timezone.localdate() - timedelta(days=overdue_days)
        )
        self.authenticate_as(self.super_admin)
        url = reverse("book-return", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["overdue_days"], overdue_days)
        self.assertEqual(response.data["fine_amount"], "20.00")
        self.assertIsNotNone(response.data["fine_id"])

        fine = Fine.objects.get(loan=loan)
        self.assertEqual(fine.amount, Decimal("20.00"))
        self.assertEqual(fine.student, self.student)
        self.assertEqual(fine.status, Fine.Status.UNPAID)

    def test_return_already_returned_loan_rejected(self):
        loan = self._create_active_loan()
        self.authenticate_as(self.librarian)
        url = reverse("book-return", kwargs={"loan_id": loan.id})
        self.assertEqual(
            self.client.post(url, {}, format="json").status_code,
            status.HTTP_200_OK,
        )
        second = self.client.post(url, {}, format="json")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)

    def test_return_lost_loan_rejected(self):
        loan = self._create_active_loan()
        loan.status = BookLoan.Status.LOST
        loan.save(update_fields=["status"])
        self.authenticate_as(self.librarian)
        url = reverse("book-return", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_return_inactive_copy_does_not_become_available(self):
        loan = self._create_active_loan()
        self.copy_available.is_active = False
        self.copy_available.save(update_fields=["is_active"])

        self.authenticate_as(self.librarian)
        url = reverse("book-return", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        loan.refresh_from_db()
        self.copy_available.refresh_from_db()
        self.assertEqual(loan.status, BookLoan.Status.RETURNED)
        self.assertNotEqual(
            self.copy_available.status, BookCopy.Status.AVAILABLE
        )

    def test_return_copy_of_inactive_book_does_not_become_available(self):
        inactive_book_copy = BookCopy.objects.create(
            book=self.inactive_book,
            accession_number="ACC-IB-2",
            status=BookCopy.Status.ISSUED,
            is_active=True,
        )
        loan = BookLoan.objects.create(
            student=self.student,
            book_copy=inactive_book_copy,
            issued_by=self.librarian,
            due_date=timezone.localdate() + timedelta(days=5),
            status=BookLoan.Status.ACTIVE,
        )
        self.authenticate_as(self.librarian)
        url = reverse("book-return", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        inactive_book_copy.refresh_from_db()
        self.assertNotEqual(
            inactive_book_copy.status, BookCopy.Status.AVAILABLE
        )

    def test_return_nonexistent_loan_returns_404(self):
        self.authenticate_as(self.librarian)
        url = reverse("book-return", kwargs={"loan_id": 999999})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_return_permissions(self):
        loan = self._create_active_loan()
        url = reverse("book-return", kwargs={"loan_id": loan.id})

        self.clear_auth()
        self.assertEqual(
            self.client.post(url, {}, format="json").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.authenticate_as(self.student)
        self.assertEqual(
            self.client.post(url, {}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )


class BookRenewAPITests(CirculationBaseTestCase):
    def _create_active_loan(self, due_date=None, renewal_count=0):
        self.copy_available.status = BookCopy.Status.ISSUED
        self.copy_available.save(update_fields=["status"])
        return BookLoan.objects.create(
            student=self.student,
            book_copy=self.copy_available,
            issued_by=self.librarian,
            due_date=due_date or (timezone.localdate() + timedelta(days=5)),
            status=BookLoan.Status.ACTIVE,
            renewal_count=renewal_count,
        )

    def test_renew_active_loan_success(self):
        loan = self._create_active_loan()
        previous_due = loan.due_date
        self.authenticate_as(self.librarian)
        url = reverse("book-renew", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        expected_new_due = previous_due + timedelta(
            days=self.settings_obj.loan_period_days
        )
        self.assertEqual(response.data["loan_id"], loan.id)
        self.assertEqual(response.data["previous_due_date"], previous_due)
        self.assertEqual(response.data["new_due_date"], expected_new_due)
        self.assertEqual(response.data["renewal_count"], 1)
        self.assertEqual(response.data["remaining_renewals"], 1)

        loan.refresh_from_db()
        self.assertEqual(loan.due_date, expected_new_due)
        self.assertEqual(loan.renewal_count, 1)

    def test_renew_exceeding_limit_rejected(self):
        loan = self._create_active_loan(
            renewal_count=self.settings_obj.renewal_limit
        )
        self.authenticate_as(self.librarian)
        url = reverse("book-renew", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_renew_overdue_loan_rejected(self):
        loan = self._create_active_loan(
            due_date=timezone.localdate() - timedelta(days=1)
        )
        self.authenticate_as(self.librarian)
        url = reverse("book-renew", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_renew_returned_and_lost_loans_rejected(self):
        loan = self._create_active_loan()
        url = reverse("book-renew", kwargs={"loan_id": loan.id})
        self.authenticate_as(self.librarian)

        loan.status = BookLoan.Status.RETURNED
        loan.save(update_fields=["status"])
        self.assertEqual(
            self.client.post(url, {}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        loan.status = BookLoan.Status.LOST
        loan.save(update_fields=["status"])
        self.assertEqual(
            self.client.post(url, {}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_renew_when_disabled_in_settings_rejected(self):
        self.settings_obj.allow_renewals = False
        self.settings_obj.save(update_fields=["allow_renewals"])
        loan = self._create_active_loan()
        self.authenticate_as(self.super_admin)
        url = reverse("book-renew", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_renew_when_student_inactive_rejected(self):
        loan = self._create_active_loan()
        self.student.is_active = False
        self.student.save(update_fields=["is_active"])
        self.authenticate_as(self.librarian)
        url = reverse("book-renew", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_renew_blocked_by_active_reservation(self):
        loan = self._create_active_loan()
        Reservation.objects.create(
            student=self.other_student,
            book=self.book,
            queue_position=1,
            status=Reservation.Status.WAITING,
        )
        self.authenticate_as(self.librarian)
        url = reverse("book-renew", kwargs={"loan_id": loan.id})
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_renew_permissions(self):
        loan = self._create_active_loan()
        url = reverse("book-renew", kwargs={"loan_id": loan.id})

        self.clear_auth()
        self.assertEqual(
            self.client.post(url, {}, format="json").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.authenticate_as(self.student)
        self.assertEqual(
            self.client.post(url, {}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )


class OverdueTrackingAPITests(CirculationBaseTestCase):
    def setUp(self):
        super().setUp()
        today = timezone.localdate()

        # 3 days overdue (1-7 bucket) -> 3 * 5 = 15.00
        self.copy_available.status = BookCopy.Status.ISSUED
        self.copy_available.save(update_fields=["status"])
        self.loan_3d = BookLoan.objects.create(
            student=self.student,
            book_copy=self.copy_available,
            issued_by=self.librarian,
            due_date=today - timedelta(days=3),
            status=BookLoan.Status.ACTIVE,
        )

        # 10 days overdue (8-30 bucket) -> 10 * 5 = 50.00, with existing Fine (20.00 paid -> 30.00 outstanding)
        self.copy_available_2.status = BookCopy.Status.ISSUED
        self.copy_available_2.save(update_fields=["status"])
        self.loan_10d = BookLoan.objects.create(
            student=self.other_student,
            book_copy=self.copy_available_2,
            issued_by=self.librarian,
            due_date=today - timedelta(days=10),
            status=BookLoan.Status.ACTIVE,
        )
        Fine.objects.create(
            loan=self.loan_10d,
            student=self.other_student,
            amount=Decimal("50.00"),
            paid_amount=Decimal("20.00"),
            status=Fine.Status.PARTIALLY_PAID,
        )

        # 35 days overdue (>30 bucket) -> 35 * 5 = 175.00
        self.copy_available_3.status = BookCopy.Status.ISSUED
        self.copy_available_3.save(update_fields=["status"])
        self.loan_35d = BookLoan.objects.create(
            student=self.student,
            book_copy=self.copy_available_3,
            issued_by=self.librarian,
            due_date=today - timedelta(days=35),
            status=BookLoan.Status.ACTIVE,
        )

        # Non-overdue active loan (should NOT be in overdue list)
        self.copy_4 = BookCopy.objects.create(
            book=self.book,
            accession_number="ACC-004",
            status=BookCopy.Status.ISSUED,
        )
        self.loan_not_overdue = BookLoan.objects.create(
            student=self.other_student,
            book_copy=self.copy_4,
            issued_by=self.librarian,
            due_date=today + timedelta(days=5),
            status=BookLoan.Status.ACTIVE,
        )

    def test_overdue_list_search_ordering_and_no_side_effects(self):
        self.authenticate_as(self.librarian)
        url = reverse("overdue-list")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 3)

        # Ordering by overdue_days descending
        res_desc = self.client.get(url, {"ordering": "-overdue_days"})
        self.assertEqual(res_desc.status_code, status.HTTP_200_OK)
        days_list = [r["days_overdue"] for r in res_desc.data["results"]]
        self.assertEqual(days_list, [35, 10, 3])

        # Search by student_id
        res_search = self.client.get(url, {"search": "STU-002"})
        self.assertEqual(res_search.status_code, status.HTTP_200_OK)
        self.assertEqual(res_search.data["count"], 1)
        self.assertEqual(
            res_search.data["results"][0]["calculated_fine_amount"], "30.00"
        )

        # Ensure no new Fine records were created and loan statuses remain ACTIVE
        self.assertEqual(Fine.objects.count(), 1)
        self.loan_3d.refresh_from_db()
        self.assertEqual(self.loan_3d.status, BookLoan.Status.ACTIVE)

    def test_overdue_summary(self):
        self.authenticate_as(self.super_admin)
        url = reverse("overdue-summary")
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["total_active_loans"], 4)
        self.assertEqual(response.data["total_overdue_loans"], 3)
        self.assertEqual(response.data["overdue_1_to_7_days"], 1)
        self.assertEqual(response.data["overdue_8_to_30_days"], 1)
        self.assertEqual(response.data["overdue_more_than_30_days"], 1)
        # 15.00 + 30.00 + 175.00 = 220.00
        self.assertEqual(
            response.data["total_outstanding_overdue_fine"], "220.00"
        )

    def test_overdue_endpoints_permissions(self):
        for name in ["overdue-list", "overdue-summary"]:
            url = reverse(name)
            self.clear_auth()
            self.assertEqual(
                self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED
            )
            self.authenticate_as(self.student)
            self.assertEqual(
                self.client.get(url).status_code, status.HTTP_403_FORBIDDEN
            )
