from django.urls import path

from .views import (
    FineDetailView,
    FineListView,
    FinePaymentListCreateView,
    FineSummaryView,
    FineWaiveView,
    MyFineHistoryView,
)


urlpatterns = [
    path("", FineListView.as_view(), name="fine-list"),
    path("my/", MyFineHistoryView.as_view(), name="my-fine-history"),
    path("summary/", FineSummaryView.as_view(), name="fine-summary"),
    path("<int:pk>/", FineDetailView.as_view(), name="fine-detail"),
    path(
        "<int:pk>/payments/",
        FinePaymentListCreateView.as_view(),
        name="fine-payment-list-create",
    ),
    path("<int:pk>/waive/", FineWaiveView.as_view(), name="fine-waive"),
]
