from django.urls import path

from .views import (
    MarkAllNotificationsReadView,
    MarkNotificationReadView,
    MyNotificationListView,
    NotificationDetailDeleteView,
    NotificationPreferenceView,
    NotificationSummaryView,
    UnreadNotificationCountView,
)


urlpatterns = [
    path("my/", MyNotificationListView.as_view(), name="my-notifications"),
    path(
        "unread-count/",
        UnreadNotificationCountView.as_view(),
        name="notification-unread-count",
    ),
    path(
        "mark-all-read/",
        MarkAllNotificationsReadView.as_view(),
        name="notification-mark-all-read",
    ),
    path(
        "preferences/",
        NotificationPreferenceView.as_view(),
        name="notification-preferences",
    ),
    path(
        "summary/",
        NotificationSummaryView.as_view(),
        name="notification-summary",
    ),
    path(
        "<int:pk>/",
        NotificationDetailDeleteView.as_view(),
        name="notification-detail-delete",
    ),
    path(
        "<int:pk>/read/",
        MarkNotificationReadView.as_view(),
        name="notification-mark-read",
    ),
]
