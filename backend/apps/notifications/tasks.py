import logging

from celery import shared_task
from django.db import InterfaceError, OperationalError

from .services import (
    cleanup_old_notifications,
    send_fine_reminders,
    send_overdue_reminders,
    send_upcoming_due_date_reminders,
)


logger = logging.getLogger(__name__)


@shared_task(
    bind=True,
    autoretry_for=(OperationalError, InterfaceError, ConnectionError),
    retry_backoff=True,
    retry_backoff_max=300,
    max_retries=3,
    ignore_result=True,
)
def send_due_date_reminders_task(self):
    try:
        sent_count = send_upcoming_due_date_reminders()
        logger.info("Sent %s due-date reminder notification(s).", sent_count)
        return sent_count
    except Exception:
        logger.exception("Error in send_due_date_reminders_task.")
        raise


@shared_task(
    bind=True,
    autoretry_for=(OperationalError, InterfaceError, ConnectionError),
    retry_backoff=True,
    retry_backoff_max=300,
    max_retries=3,
    ignore_result=True,
)
def send_overdue_reminders_task(self):
    try:
        sent_count = send_overdue_reminders()
        logger.info("Sent %s overdue reminder notification(s).", sent_count)
        return sent_count
    except Exception:
        logger.exception("Error in send_overdue_reminders_task.")
        raise


@shared_task(
    bind=True,
    autoretry_for=(OperationalError, InterfaceError, ConnectionError),
    retry_backoff=True,
    retry_backoff_max=300,
    max_retries=3,
    ignore_result=True,
)
def send_fine_reminders_task(self):
    try:
        sent_count = send_fine_reminders()
        logger.info("Sent %s fine reminder notification(s).", sent_count)
        return sent_count
    except Exception:
        logger.exception("Error in send_fine_reminders_task.")
        raise


@shared_task(
    bind=True,
    autoretry_for=(OperationalError, InterfaceError, ConnectionError),
    retry_backoff=True,
    retry_backoff_max=300,
    max_retries=3,
    ignore_result=True,
)
def cleanup_old_notifications_task(self):
    try:
        deleted_count = cleanup_old_notifications()
        logger.info("Cleaned up %s old read notification(s).", deleted_count)
        return deleted_count
    except Exception:
        logger.exception("Error in cleanup_old_notifications_task.")
        raise
