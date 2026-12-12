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
from apps.fines.models import Fine, FinePayment
from apps.notifications.models import ActivityLog, Notification
from apps.reservations.models import Reservation


User = get_user_model()


class DashboardBaseTestCase(APITestCase):
    def setUp(self):
        self.super_admin = User.objects.create_user(
            username="superadmin",
            email="superadmin@example.com",
            password="Password123!",
            role=User.Role.SUPER_ADMIN,
        )
        self.librarian = User.objects.create_user(
            username="librarian1",
            email="librarian1@example.com",
            password="Password123!",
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
            student_id="STU-401",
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
            student_id="STU-402",
            department="IT",
        )

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def clear_auth(self):
        self.client.credentials()


class DashboardAndAnalyticsTests(DashboardBaseTestCase):
    def test_empty_database_dashboards_and_analytics(self):
        self.authenticate_as(self.super_admin)
        sa_res = self.client.get(reverse("super-admin-dashboard"))
        self.assertEqual(sa_res.status_code, status.HTTP_200_OK)
        self.assertTrue(sa_res.data["success"])
        self.assertEqual(
            sa_res.data["data"]["book_statistics"]["total_book_titles"], 0
        )
        self.assertEqual(
            sa_res.data["data"]["fine_statistics"]["total_outstanding_amount"],
            "0.00",
        )

        self.authenticate_as(self.librarian)
        lib_res = self.client.get(reverse("librarian-dashboard"))
        self.assertEqual(lib_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            lib_res.data["data"]["fine_overview"]["todays_fine_collections"],
            "0.00",
        )

        self.authenticate_as(self.student1)
        stu_res = self.client.get(reverse("student-dashboard"))
        self.assertEqual(stu_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            stu_res.data["data"]["my_borrowing"]["currently_borrowed_count"],
            0,
        )
        self.assertEqual(
            stu_res.data["data"]["my_fines"]["total_outstanding_amount"],
            "0.00",
        )

        self.authenticate_as(self.librarian)
        for name in [
            "analytics-circulation",
            "analytics-popular-books",
            "analytics-categories",
            "analytics-fines",
            "analytics-overdue",
        ]:
            res = self.client.get(reverse(name))
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertTrue(res.data["success"])

    def test_role_permissions_across_dashboards_and_analytics(self):
        # Unauthenticated
        self.clear_auth()
        self.assertEqual(
            self.client.get(reverse("super-admin-dashboard")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Student forbidden from Super Admin, Librarian, and all Analytics
        self.authenticate_as(self.student1)
        for name in [
            "super-admin-dashboard",
            "librarian-dashboard",
            "analytics-circulation",
            "analytics-popular-books",
            "analytics-categories",
            "analytics-fines",
            "analytics-overdue",
        ]:
            self.assertEqual(
                self.client.get(reverse(name)).status_code,
                status.HTTP_403_FORBIDDEN,
            )

        # Librarian forbidden from Super Admin and Student dashboards
        self.authenticate_as(self.librarian)
        self.assertEqual(
            self.client.get(reverse("super-admin-dashboard")).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(reverse("student-dashboard")).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_populated_dashboards_isolation_and_analytics_accuracy(self):
        today = timezone.localdate()
        LibrarySettings.objects.create(
            max_books_per_student=3,
            loan_period_days=14,
            renewal_limit=2,
            fine_per_day=Decimal("5.00"),
            allow_renewals=True,
        )

        cat1 = Category.objects.create(name="Science")
        cat2 = Category.objects.create(name="History")
        author = Author.objects.create(name="Author One")
        pub = Publisher.objects.create(name="Pub One")

        book1 = Book.objects.create(
            title="Physics 101",
            isbn="9781111111111",
            category=cat1,
            publisher=pub,
            is_active=True,
        )
        book1.authors.add(author)

        book2 = Book.objects.create(
            title="World History",
            isbn="9782222222222",
            category=cat2,
            publisher=pub,
            is_active=False,
        )
        book2.authors.add(author)

        c1 = BookCopy.objects.create(
            book=book1, accession_number="D-001", status=BookCopy.Status.ISSUED
        )
        c2 = BookCopy.objects.create(
            book=book1,
            accession_number="D-002",
            status=BookCopy.Status.AVAILABLE,
        )
        c3 = BookCopy.objects.create(
            book=book2,
            accession_number="D-003",
            status=BookCopy.Status.DAMAGED,
        )

        # Student1: 1 active non-overdue loan (due in 1 day -> approaching), 1 returned loan
        BookLoan.objects.create(
            student=self.student1,
            book_copy=c1,
            issued_by=self.librarian,
            due_date=today + timedelta(days=1),
            status=BookLoan.Status.ACTIVE,
        )
        returned_loan = BookLoan.objects.create(
            student=self.student1,
            book_copy=c2,
            issued_by=self.librarian,
            due_date=today - timedelta(days=4),
            return_date=timezone.now(),
            returned_to=self.librarian,
            status=BookLoan.Status.RETURNED,
        )

        # Student2: 1 overdue active loan on c3 (simulated)
        overdue_loan = BookLoan.objects.create(
            student=self.student2,
            book_copy=c3,
            issued_by=self.librarian,
            due_date=today - timedelta(days=5),
            status=BookLoan.Status.ACTIVE,
        )

        # Reservation for student2 on book1
        Reservation.objects.create(
            student=self.student2,
            book=book1,
            queue_position=1,
            status=Reservation.Status.WAITING,
        )

        # Fine on student1's returned_loan: 50.00 total, 20.00 paid today
        fine1 = Fine.objects.create(
            loan=returned_loan,
            student=self.student1,
            amount=Decimal("50.00"),
            paid_amount=Decimal("20.00"),
            status=Fine.Status.PARTIALLY_PAID,
        )
        FinePayment.objects.create(
            fine=fine1,
            amount=Decimal("20.00"),
            payment_method=FinePayment.PaymentMethod.CASH,
            transaction_reference="DASH-001",
            received_by=self.librarian,
        )

        # Fine on student2 (should NOT appear in student1's dashboard)
        Fine.objects.create(
            loan=overdue_loan,
            student=self.student2,
            amount=Decimal("25.00"),
            status=Fine.Status.UNPAID,
        )

        # Notifications
        Notification.objects.create(
            recipient=self.student1,
            title="S1 Notif",
            message="For student1",
            is_read=False,
        )
        Notification.objects.create(
            recipient=self.student2,
            title="S2 Notif",
            message="For student2",
            is_read=False,
        )

        # ActivityLog: one by super_admin, one by librarian
        ActivityLog.objects.create(
            actor=self.super_admin,
            action=ActivityLog.ActionType.CREATE,
            description="Admin action",
        )
        ActivityLog.objects.create(
            actor=self.librarian,
            action=ActivityLog.ActionType.ISSUE,
            description="Librarian issued book",
        )

        # 1. Super Admin Dashboard
        self.authenticate_as(self.super_admin)
        sa_data = self.client.get(reverse("super-admin-dashboard")).data[
            "data"
        ]
        self.assertEqual(sa_data["user_statistics"]["total_users"], 4)
        self.assertEqual(sa_data["user_statistics"]["total_students"], 2)
        self.assertEqual(sa_data["user_statistics"]["total_librarians"], 1)
        self.assertEqual(sa_data["book_statistics"]["total_book_titles"], 2)
        self.assertEqual(
            sa_data["book_statistics"]["total_physical_copies"], 3
        )
        self.assertEqual(
            sa_data["circulation_statistics"]["currently_active_loans"], 2
        )
        self.assertEqual(
            sa_data["circulation_statistics"]["overdue_loans"], 1
        )
        self.assertEqual(
            sa_data["reservation_statistics"]["waiting_reservations"], 1
        )
        self.assertEqual(
            sa_data["fine_statistics"]["total_amount_collected"], "20.00"
        )
        self.assertEqual(
            sa_data["fine_statistics"]["total_outstanding_amount"], "55.00"
        )
        self.assertEqual(len(sa_data["recent_activity"]), 2)

        # 2. Librarian Dashboard (excludes super_admin activity)
        self.authenticate_as(self.librarian)
        lib_data = self.client.get(reverse("librarian-dashboard")).data["data"]
        self.assertEqual(
            lib_data["circulation_overview"]["loans_approaching_due_date"], 1
        )
        self.assertEqual(
            lib_data["fine_overview"]["todays_fine_collections"], "20.00"
        )
        self.assertEqual(len(lib_data["recent_library_activity"]), 1)
        self.assertEqual(
            lib_data["recent_library_activity"][0]["description"],
            "Librarian issued book",
        )

        # 3. Student1 Dashboard (strict isolation + renewal eligibility)
        self.authenticate_as(self.student1)
        s1_data = self.client.get(reverse("student-dashboard")).data["data"]
        self.assertEqual(
            s1_data["my_borrowing"]["currently_borrowed_count"], 1
        )
        self.assertEqual(
            s1_data["my_borrowing"]["total_borrowing_history"], 2
        )
        # book1 has a WAITING reservation by student2 -> renewal_eligible must be False
        self.assertFalse(
            s1_data["my_borrowing"]["currently_borrowed_books"][0][
                "renewal_eligible"
            ]
        )
        self.assertEqual(len(s1_data["my_reservations"]), 0)
        self.assertEqual(
            s1_data["my_fines"]["total_outstanding_amount"], "30.00"
        )
        self.assertEqual(s1_data["my_fines"]["total_amount_paid"], "20.00")
        self.assertEqual(len(s1_data["my_fines"]["recent_payment_history"]), 1)
        self.assertEqual(
            s1_data["my_notifications"]["total_notifications"], 1
        )

        # 4. Analytics endpoints
        self.authenticate_as(self.librarian)
        circ_res = self.client.get(
            reverse("analytics-circulation"), {"group_by": "month"}
        )
        self.assertEqual(circ_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(circ_res.data["data"]["trends"]), 1)
        self.assertEqual(circ_res.data["data"]["trends"][0]["issues"], 3)
        self.assertEqual(circ_res.data["data"]["trends"][0]["returns"], 1)

        pop_res = self.client.get(reverse("analytics-popular-books"))
        self.assertEqual(pop_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            pop_res.data["data"]["books"][0]["title"], "Physics 101"
        )
        self.assertEqual(pop_res.data["data"]["books"][0]["borrow_count"], 2)

        cat_res = self.client.get(reverse("analytics-categories"))
        self.assertEqual(cat_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(cat_res.data["data"]["categories"]), 2)

        fine_res = self.client.get(
            reverse("analytics-fines"), {"group_by": "day"}
        )
        self.assertEqual(fine_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            fine_res.data["data"]["trends"][0]["total_collected"], "20.00"
        )

        ov_res = self.client.get(reverse("analytics-overdue"))
        self.assertEqual(ov_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ov_res.data["data"]["total_overdue_loans"], 1)
        self.assertEqual(ov_res.data["data"]["overdue_1_to_7_days"], 1)

    def test_invalid_analytics_query_parameters_rejected(self):
        self.authenticate_as(self.librarian)
        self.assertEqual(
            self.client.get(
                reverse("analytics-circulation"), {"start_date": "not-a-date"}
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get(
                reverse("analytics-circulation"),
                {"start_date": "2026-12-10", "end_date": "2026-12-01"},
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get(
                reverse("analytics-fines"), {"group_by": "year"}
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get(
                reverse("analytics-popular-books"), {"limit": "0"}
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
