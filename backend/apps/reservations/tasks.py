import logging

from celery import shared_task
from django.db import InterfaceError, OperationalError

from .services import expire_due_reservations


logger = logging.getLogger(__name__)


@shared_task(
    bind=True,
    autoretry_for=(OperationalError, InterfaceError, ConnectionError),
    retry_backoff=True,
    retry_backoff_max=300,
    max_retries=3,
    ignore_result=True,
)
def expire_due_reservations_task(self):
    try:
        result = expire_due_reservations()
        logger.info(
            "Reservation expiry task completed: expired=%s, reassigned=%s",
            result["expired_count"],
            result["reassigned_count"],
        )
        return result
    except Exception:
        logger.exception("Error in expire_due_reservations_task.")
        raise
