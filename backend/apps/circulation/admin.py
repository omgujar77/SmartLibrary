
from django.contrib import admin

from .models import BookLoan, LibrarySettings


@admin.register(BookLoan)
class BookLoanAdmin(admin.ModelAdmin):

    list_display = (
        "student",
        "book_copy",
        "issue_date",
        "due_date",
        "status",
    )

    list_filter = ("status", "issue_date")

    search_fields = (
        "student__username",
        "book_copy__accession_number",
        "book_copy__book__title",
    )


@admin.register(LibrarySettings)
class LibrarySettingsAdmin(admin.ModelAdmin):

    list_display = (
        "max_books_per_student",
        "loan_period_days",
        "fine_per_day",
        "allow_renewals",
    )
