from django.urls import path

from .views import (
    ActivityReportView,
    BookCopiesReportView,
    BooksReportView,
    CirculationReportView,
    FinePaymentsReportView,
    FinesReportView,
    LibrariansReportView,
    OverdueReportView,
    ReservationsReportView,
    StudentsReportView,
)


urlpatterns = [
    path("books/", BooksReportView.as_view(), name="report-books"),
    path(
        "book-copies/",
        BookCopiesReportView.as_view(),
        name="report-book-copies",
    ),
    path("students/", StudentsReportView.as_view(), name="report-students"),
    path(
        "librarians/",
        LibrariansReportView.as_view(),
        name="report-librarians",
    ),
    path(
        "circulation/",
        CirculationReportView.as_view(),
        name="report-circulation",
    ),
    path("overdue/", OverdueReportView.as_view(), name="report-overdue"),
    path(
        "reservations/",
        ReservationsReportView.as_view(),
        name="report-reservations",
    ),
    path("fines/", FinesReportView.as_view(), name="report-fines"),
    path(
        "fine-payments/",
        FinePaymentsReportView.as_view(),
        name="report-fine-payments",
    ),
    path("activity/", ActivityReportView.as_view(), name="report-activity"),
]
