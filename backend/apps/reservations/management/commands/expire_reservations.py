from django.core.management.base import BaseCommand

from apps.reservations.services import expire_due_reservations


class Command(BaseCommand):
    help = "Expire overdue READY book reservations and reassign copies."

    def handle(self, *args, **options):
        result = expire_due_reservations()
        self.stdout.write(
            self.style.SUCCESS(
                f"Expired {result['expired_count']} reservation(s); "
                f"reassigned {result['reassigned_count']} copy/copies."
            )
        )
