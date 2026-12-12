
from django.contrib import admin

from .models import (
    Category,
    Author,
    Publisher,
    Book,
    BookCopy,
)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "created_at")
    search_fields = ("name",)


@admin.register(Author)
class AuthorAdmin(admin.ModelAdmin):
    list_display = ("name", "email")
    search_fields = ("name",)


@admin.register(Publisher)
class PublisherAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "phone")
    search_fields = ("name",)


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "isbn",
        "category",
        "publisher",
        "language",
        "is_active",
    )

    list_filter = (
        "category",
        "language",
        "is_active",
    )

    search_fields = (
        "title",
        "isbn",
        "authors__name",
    )

    filter_horizontal = ("authors",)


@admin.register(BookCopy)
class BookCopyAdmin(admin.ModelAdmin):
    list_display = (
        "accession_number",
        "book",
        "status",
        "shelf_location",
        "is_active",
    )

    list_filter = (
        "status",
        "is_active",
    )

    search_fields = (
        "accession_number",
        "barcode",
        "book__title",
    )
