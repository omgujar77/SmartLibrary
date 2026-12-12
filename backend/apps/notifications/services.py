import logging
import sys
import threading
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.template.loader import render_to_string
from django.utils import timezone

from .models import Notification, NotificationPreference


logger = logging.getLogger(__name__)


def get_or_create_notification_preferences(user):
    preferences, _ = NotificationPreference.objects.get_or_create(user=user)
    return preferences


def is_notification_enabled(user, notification_type, channel="in_app"):
    preferences = get_or_create_notification_preferences(user)

    if channel == "email" and not preferences.email_notifications_enabled:
        return False
    if channel == "in_app" and not preferences.in_app_notifications_enabled:
        return False

    if notification_type in [
        Notification.NotificationType.BOOK_DUE,
        Notification.NotificationType.DUE_REMINDER,
    ]:
        return preferences.due_date_reminders_enabled

    if notification_type in [
        Notification.NotificationType.BOOK_OVERDUE,
        Notification.NotificationType.OVERDUE,
    ]:
        return preferences.overdue_reminders_enabled

    if notification_type in [
        Notification.NotificationType.RESERVATION,
        Notification.NotificationType.RESERVATION_READY,
        Notification.NotificationType.RESERVATION_EXPIRED,
        Notification.NotificationType.RESERVATION_CANCELLED,
    ]:
        return preferences.reservation_notifications_enabled

    if notification_type in [
        Notification.NotificationType.FINE,
        Notification.NotificationType.FINE_GENERATED,
        Notification.NotificationType.PAYMENT_RECEIVED,
        Notification.NotificationType.PAYMENT_REMINDER,
    ]:
        return preferences.fine_payment_notifications_enabled

    return True


def create_in_app_notification(
    *,
    recipient,
    title,
    message,
    notification_type=Notification.NotificationType.GENERAL,
    related_url="",
    respect_preferences=True,
):
    if respect_preferences and not is_notification_enabled(
        recipient, notification_type, channel="in_app"
    ):
        return None

    return Notification.objects.create(
        recipient=recipient,
        title=title,
        message=message,
        notification_type=notification_type,
        related_url=related_url or "",
    )


def send_email_notification(
    *,
    recipient_email,
    subject,
    message,
    html_message=None,
    template_name=None,
    context=None,
):
    if not recipient_email:
        logger.warning("Skipping email notification: missing recipient email.")
        return False

    try:
        rendered_html = html_message
        if rendered_html is None and template_name:
            ctx = dict(context or {})
            ctx.setdefault("subject", subject)
            ctx.setdefault("message", message)
            rendered_html = render_to_string(template_name, ctx)

        email = EmailMultiAlternatives(
            subject=subject,
            body=message,
            from_email=getattr(
                settings,
                "DEFAULT_FROM_EMAIL",
                "Smart Library <noreply@smartlibrary.local>",
            ),
            to=[recipient_email],
        )
        if rendered_html:
            email.attach_alternative(rendered_html, "text/html")
        email.send(fail_silently=False)
        return True
    except Exception:
        logger.exception(
            "Failed to send email notification to %s (subject=%s)",
            recipient_email,
            subject,
        )
        return False


def send_notification(
    *,
    recipient,
    title,
    message,
    notification_type=Notification.NotificationType.GENERAL,
    related_url="",
    email_subject=None,
    email_template=None,
    email_context=None,
    send_email=True,
    respect_preferences=True,
):
    notification = create_in_app_notification(
        recipient=recipient,
        title=title,
        message=message,
        notification_type=notification_type,
        related_url=related_url,
        respect_preferences=respect_preferences,
    )

    if send_email and recipient.email:
        email_allowed = (
            not respect_preferences
            or is_notification_enabled(
                recipient, notification_type, channel="email"
            )
        )
        if email_allowed:
            subject = email_subject or title
            ctx = dict(email_context or {})
            ctx.setdefault(
                "recipient_name",
                recipient.get_full_name() or recipient.username,
            )
            ctx.setdefault("title", title)
            ctx.setdefault("message", message)

            def _dispatch_email():
                send_email_notification(
                    recipient_email=recipient.email,
                    subject=subject,
                    message=message,
                    template_name=email_template,
                    context=ctx,
                )

            if "test" in sys.argv:
                transaction.on_commit(_dispatch_email)
            else:
                transaction.on_commit(
                    lambda: threading.Thread(
                        target=_dispatch_email, daemon=True
                    ).start()
                )

    return notification


# --- Event-specific notification helpers ---


def notify_student_welcome(student):
    title = "Welcome to Smart Library"
    message = (
        f"Welcome {student.get_full_name() or student.username}! "
        f"Your Smart Library student account has been created."
    )
    return send_notification(
        recipient=student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.ACCOUNT,
        related_url="/api/auth/me/",
        email_template="notifications/welcome.html",
        email_context={"username": student.username},
    )


def notify_book_issued(loan):
    book_title = loan.book_copy.book.title
    accession_number = loan.book_copy.accession_number
    title = f"Book Issued: {book_title}"
    message = (
        f"'{book_title}' (Accession: {accession_number}) has been issued to you "
        f"on {timezone.localtime(loan.issue_date).date()}. "
        f"Due date: {loan.due_date}."
    )
    return send_notification(
        recipient=loan.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.BOOK_ISSUED,
        related_url=f"/api/circulation/loans/{loan.id}/",
        email_template="notifications/book_issued.html",
        email_context={
            "book_title": book_title,
            "accession_number": accession_number,
            "issue_date": timezone.localtime(loan.issue_date).date(),
            "due_date": loan.due_date,
        },
    )


def notify_book_returned(loan):
    book_title = loan.book_copy.book.title
    accession_number = loan.book_copy.accession_number
    return_date = (
        timezone.localtime(loan.return_date).date()
        if loan.return_date
        else timezone.localdate()
    )
    title = f"Book Returned: {book_title}"
    message = (
        f"'{book_title}' (Accession: {accession_number}) was returned on "
        f"{return_date}."
    )
    return send_notification(
        recipient=loan.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.BOOK_RETURNED,
        related_url=f"/api/circulation/loans/{loan.id}/",
        email_template="notifications/book_returned.html",
        email_context={
            "book_title": book_title,
            "accession_number": accession_number,
            "return_date": return_date,
        },
    )


def notify_book_renewed(loan, previous_due_date):
    book_title = loan.book_copy.book.title
    title = f"Book Renewed: {book_title}"
    message = (
        f"Your loan for '{book_title}' has been renewed. "
        f"Previous due date: {previous_due_date}. "
        f"New due date: {loan.due_date}."
    )
    return send_notification(
        recipient=loan.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.BOOK_RENEWED,
        related_url=f"/api/circulation/loans/{loan.id}/",
        email_template="notifications/book_renewed.html",
        email_context={
            "book_title": book_title,
            "previous_due_date": previous_due_date,
            "new_due_date": loan.due_date,
        },
    )


def notify_reservation_ready(reservation):
    book_title = reservation.book.title
    expires_str = (
        timezone.localtime(reservation.expires_at).strftime("%Y-%m-%d %H:%M")
        if reservation.expires_at
        else "N/A"
    )
    title = f"Reservation Ready: {book_title}"
    message = (
        f"Your reserved book '{book_title}' is ready for collection. "
        f"Please collect it before {expires_str}."
    )
    return send_notification(
        recipient=reservation.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.RESERVATION_READY,
        related_url=f"/api/reservations/{reservation.id}/",
        email_template="notifications/reservation_ready.html",
        email_context={
            "book_title": book_title,
            "expires_at": expires_str,
        },
    )


def notify_reservation_expired(reservation):
    book_title = reservation.book.title
    title = f"Reservation Expired: {book_title}"
    message = (
        f"Your reservation for '{book_title}' has expired because it was not "
        f"collected within the hold period."
    )
    return send_notification(
        recipient=reservation.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.RESERVATION_EXPIRED,
        related_url=f"/api/reservations/{reservation.id}/",
        email_template="notifications/reservation_expired.html",
        email_context={"book_title": book_title},
    )


def notify_reservation_cancelled(reservation):
    book_title = reservation.book.title
    title = f"Reservation Cancelled: {book_title}"
    message = f"Your reservation for '{book_title}' has been cancelled."
    return send_notification(
        recipient=reservation.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.RESERVATION_CANCELLED,
        related_url=f"/api/reservations/{reservation.id}/",
        email_template="notifications/reservation_cancelled.html",
        email_context={"book_title": book_title},
    )


def notify_fine_generated(fine):
    book_title = fine.loan.book_copy.book.title
    title = f"Fine Generated: {book_title}"
    message = (
        f"A fine of ₹{fine.amount:.2f} has been generated for overdue return "
        f"of '{book_title}'."
    )
    return send_notification(
        recipient=fine.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.FINE_GENERATED,
        related_url=f"/api/fines/{fine.id}/",
        email_template="notifications/fine_generated.html",
        email_context={
            "book_title": book_title,
            "fine_amount": f"₹{fine.amount:.2f}",
        },
    )


def notify_payment_received(fine, payment):
    remaining = max(
        Decimal(fine.amount) - Decimal(fine.paid_amount), Decimal("0.00")
    )
    title = f"Fine Payment Received (Fine #{fine.id})"
    message = (
        f"Payment of ₹{payment.amount:.2f} received "
        f"(Reference: {payment.transaction_reference or 'N/A'}). "
        f"Remaining balance: ₹{remaining:.2f}."
    )
    return send_notification(
        recipient=fine.student,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.PAYMENT_RECEIVED,
        related_url=f"/api/fines/{fine.id}/",
        email_template="notifications/payment_received.html",
        email_context={
            "payment_amount": f"₹{payment.amount:.2f}",
            "payment_reference": payment.transaction_reference or "N/A",
            "remaining_balance": f"₹{remaining:.2f}",
        },
    )


# --- Background processing preparation (Celery / Celery Beat) ---


def _was_notified_within(recipient, notification_type, related_url, hours):
    cutoff = timezone.now() - timedelta(hours=hours)
    return Notification.objects.filter(
        recipient=recipient,
        notification_type=notification_type,
        related_url=related_url,
        created_at__gte=cutoff,
    ).exists()


def send_upcoming_due_date_reminders(days_before=None):
    from django.contrib.auth import get_user_model
    from apps.circulation.models import BookLoan

    User = get_user_model()
    if days_before is None:
        days_before = getattr(settings, "DUE_DATE_REMINDER_DAYS_BEFORE", 2)

    today = timezone.localdate()
    target_date = today + timedelta(days=days_before)
    window_hours = max((days_before + 1) * 24, 24)

    loan_ids = list(
        BookLoan.objects.filter(
            status=BookLoan.Status.ACTIVE,
            due_date__gte=today,
            due_date__lte=target_date,
            student__is_active=True,
        ).values_list("id", flat=True)
    )

    sent_count = 0
    for loan_id in loan_ids:
        with transaction.atomic():
            loan = (
                BookLoan.objects.select_related(
                    "student", "book_copy", "book_copy__book"
                )
                .filter(pk=loan_id, status=BookLoan.Status.ACTIVE)
                .first()
            )
            if loan is None:
                continue

            User.objects.select_for_update().get(pk=loan.student_id)
            related_url = f"/api/circulation/loans/{loan.id}/"
            if _was_notified_within(
                loan.student,
                Notification.NotificationType.BOOK_DUE,
                related_url,
                window_hours,
            ):
                continue

            book_title = loan.book_copy.book.title
            notif = send_notification(
                recipient=loan.student,
                title=f"Due Date Approaching: {book_title}",
                message=(
                    f"Reminder: '{book_title}' is due on {loan.due_date}. "
                    f"Please return or renew it on time."
                ),
                notification_type=Notification.NotificationType.BOOK_DUE,
                related_url=related_url,
                email_template="notifications/book_due.html",
                email_context={
                    "book_title": book_title,
                    "due_date": loan.due_date,
                },
            )
            if notif is not None:
                sent_count += 1
    return sent_count


def send_overdue_reminders(interval_hours=None):
    from django.contrib.auth import get_user_model
    from apps.circulation.models import BookLoan

    User = get_user_model()
    if interval_hours is None:
        interval_hours = getattr(
            settings, "OVERDUE_REMINDER_INTERVAL_HOURS", 24
        )

    today = timezone.localdate()
    loan_ids = list(
        BookLoan.objects.filter(
            status=BookLoan.Status.ACTIVE,
            due_date__lt=today,
            student__is_active=True,
        ).values_list("id", flat=True)
    )

    sent_count = 0
    for loan_id in loan_ids:
        with transaction.atomic():
            loan = (
                BookLoan.objects.select_related(
                    "student", "book_copy", "book_copy__book"
                )
                .filter(
                    pk=loan_id,
                    status=BookLoan.Status.ACTIVE,
                    due_date__lt=today,
                )
                .first()
            )
            if loan is None:
                continue

            User.objects.select_for_update().get(pk=loan.student_id)
            related_url = f"/api/circulation/loans/{loan.id}/"
            if _was_notified_within(
                loan.student,
                Notification.NotificationType.BOOK_OVERDUE,
                related_url,
                interval_hours,
            ):
                continue

            book_title = loan.book_copy.book.title
            days_overdue = (today - loan.due_date).days
            notif = send_notification(
                recipient=loan.student,
                title=f"Overdue Book: {book_title}",
                message=(
                    f"'{book_title}' was due on {loan.due_date} "
                    f"({days_overdue} day(s) overdue). Please return it as soon as possible."
                ),
                notification_type=Notification.NotificationType.BOOK_OVERDUE,
                related_url=related_url,
                email_template="notifications/book_overdue.html",
                email_context={
                    "book_title": book_title,
                    "due_date": loan.due_date,
                    "days_overdue": days_overdue,
                },
            )
            if notif is not None:
                sent_count += 1
    return sent_count


def send_reservation_expiry_reminders(hours_before=12):
    from apps.reservations.models import Reservation

    now = timezone.now()
    cutoff = now + timedelta(hours=hours_before)
    reservations = Reservation.objects.select_related("student", "book").filter(
        status=Reservation.Status.READY,
        expires_at__gt=now,
        expires_at__lte=cutoff,
    )

    sent_count = 0
    for res in reservations:
        related_url = f"/api/reservations/{res.id}/"
        if _was_notified_within(
            res.student,
            Notification.NotificationType.RESERVATION_READY,
            related_url,
            hours_before,
        ):
            continue
        notif = notify_reservation_ready(res)
        if notif is not None:
            sent_count += 1
    return sent_count


def send_fine_reminders(interval_hours=None):
    from django.contrib.auth import get_user_model
    from apps.fines.models import Fine

    User = get_user_model()
    if interval_hours is None:
        interval_hours = getattr(settings, "FINE_REMINDER_INTERVAL_HOURS", 72)

    fine_ids = list(
        Fine.objects.filter(
            status__in=[Fine.Status.UNPAID, Fine.Status.PARTIALLY_PAID],
            student__is_active=True,
        ).values_list("id", flat=True)
    )

    sent_count = 0
    for fine_id in fine_ids:
        with transaction.atomic():
            fine = (
                Fine.objects.select_related(
                    "student", "loan", "loan__book_copy", "loan__book_copy__book"
                )
                .filter(
                    pk=fine_id,
                    status__in=[
                        Fine.Status.UNPAID,
                        Fine.Status.PARTIALLY_PAID,
                    ],
                )
                .first()
            )
            if fine is None:
                continue

            User.objects.select_for_update().get(pk=fine.student_id)
            related_url = f"/api/fines/{fine.id}/"
            if _was_notified_within(
                fine.student,
                Notification.NotificationType.PAYMENT_REMINDER,
                related_url,
                interval_hours,
            ):
                continue

            outstanding = Decimal(fine.amount) - Decimal(fine.paid_amount)
            book_title = fine.loan.book_copy.book.title
            notif = send_notification(
                recipient=fine.student,
                title=f"Fine Payment Reminder (Fine #{fine.id})",
                message=(
                    f"You have an outstanding fine of ₹{outstanding:.2f} for "
                    f"'{book_title}'. Please clear your balance at the library."
                ),
                notification_type=Notification.NotificationType.PAYMENT_REMINDER,
                related_url=related_url,
            )
            if notif is not None:
                sent_count += 1
    return sent_count


def cleanup_old_notifications(retention_days=None):
    """
    Deletes read notifications older than `retention_days`.
    Never deletes unread notifications or financial/audit records.
    """
    if retention_days is None:
        retention_days = getattr(settings, "NOTIFICATION_RETENTION_DAYS", 90)

    cutoff = timezone.now() - timedelta(days=retention_days)
    deleted_count, _ = Notification.objects.filter(
        is_read=True,
        created_at__lt=cutoff,
    ).delete()
    return deleted_count
