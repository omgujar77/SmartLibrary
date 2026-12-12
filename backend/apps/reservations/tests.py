from datetime import timedelta
from decimal import Decimal
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import StudentProfile
from apps.books.models import Author, Book, BookCopy, Category, Publisher
from apps.circulation.models import BookLoan, LibrarySettings
from .models import Reservation
from .services import create_reservation, expire_due_reservations


User = get_user_model()


class ReservationBaseTestCase(APITestCase):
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
            student_id="STU-101",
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
            student_id="STU-102",
            department="IT",
        )

        self.student3 = User.objects.create_user(
            username="student3",
            email="student3@example.com",
            password="Password123!",
            first_name="Carol",
            last_name="Jones",
            role=User.Role.STUDENT,
        )
        StudentProfile.objects.create(
            user=self.student3,
            student_id="STU-103",
            department="Math",
        )

        self.inactive_student = User.objects.create_user(
            username="inactive_student",
            email="inactive@example.com",
            password="Password123!",
            role=User.Role.STUDENT,
            is_active=False,
        )

        self.settings_obj = LibrarySettings.objects.create(
            max_books_per_student=3,
            loan_period_days=14,
            renewal_limit=2,
            fine_per_day=Decimal("5.00"),
            reservation_hold_days=2,
            allow_renewals=True,
        )

        self.category = Category.objects.create(name="Software Engineering")
        self.author = Author.objects.create(name="Martin Fowler")
        self.publisher = Publisher.objects.create(name="Addison-Wesley")

        self.book = Book.objects.create(
            title="Refactoring",
            isbn="9780134757599",
            category=self.category,
            publisher=self.publisher,
            is_active=True,
        )
        self.book.authors.add(self.author)

        self.inactive_book = Book.objects.create(
            title="Inactive Book",
            isbn="9780000000099",
            category=self.category,
            publisher=self.publisher,
            is_active=False,
        )
        self.inactive_book.authors.add(self.author)

        # Single copy, currently ISSUED to student3 so reservations are needed
        self.copy1 = BookCopy.objects.create(
            book=self.book,
            accession_number="RES-ACC-001",
            status=BookCopy.Status.ISSUED,
            is_active=True,
        )
        self.active_loan = BookLoan.objects.create(
            student=self.student3,
            book_copy=self.copy1,
            issued_by=self.librarian,
            due_date=timezone.localdate() + timedelta(days=7),
            status=BookLoan.Status.ACTIVE,
        )

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def clear_auth(self):
        self.client.credentials()


class ReservationAPITests(ReservationBaseTestCase):
    def test_01_student_creates_reservation_and_available_copy_rejected(self):
        self.authenticate_as(self.student1)
        url = reverse("reservation-list-create")
        res = self.client.post(
            url,
            {
                "book_id": self.book.id,
                "status": "READY",  # must be ignored
                "queue_position": 99,  # must be ignored
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["status"], Reservation.Status.WAITING)
        self.assertEqual(res.data["queue_position"], 1)
        self.assertEqual(res.data["book"]["id"], self.book.id)

        # If an available copy exists, reservation is rejected
        BookCopy.objects.create(
            book=self.book,
            accession_number="RES-ACC-AVAIL",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )
        self.authenticate_as(self.student2)
        res_avail = self.client.post(
            url, {"book_id": self.book.id}, format="json"
        )
        self.assertEqual(res_avail.status_code, status.HTTP_400_BAD_REQUEST)

    def test_02_duplicate_active_reservation_rejected(self):
        self.authenticate_as(self.student1)
        url = reverse("reservation-list-create")
        first = self.client.post(url, {"book_id": self.book.id}, format="json")
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        second = self.client.post(
            url, {"book_id": self.book.id}, format="json"
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Reservation.objects.count(), 1)

    def test_03_inactive_student_cannot_reserve(self):
        self.authenticate_as(self.inactive_student)
        url = reverse("reservation-list-create")
        res = self.client.post(url, {"book_id": self.book.id}, format="json")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)
        with self.assertRaises(ValidationError):
            create_reservation(
                student=self.inactive_student, book_id=self.book.id
            )
        self.assertEqual(Reservation.objects.count(), 0)

    def test_04_inactive_book_cannot_be_reserved(self):
        BookCopy.objects.create(
            book=self.inactive_book,
            accession_number="RES-INACT-BOOK",
            status=BookCopy.Status.ISSUED,
            is_active=True,
        )
        self.authenticate_as(self.student1)
        url = reverse("reservation-list-create")
        res = self.client.post(
            url, {"book_id": self.inactive_book.id}, format="json"
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Reservation.objects.count(), 0)

    def test_05_to_10_fifo_return_ready_issue_fulfilled_flow(self):
        url = reverse("reservation-list-create")

        # 5 & 6: Queue positions assigned in FIFO order
        self.authenticate_as(self.student1)
        r1 = self.client.post(url, {"book_id": self.book.id}, format="json")
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r1.data["queue_position"], 1)

        self.authenticate_as(self.student2)
        r2 = self.client.post(url, {"book_id": self.book.id}, format="json")
        self.assertEqual(r2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r2.data["queue_position"], 2)

        # 7: Returning the loaned copy assigns it to student1 (READY)
        self.authenticate_as(self.librarian)
        return_url = reverse(
            "book-return", kwargs={"loan_id": self.active_loan.id}
        )
        ret = self.client.post(return_url, {}, format="json")
        self.assertEqual(ret.status_code, status.HTTP_200_OK)

        res1 = Reservation.objects.get(pk=r1.data["id"])
        res2 = Reservation.objects.get(pk=r2.data["id"])
        self.copy1.refresh_from_db()

        self.assertEqual(res1.status, Reservation.Status.READY)
        self.assertEqual(res1.assigned_copy, self.copy1)
        self.assertIsNotNone(res1.ready_at)
        self.assertIsNotNone(res1.expires_at)
        self.assertEqual(self.copy1.status, BookCopy.Status.AVAILABLE)
        self.assertEqual(res2.status, Reservation.Status.WAITING)

        # 8: READY reservation prevents borrowing by another student
        issue_url = reverse("book-issue")
        blocked_issue = self.client.post(
            issue_url,
            {"student_id": self.student2.id, "copy_id": self.copy1.id},
            format="json",
        )
        self.assertEqual(
            blocked_issue.status_code, status.HTTP_400_BAD_REQUEST
        )

        # 9 & 10: Correct student can borrow & reservation becomes FULFILLED
        ok_issue = self.client.post(
            issue_url,
            {"student_id": self.student1.id, "copy_id": self.copy1.id},
            format="json",
        )
        self.assertEqual(ok_issue.status_code, status.HTTP_201_CREATED)

        res1.refresh_from_db()
        res2.refresh_from_db()
        self.copy1.refresh_from_db()
        self.assertEqual(res1.status, Reservation.Status.FULFILLED)
        self.assertIsNotNone(res1.fulfilled_at)
        self.assertEqual(self.copy1.status, BookCopy.Status.ISSUED)
        self.assertEqual(res2.queue_position, 1)

    def test_11_to_13_cancellation_permissions_and_copy_release(self):
        url = reverse("reservation-list-create")
        self.authenticate_as(self.student1)
        r1 = self.client.post(url, {"book_id": self.book.id}, format="json")
        self.authenticate_as(self.student2)
        r2 = self.client.post(url, {"book_id": self.book.id}, format="json")

        # 12: Student2 cannot cancel Student1's reservation
        cancel_r1_url = reverse(
            "reservation-cancel", kwargs={"pk": r1.data["id"]}
        )
        forbidden = self.client.post(cancel_r1_url, {}, format="json")
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Return copy -> Student1 becomes READY
        self.authenticate_as(self.librarian)
        self.client.post(
            reverse("book-return", kwargs={"loan_id": self.active_loan.id}),
            {},
            format="json",
        )

        # 11 & 13: Student1 cancels READY reservation -> reassigned to Student2
        self.authenticate_as(self.student1)
        cancel_ok = self.client.post(cancel_r1_url, {}, format="json")
        self.assertEqual(cancel_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(
            cancel_ok.data["status"], Reservation.Status.CANCELLED
        )
        self.assertEqual(
            cancel_ok.data["reassigned_reservation_id"], r2.data["id"]
        )

        res2 = Reservation.objects.get(pk=r2.data["id"])
        self.assertEqual(res2.status, Reservation.Status.READY)
        self.assertEqual(res2.assigned_copy, self.copy1)
        self.assertEqual(res2.queue_position, 1)

        # Cannot cancel an already CANCELLED reservation
        again = self.client.post(cancel_r1_url, {}, format="json")
        self.assertEqual(again.status_code, status.HTTP_400_BAD_REQUEST)

        # Staff cancels Student2's READY reservation -> copy released & AVAILABLE
        self.authenticate_as(self.librarian)
        cancel_r2 = self.client.post(
            reverse("reservation-cancel", kwargs={"pk": r2.data["id"]}),
            {},
            format="json",
        )
        self.assertEqual(cancel_r2.status_code, status.HTTP_200_OK)
        self.assertIsNone(cancel_r2.data["reassigned_reservation_id"])
        self.copy1.refresh_from_db()
        self.assertEqual(self.copy1.status, BookCopy.Status.AVAILABLE)

    def test_14_to_16_expiry_reassignment_and_idempotency(self):
        url = reverse("reservation-list-create")
        self.authenticate_as(self.student1)
        r1 = self.client.post(url, {"book_id": self.book.id}, format="json")
        self.authenticate_as(self.student2)
        r2 = self.client.post(url, {"book_id": self.book.id}, format="json")

        # Return copy -> Student1 becomes READY
        self.authenticate_as(self.librarian)
        self.client.post(
            reverse("book-return", kwargs={"loan_id": self.active_loan.id}),
            {},
            format="json",
        )

        # Force Student1's READY reservation to be expired
        res1 = Reservation.objects.get(pk=r1.data["id"])
        res1.expires_at = timezone.now() - timedelta(hours=1)
        res1.save(update_fields=["expires_at"])

        # Run management command
        out = StringIO()
        call_command("expire_reservations", stdout=out)
        self.assertIn("Expired 1 reservation(s)", out.getvalue())
        self.assertIn("reassigned 1 copy/copies", out.getvalue())

        res1.refresh_from_db()
        res2 = Reservation.objects.get(pk=r2.data["id"])
        self.assertEqual(res1.status, Reservation.Status.EXPIRED)
        self.assertIsNone(res1.assigned_copy)
        self.assertEqual(res2.status, Reservation.Status.READY)
        self.assertEqual(res2.assigned_copy, self.copy1)
        self.assertEqual(res2.queue_position, 1)

        # 16: Re-running expiry is idempotent
        second_run = expire_due_reservations()
        self.assertEqual(second_run["expired_count"], 0)
        self.assertEqual(second_run["reassigned_count"], 0)

    def test_17_and_18_permissions_listing_detail_and_summary(self):
        self.authenticate_as(self.student1)
        r1 = self.client.post(
            reverse("reservation-list-create"),
            {"book_id": self.book.id},
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)

        # Staff cannot create a reservation
        self.authenticate_as(self.librarian)
        staff_create = self.client.post(
            reverse("reservation-list-create"),
            {"book_id": self.book.id},
            format="json",
        )
        self.assertEqual(staff_create.status_code, status.HTTP_403_FORBIDDEN)

        # Student cannot access staff list or summary or other student's detail
        self.authenticate_as(self.student2)
        self.assertEqual(
            self.client.get(reverse("reservation-list-create")).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(reverse("reservation-summary")).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(
                reverse("reservation-detail", kwargs={"pk": r1.data["id"]})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Student1 can view own reservations via /my/ and detail
        self.authenticate_as(self.student1)
        my_list = self.client.get(
            reverse("my-reservation-list"), {"search": "Refactoring"}
        )
        self.assertEqual(my_list.status_code, status.HTTP_200_OK)
        self.assertEqual(my_list.data["count"], 1)

        own_detail = self.client.get(
            reverse("reservation-detail", kwargs={"pk": r1.data["id"]})
        )
        self.assertEqual(own_detail.status_code, status.HTTP_200_OK)

        # Staff can access list, detail, and summary
        self.authenticate_as(self.super_admin)
        staff_list = self.client.get(
            reverse("reservation-list-create"),
            {"search": "STU-101", "status": "WAITING"},
        )
        self.assertEqual(staff_list.status_code, status.HTTP_200_OK)
        self.assertEqual(staff_list.data["count"], 1)

        summary = self.client.get(reverse("reservation-summary"))
        self.assertEqual(summary.status_code, status.HTTP_200_OK)
        self.assertEqual(summary.data["total_reservations"], 1)
        self.assertEqual(summary.data["waiting_reservations"], 1)
        self.assertEqual(summary.data["books_with_active_waiting_queues"], 1)

    def test_19_and_20_existing_accounts_and_books_endpoints_functional(self):
        # Books list endpoint still works
        self.authenticate_as(self.student1)
        books_res = self.client.get("/api/books/books/")
        self.assertEqual(books_res.status_code, status.HTTP_200_OK)

        # Accounts profile endpoint still works
        profile_res = self.client.get("/api/auth/me/")
        self.assertEqual(profile_res.status_code, status.HTTP_200_OK)
