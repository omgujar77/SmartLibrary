from django.urls import path

from .views import (
    MyReservationListView,
    ReservationCancelView,
    ReservationDetailView,
    ReservationListCreateView,
    ReservationSummaryView,
)


urlpatterns = [
    path(
        "",
        ReservationListCreateView.as_view(),
        name="reservation-list-create",
    ),
    path(
        "my/",
        MyReservationListView.as_view(),
        name="my-reservation-list",
    ),
    path(
        "summary/",
        ReservationSummaryView.as_view(),
        name="reservation-summary",
    ),
    path(
        "<int:pk>/",
        ReservationDetailView.as_view(),
        name="reservation-detail",
    ),
    path(
        "<int:pk>/cancel/",
        ReservationCancelView.as_view(),
        name="reservation-cancel",
    ),
]
