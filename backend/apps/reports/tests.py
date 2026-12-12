import csv
import io
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone

from openpyxl import load_workbook
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import LibrarianProfile, StudentProfile
from apps.books.models import Author, Book, BookCopy, Category, Publisher
from apps.circulation.models import BookLoan, LibrarySettings
from apps.fines.models import Fine, FinePayment
from apps.notifications.models import ActivityLog
from apps.reservations.models import Reservation


User = get_user_model()


class ReportsBaseTestCase(APITestCase):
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
        LibrarianProfile.objects.create(
            user=self.librarian,
            employee_id="EMP-001",
            designation="Senior Librarian",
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
            student_id="STU-501",
            department="Computer Science",
            course="B.Tech",
            year_of_study=3,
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
            student_id="STU-502",
            department="Mathematics",
            course="B.Sc",
            year_of_study=2,
        )

        LibrarySettings.objects.create(
            max_books_per_student=3,
            loan_period_days=14,
            fine_per_day=Decimal("5.00"),
        )

        self.cat = Category.objects.create(name="Programming")
        self.author = Author.objects.create(name="Donald Knuth")
        self.pub = Publisher.objects.create(name="Addison-Wesley")
        self.book = Book.objects.create(
            title="The Art of Computer Programming",
            isbn="9780201896831",
            category=self.cat,
            publisher=self.pub,
            publication_year=1997,
            is_active=True,
        )
        self.book.authors.add(self.author)

        self.copy1 = BookCopy.objects.create(
            book=self.book,
            accession_number="REP-001",
            status=BookCopy.Status.ISSUED,
            purchase_price=Decimal("120.00"),
        )
        self.copy2 = BookCopy.objects.create(
            book=self.book,
            accession_number="REP-002",
            status=BookCopy.Status.ISSUED,
            purchase_price=Decimal("120.00"),
        )

        today = timezone.localdate()
        self.loan1 = BookLoan.objects.create(
            student=self.student1,
            book_copy=self.copy1,
            issued_by=self.librarian,
            due_date=today - timedelta(days=4),
            status=BookLoan.Status.ACTIVE,
        )
        self.loan2 = BookLoan.objects.create(
            student=self.student2,
            book_copy=self.copy2,
            issued_by=self.librarian,
            due_date=today + timedelta(days=5),
            status=BookLoan.Status.ACTIVE,
        )

        Reservation.objects.create(
            student=self.student1,
            book=self.book,
            queue_position=1,
            status=Reservation.Status.WAITING,
        )
        Reservation.objects.create(
            student=self.student2,
            book=self.book,
            queue_position=2,
            status=Reservation.Status.WAITING,
        )

        self.fine1 = Fine.objects.create(
            loan=self.loan1,
            student=self.student1,
            amount=Decimal("20.00"),
            paid_amount=Decimal("10.00"),
            status=Fine.Status.PARTIALLY_PAID,
        )
        FinePayment.objects.create(
            fine=self.fine1,
            amount=Decimal("10.00"),
            payment_method=FinePayment.PaymentMethod.CASH,
            transaction_reference="REP-PAY-001",
            received_by=self.librarian,
        )
        self.fine2 = Fine.objects.create(
            loan=self.loan2,
            student=self.student2,
            amount=Decimal("15.00"),
            status=Fine.Status.UNPAID,
        )
        FinePayment.objects.create(
            fine=self.fine2,
            amount=Decimal("5.00"),
            payment_method=FinePayment.PaymentMethod.UPI,
            transaction_reference="REP-PAY-002",
            received_by=self.librarian,
        )

        ActivityLog.objects.create(
            actor=self.super_admin,
            action=ActivityLog.ActionType.CREATE,
            description="Super Admin created librarian",
        )
        ActivityLog.objects.create(
            actor=self.librarian,
            action=ActivityLog.ActionType.ISSUE,
            description="Librarian issued book",
        )

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def clear_auth(self):
        self.client.credentials()


class ReportsAPITests(ReportsBaseTestCase):
    def test_all_10_reports_json_csv_excel_pdf_content_and_headers(self):
        self.authenticate_as(self.super_admin)
        report_names = [
            "report-books",
            "report-book-copies",
            "report-students",
            "report-librarians",
            "report-circulation",
            "report-overdue",
            "report-reservations",
            "report-fines",
            "report-fine-payments",
            "report-activity",
        ]

        for name in report_names:
            url = reverse(name)

            # JSON preview
            json_res = self.client.get(url)
            self.assertEqual(json_res.status_code, status.HTTP_200_OK, name)
            self.assertIn("results", json_res.data)
            self.assertGreaterEqual(json_res.data["count"], 1, name)

            # CSV
            csv_res = self.client.get(url, {"format": "csv"})
            self.assertEqual(csv_res.status_code, status.HTTP_200_OK, name)
            self.assertIn("text/csv", csv_res["Content-Type"])
            self.assertIn(".csv", csv_res["Content-Disposition"])
            csv_text = b"".join(csv_res.streaming_content).decode("utf-8-sig")
            parsed_csv = list(csv.reader(io.StringIO(csv_text)))
            self.assertGreaterEqual(len(parsed_csv), 2, name)

            # Excel
            xlsx_res = self.client.get(url, {"format": "excel"})
            self.assertEqual(xlsx_res.status_code, status.HTTP_200_OK, name)
            self.assertIn(
                "spreadsheetml.sheet", xlsx_res["Content-Type"]
            )
            self.assertIn(".xlsx", xlsx_res["Content-Disposition"])
            wb = load_workbook(io.BytesIO(xlsx_res.content))
            ws = wb.active
            self.assertEqual(ws.freeze_panes, "A2")
            self.assertTrue(ws.cell(row=1, column=1).font.bold)
            self.assertGreaterEqual(ws.max_row, 2, name)

            # PDF
            pdf_res = self.client.get(url, {"format": "pdf"})
            self.assertEqual(pdf_res.status_code, status.HTTP_200_OK, name)
            self.assertEqual(pdf_res["Content-Type"], "application/pdf")
            self.assertIn(".pdf", pdf_res["Content-Disposition"])
            self.assertTrue(pdf_res.content.startswith(b"%PDF-"), name)

    def test_permissions_and_student_isolation(self):
        self.clear_auth()
        self.assertEqual(
            self.client.get(reverse("report-books")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Librarian cannot access librarians report & activity excludes super_admin
        self.authenticate_as(self.librarian)
        self.assertEqual(
            self.client.get(reverse("report-librarians")).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        act_res = self.client.get(reverse("report-activity"))
        self.assertEqual(act_res.status_code, status.HTTP_200_OK)
        self.assertEqual(act_res.data["count"], 1)

        # Student forbidden from staff-only reports
        self.authenticate_as(self.student1)
        for name in [
            "report-books",
            "report-book-copies",
            "report-students",
            "report-librarians",
            "report-activity",
        ]:
            self.assertEqual(
                self.client.get(reverse(name)).status_code,
                status.HTTP_403_FORBIDDEN,
            )

        # Student isolated to own records even if passing student2's ID
        for name in [
            "report-circulation",
            "report-overdue",
            "report-reservations",
            "report-fines",
            "report-fine-payments",
        ]:
            res = self.client.get(
                reverse(name), {"student_id": self.student2.id}
            )
            self.assertEqual(res.status_code, status.HTTP_200_OK, name)
            self.assertEqual(res.data["count"], 1, name)

    def test_filters_invalid_dates_and_empty_dataset(self):
        self.authenticate_as(self.librarian)

        # Search + department filter
        stu_res = self.client.get(
            reverse("report-students"), {"department": "Computer"}
        )
        self.assertEqual(stu_res.status_code, status.HTTP_200_OK)
        self.assertEqual(stu_res.data["count"], 1)

        # Invalid date format & invalid date range & invalid format
        self.assertEqual(
            self.client.get(
                reverse("report-circulation"), {"start_date": "bad"}
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get(
                reverse("report-circulation"),
                {"start_date": "2026-12-10", "end_date": "2026-12-01"},
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get(
                reverse("report-books"), {"format": "xml"}
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Empty dataset exports cleanly across CSV, Excel, PDF
        for fmt in ["csv", "excel", "pdf"]:
            empty_res = self.client.get(
                reverse("report-books"),
                {"search": "NON_EXISTENT_BOOK_XYZ", "format": fmt},
            )
            self.assertEqual(empty_res.status_code, status.HTTP_200_OK)

    def test_large_dataset_pagination_and_export(self):
        copies = [
            BookCopy(
                book=self.book,
                accession_number=f"BULK-{i:03d}",
                status=BookCopy.Status.AVAILABLE,
            )
            for i in range(25)
        ]
        BookCopy.objects.bulk_create(copies)

        self.authenticate_as(self.librarian)
        page1 = self.client.get(reverse("report-book-copies"))
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data["count"], 27)
        self.assertEqual(len(page1.data["results"]), 20)

        xlsx_res = self.client.get(
            reverse("report-book-copies"), {"format": "excel"}
        )
        wb = load_workbook(io.BytesIO(xlsx_res.content))
        self.assertEqual(wb.active.max_row, 28)  # 1 header + 27 rows
