from django.urls import path

from .views import (
    CategoryDistributionAnalyticsView,
    CirculationTrendsAnalyticsView,
    FineCollectionTrendsAnalyticsView,
    LibrarianDashboardView,
    OverdueAnalysisAnalyticsView,
    PopularBooksAnalyticsView,
    StudentDashboardView,
    SuperAdminDashboardView,
)


urlpatterns = [
    path(
        "super-admin/",
        SuperAdminDashboardView.as_view(),
        name="super-admin-dashboard",
    ),
    path(
        "librarian/",
        LibrarianDashboardView.as_view(),
        name="librarian-dashboard",
    ),
    path(
        "student/",
        StudentDashboardView.as_view(),
        name="student-dashboard",
    ),
    path(
        "analytics/circulation/",
        CirculationTrendsAnalyticsView.as_view(),
        name="analytics-circulation",
    ),
    path(
        "analytics/popular-books/",
        PopularBooksAnalyticsView.as_view(),
        name="analytics-popular-books",
    ),
    path(
        "analytics/categories/",
        CategoryDistributionAnalyticsView.as_view(),
        name="analytics-categories",
    ),
    path(
        "analytics/fines/",
        FineCollectionTrendsAnalyticsView.as_view(),
        name="analytics-fines",
    ),
    path(
        "analytics/overdue/",
        OverdueAnalysisAnalyticsView.as_view(),
        name="analytics-overdue",
    ),
]
