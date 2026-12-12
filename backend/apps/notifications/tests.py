from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.db import OperationalError
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from celery.exceptions import Retry
from config.celery import app as celery_app
from apps.accounts.models import StudentProfile
from apps.books.models import Author, Book, BookCopy, Category, Publisher
from apps.circulation.models import BookLoan, LibrarySettings
from apps.fines.models import Fine
from apps.reservations.models import Reservation
from apps.reservations.services import expire_due_reservations
from apps.reservations.tasks import expire_due_reservations_task
from .models import Notification, NotificationPreference
from .services import (
    create_in_app_notification,
    send_fine_reminders,
    send_overdue_reminders,
    send_upcoming_due_date_reminders,
)
from .tasks import (
    cleanup_old_notifications_task,
    send_due_date_reminders_task,
    send_fine_reminders_task,
    send_overdue_reminders_task,
)


User = get_user_model()


class NotificationBaseTestCase(APITestCase):
    def setUp(self):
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
            student_id="STU-301",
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
            student_id="STU-302",
            department="IT",
        )

        self.settings_obj = LibrarySettings.objects.create(
            max_books_per_student=3,
            loan_period_days=14,
            renewal_limit=2,
            fine_per_day=Decimal("5.00"),
            reservation_hold_days=2,
            allow_renewals=True,
        )

        self.category = Category.objects.create(name="Algorithms")
        self.author = Author.objects.create(name="Thomas Cormen")
        self.publisher = Publisher.objects.create(name="MIT Press")
        self.book = Book.objects.create(
            title="Introduction to Algorithms",
            isbn="9780262046305",
            category=self.category,
            publisher=self.publisher,
            is_active=True,
        )
        self.book.authors.add(self.author)
        self.copy1 = BookCopy.objects.create(
            book=self.book,
            accession_number="NOTIF-ACC-001",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def clear_auth(self):
        self.client.credentials()


class NotificationAPITests(NotificationBaseTestCase):
    def test_01_to_11_in_app_notification_crud_read_summary_and_isolation(self):
        n1 = create_in_app_notification(
            recipient=self.student1,
            title="Test 1",
            message="Message 1",
            notification_type=Notification.NotificationType.GENERAL,
        )
        n2 = create_in_app_notification(
            recipient=self.student1,
            title="Test 2",
            message="Message 2",
            notification_type=Notification.NotificationType.BOOK_ISSUED,
        )
        n_other = create_in_app_notification(
            recipient=self.student2,
            title="Other User",
            message="Secret",
            notification_type=Notification.NotificationType.GENERAL,
        )

        # Unauthenticated rejected
        self.clear_auth()
        self.assertEqual(
            self.client.get(reverse("my-notifications")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # 2 & 3: List own notifications only, with filters
        self.authenticate_as(self.student1)
        list_res = self.client.get(reverse("my-notifications"))
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data["count"], 2)

        filtered = self.client.get(
            reverse("my-notifications"),
            {"is_read": "false", "notification_type": "BOOK_ISSUED"},
        )
        self.assertEqual(filtered.data["count"], 1)
        self.assertEqual(filtered.data["results"][0]["id"], n2.id)

        # 4: Detail own vs other
        self.assertEqual(
            self.client.get(
                reverse("notification-detail-delete", kwargs={"pk": n1.id})
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get(
                reverse(
                    "notification-detail-delete", kwargs={"pk": n_other.id}
                )
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 8: Unread count
        count_res = self.client.get(reverse("notification-unread-count"))
        self.assertEqual(count_res.data["unread_count"], 2)

        # 5 & 6: Mark single as read (idempotent) + cannot mark other's
        read_url = reverse("notification-mark-read", kwargs={"pk": n1.id})
        r_read = self.client.patch(read_url)
        self.assertEqual(r_read.status_code, status.HTTP_200_OK)
        self.assertTrue(r_read.data["is_read"])
        self.assertIsNotNone(r_read.data["read_at"])
        first_read_at = r_read.data["read_at"]

        r_read_again = self.client.patch(read_url)
        self.assertEqual(r_read_again.status_code, status.HTTP_200_OK)
        self.assertEqual(r_read_again.data["read_at"], first_read_at)

        self.assertEqual(
            self.client.patch(
                reverse(
                    "notification-mark-read", kwargs={"pk": n_other.id}
                )
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 11: Summary
        sum_res = self.client.get(reverse("notification-summary"))
        self.assertEqual(sum_res.status_code, status.HTTP_200_OK)
        self.assertEqual(sum_res.data["total_notifications"], 2)
        self.assertEqual(sum_res.data["unread_notifications"], 1)
        self.assertEqual(sum_res.data["read_notifications"], 1)
        self.assertEqual(sum_res.data["notifications_today"], 2)
        self.assertEqual(
            sum_res.data["notifications_by_type"]["BOOK_ISSUED"], 1
        )

        # 7: Mark all as read (only own)
        mark_all = self.client.post(reverse("notification-mark-all-read"))
        self.assertEqual(mark_all.status_code, status.HTTP_200_OK)
        self.assertEqual(mark_all.data["marked_read_count"], 1)
        n_other.refresh_from_db()
        self.assertFalse(n_other.is_read)

        # 9 & 10: Delete own vs cannot delete other's
        self.assertEqual(
            self.client.delete(
                reverse("notification-detail-delete", kwargs={"pk": n1.id})
            ).status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertEqual(
            self.client.delete(
                reverse(
                    "notification-detail-delete", kwargs={"pk": n_other.id}
                )
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_12_and_13_notification_preferences_and_suppression(self):
        self.authenticate_as(self.student1)
        pref_url = reverse("notification-preferences")

        get_res = self.client.get(pref_url)
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertTrue(get_res.data["email_notifications_enabled"])
        self.assertTrue(get_res.data["in_app_notifications_enabled"])
        self.assertEqual(
            NotificationPreference.objects.filter(user=self.student1).count(),
            1,
        )

        patch_res = self.client.patch(
            pref_url,
            {"reservation_notifications_enabled": False},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertFalse(patch_res.data["reservation_notifications_enabled"])

        suppressed = create_in_app_notification(
            recipient=self.student1,
            title="Reservation Ready",
            message="Suppressed",
            notification_type=Notification.NotificationType.RESERVATION_READY,
        )
        self.assertIsNone(suppressed)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"
    )
    def test_14_to_22_workflow_integrations_and_email_delivery(self):
        # 14: Student registration notification + welcome email
        with self.captureOnCommitCallbacks(execute=True):
            reg_res = self.client.post(
                reverse("student-register"),
                {
                    "username": "newstudent",
                    "email": "newstudent@example.com",
                    "password": "StrongPassword123!",
                    "first_name": "New",
                    "last_name": "Student",
                    "student_id": "STU-999",
                },
                format="json",
            )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        new_student = User.objects.get(username="newstudent")
        self.assertTrue(
            Notification.objects.filter(
                recipient=new_student,
                notification_type=Notification.NotificationType.ACCOUNT,
            ).exists()
        )
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Welcome to Smart Library", mail.outbox[0].subject)
        mail.outbox.clear()

        # 15: Book issue notification + email
        self.authenticate_as(self.librarian)
        with self.captureOnCommitCallbacks(execute=True):
            issue_res = self.client.post(
                reverse("book-issue"),
                {"student_id": self.student1.id, "copy_id": self.copy1.id},
                format="json",
            )
        self.assertEqual(issue_res.status_code, status.HTTP_201_CREATED)
        loan_id = issue_res.data["id"]
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student1,
                notification_type=Notification.NotificationType.BOOK_ISSUED,
            ).exists()
        )
        self.assertEqual(len(mail.outbox), 1)
        mail.outbox.clear()

        # 17: Book renewal notification + email
        with self.captureOnCommitCallbacks(execute=True):
            renew_res = self.client.post(
                reverse("book-renew", kwargs={"loan_id": loan_id}),
                {},
                format="json",
            )
        self.assertEqual(renew_res.status_code, status.HTTP_200_OK)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student1,
                notification_type=Notification.NotificationType.BOOK_RENEWED,
            ).exists()
        )
        self.assertEqual(len(mail.outbox), 1)
        mail.outbox.clear()

        # Create waiting reservation for student2 before overdue return
        self.authenticate_as(self.student2)
        res_create = self.client.post(
            reverse("reservation-list-create"),
            {"book_id": self.book.id},
            format="json",
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        res_id = res_create.data["id"]

        # Make loan overdue
        loan = BookLoan.objects.get(pk=loan_id)
        loan.due_date = timezone.localdate() - timedelta(days=3)
        loan.save(update_fields=["due_date"])

        # 16, 18, 20: Return overdue book -> return notif + fine notif + reservation READY notif
        self.authenticate_as(self.librarian)
        with self.captureOnCommitCallbacks(execute=True):
            ret_res = self.client.post(
                reverse("book-return", kwargs={"loan_id": loan_id}),
                {},
                format="json",
            )
        self.assertEqual(ret_res.status_code, status.HTTP_200_OK)
        fine_id = ret_res.data["fine_id"]

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student1,
                notification_type=Notification.NotificationType.BOOK_RETURNED,
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student1,
                notification_type=Notification.NotificationType.FINE_GENERATED,
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student2,
                notification_type=Notification.NotificationType.RESERVATION_READY,
            ).exists()
        )
        self.assertEqual(len(mail.outbox), 3)
        mail.outbox.clear()

        # 21: Fine payment confirmation notification + email
        with self.captureOnCommitCallbacks(execute=True):
            pay_res = self.client.post(
                reverse("fine-payment-list-create", kwargs={"pk": fine_id}),
                {
                    "amount": "15.00",
                    "payment_method": "CASH",
                    "payment_reference": "CASH-100",
                },
                format="json",
            )
        self.assertEqual(pay_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student1,
                notification_type=Notification.NotificationType.PAYMENT_RECEIVED,
            ).exists()
        )
        self.assertEqual(len(mail.outbox), 1)
        mail.outbox.clear()

        # 19: Reservation expiry notification + email
        reservation = Reservation.objects.get(pk=res_id)
        reservation.expires_at = timezone.now() - timedelta(hours=1)
        reservation.save(update_fields=["expires_at"])
        with self.captureOnCommitCallbacks(execute=True):
            expire_due_reservations()
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student2,
                notification_type=Notification.NotificationType.RESERVATION_EXPIRED,
            ).exists()
        )
        self.assertEqual(len(mail.outbox), 1)

    @patch(
        "apps.notifications.services.EmailMultiAlternatives.send",
        side_effect=RuntimeError("SMTP down"),
    )
    def test_23_email_failure_does_not_break_business_transaction(
        self, mock_send
    ):
        self.authenticate_as(self.librarian)
        with self.captureOnCommitCallbacks(execute=True):
            issue_res = self.client.post(
                reverse("book-issue"),
                {"student_id": self.student1.id, "copy_id": self.copy1.id},
                format="json",
            )
        self.assertEqual(issue_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(BookLoan.objects.count(), 1)
        self.copy1.refresh_from_db()
        self.assertEqual(self.copy1.status, BookCopy.Status.ISSUED)
        self.assertTrue(mock_send.called)

    def test_24_reminder_helpers_prevent_duplicates_same_day(self):
        self.copy1.status = BookCopy.Status.ISSUED
        self.copy1.save(update_fields=["status"])
        BookLoan.objects.create(
            student=self.student1,
            book_copy=self.copy1,
            issued_by=self.librarian,
            due_date=timezone.localdate() + timedelta(days=1),
            status=BookLoan.Status.ACTIVE,
        )

        self.assertEqual(send_upcoming_due_date_reminders(days_before=2), 1)
        self.assertEqual(send_upcoming_due_date_reminders(days_before=2), 0)
        self.assertEqual(send_overdue_reminders(), 0)
        self.assertEqual(send_fine_reminders(), 0)


class CeleryBackgroundTasksTests(NotificationBaseTestCase):
    def setUp(self):
        super().setUp()
        self._prev_eager = celery_app.conf.task_always_eager
        self._prev_propagates = celery_app.conf.task_eager_propagates
        self._prev_ignore_result = celery_app.conf.task_ignore_result
        celery_app.conf.task_always_eager = True
        celery_app.conf.task_eager_propagates = True
        celery_app.conf.task_ignore_result = False

    def tearDown(self):
        celery_app.conf.task_always_eager = self._prev_eager
        celery_app.conf.task_eager_propagates = self._prev_propagates
        celery_app.conf.task_ignore_result = self._prev_ignore_result
        super().tearDown()
    def test_celery_task_registration_and_beat_schedule(self):
        expected_tasks = [
            "apps.notifications.tasks.send_due_date_reminders_task",
            "apps.notifications.tasks.send_overdue_reminders_task",
            "apps.notifications.tasks.send_fine_reminders_task",
            "apps.notifications.tasks.cleanup_old_notifications_task",
            "apps.reservations.tasks.expire_due_reservations_task",
        ]
        for task_name in expected_tasks:
            self.assertIn(task_name, celery_app.tasks)
            self.assertIn(
                task_name,
                [cfg["task"] for cfg in settings.CELERY_BEAT_SCHEDULE.values()],
            )

    def test_due_date_reminder_task_excludes_returned_and_deduplicates(self):
        copy2 = BookCopy.objects.create(
            book=self.book,
            accession_number="NOTIF-ACC-002",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )
        self.copy1.status = BookCopy.Status.ISSUED
        self.copy1.save(update_fields=["status"])

        # Active due soon -> should notify
        BookLoan.objects.create(
            student=self.student1,
            book_copy=self.copy1,
            issued_by=self.librarian,
            due_date=timezone.localdate() + timedelta(days=1),
            status=BookLoan.Status.ACTIVE,
        )
        # Returned due soon -> must NOT notify
        BookLoan.objects.create(
            student=self.student2,
            book_copy=copy2,
            issued_by=self.librarian,
            due_date=timezone.localdate() + timedelta(days=1),
            return_date=timezone.now(),
            status=BookLoan.Status.RETURNED,
        )

        self.assertEqual(send_due_date_reminders_task.delay().get(), 1)
        self.assertEqual(send_due_date_reminders_task.delay().get(), 0)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.student1,
                notification_type=Notification.NotificationType.BOOK_DUE,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.student2,
                notification_type=Notification.NotificationType.BOOK_DUE,
            ).count(),
            0,
        )

    def test_overdue_reminder_task_excludes_returned_and_respects_prefs(self):
        self.copy1.status = BookCopy.Status.ISSUED
        self.copy1.save(update_fields=["status"])
        BookLoan.objects.create(
            student=self.student1,
            book_copy=self.copy1,
            issued_by=self.librarian,
            due_date=timezone.localdate() - timedelta(days=2),
            status=BookLoan.Status.ACTIVE,
        )

        # Disable overdue reminders for student1
        prefs = NotificationPreference.objects.create(
            user=self.student1,
            overdue_reminders_enabled=False,
        )
        self.assertEqual(send_overdue_reminders_task.delay().get(), 0)

        prefs.overdue_reminders_enabled = True
        prefs.save(update_fields=["overdue_reminders_enabled"])

        self.assertEqual(send_overdue_reminders_task.delay().get(), 1)
        self.assertEqual(send_overdue_reminders_task.delay().get(), 0)

    def test_fine_reminder_task_excludes_paid_and_waived(self):
        copy2 = BookCopy.objects.create(
            book=self.book,
            accession_number="NOTIF-ACC-003",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )
        copy3 = BookCopy.objects.create(
            book=self.book,
            accession_number="NOTIF-ACC-004",
            status=BookCopy.Status.AVAILABLE,
            is_active=True,
        )
        l1 = BookLoan.objects.create(
            student=self.student1,
            book_copy=self.copy1,
            issued_by=self.librarian,
            due_date=timezone.localdate() - timedelta(days=5),
            status=BookLoan.Status.RETURNED,
        )
        l2 = BookLoan.objects.create(
            student=self.student2,
            book_copy=copy2,
            issued_by=self.librarian,
            due_date=timezone.localdate() - timedelta(days=5),
            status=BookLoan.Status.RETURNED,
        )
        l3 = BookLoan.objects.create(
            student=self.student2,
            book_copy=copy3,
            issued_by=self.librarian,
            due_date=timezone.localdate() - timedelta(days=5),
            status=BookLoan.Status.RETURNED,
        )

        Fine.objects.create(
            loan=l1,
            student=self.student1,
            amount=Decimal("25.00"),
            status=Fine.Status.UNPAID,
        )
        Fine.objects.create(
            loan=l2,
            student=self.student2,
            amount=Decimal("25.00"),
            paid_amount=Decimal("25.00"),
            status=Fine.Status.PAID,
        )
        Fine.objects.create(
            loan=l3,
            student=self.student2,
            amount=Decimal("25.00"),
            status=Fine.Status.WAIVED,
        )

        self.assertEqual(send_fine_reminders_task.delay().get(), 1)
        self.assertEqual(send_fine_reminders_task.delay().get(), 0)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.student2,
                notification_type=Notification.NotificationType.PAYMENT_REMINDER,
            ).count(),
            0,
        )

    def test_reservation_expiry_task_and_idempotency(self):
        r1 = Reservation.objects.create(
            student=self.student1,
            book=self.book,
            assigned_copy=self.copy1,
            queue_position=1,
            status=Reservation.Status.READY,
            ready_at=timezone.now() - timedelta(days=3),
            expires_at=timezone.now() - timedelta(hours=1),
        )
        r2 = Reservation.objects.create(
            student=self.student2,
            book=self.book,
            queue_position=2,
            status=Reservation.Status.WAITING,
        )

        res = expire_due_reservations_task.delay().get()
        self.assertEqual(res["expired_count"], 1)
        self.assertEqual(res["reassigned_count"], 1)

        # Second run is idempotent
        res_again = expire_due_reservations_task.delay().get()
        self.assertEqual(res_again["expired_count"], 0)
        self.assertEqual(res_again["reassigned_count"], 0)

        r1.refresh_from_db()
        r2.refresh_from_db()
        self.assertEqual(r1.status, Reservation.Status.EXPIRED)
        self.assertEqual(r2.status, Reservation.Status.READY)

    def test_cleanup_old_notifications_preserves_unread(self):
        old_time = timezone.now() - timedelta(days=120)
        read_old = Notification.objects.create(
            recipient=self.student1,
            title="Old Read",
            message="Read",
            is_read=True,
            read_at=old_time,
            created_at=old_time,
        )
        unread_old = Notification.objects.create(
            recipient=self.student1,
            title="Old Unread",
            message="Unread",
            is_read=False,
            created_at=old_time,
        )

        deleted = cleanup_old_notifications_task.delay().get()
        self.assertEqual(deleted, 1)
        self.assertFalse(Notification.objects.filter(pk=read_old.pk).exists())
        self.assertTrue(Notification.objects.filter(pk=unread_old.pk).exists())

    @patch(
        "apps.notifications.tasks.send_overdue_reminders",
        side_effect=OperationalError("DB glitch"),
    )
    def test_task_error_handling_raises_for_retry(self, _mock):
        with self.assertRaises(Retry):
            send_overdue_reminders_task.delay()
