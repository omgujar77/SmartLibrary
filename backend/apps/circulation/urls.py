
from django.urls import path

from .views import (
    BookIssueView,
    BookRenewView,
    BookReturnView,
    OverdueLoanListView,
    OverdueSummaryView,
)


urlpatterns = [
    path("issue/", BookIssueView.as_view(), name="book-issue"),
    path("return/<int:loan_id>/", BookReturnView.as_view(), name="book-return"),
    path("renew/<int:loan_id>/", BookRenewView.as_view(), name="book-renew"),
    path("overdue/", OverdueLoanListView.as_view(), name="overdue-list"),
    path(
        "overdue/summary/",
        OverdueSummaryView.as_view(),
        name="overdue-summary",
    ),
]
