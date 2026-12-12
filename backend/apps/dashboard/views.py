from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import (
    IsStudent,
    IsSuperAdmin,
    IsSuperAdminOrLibrarian,
)
from .services import (
    get_category_distribution,
    get_circulation_trends,
    get_fine_collection_trends,
    get_librarian_dashboard_data,
    get_overdue_analysis,
    get_popular_books,
    get_student_dashboard_data,
    get_super_admin_dashboard_data,
    parse_analytics_params,
)


def _success_response(data, message):
    return Response(
        {
            "success": True,
            "message": message,
            "data": data,
        },
        status=status.HTTP_200_OK,
    )


class SuperAdminDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        data = get_super_admin_dashboard_data()
        return _success_response(
            data, "Super Admin dashboard data retrieved successfully."
        )


class LibrarianDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        data = get_librarian_dashboard_data()
        return _success_response(
            data, "Librarian dashboard data retrieved successfully."
        )


class StudentDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        data = get_student_dashboard_data(request.user)
        return _success_response(
            data, "Student dashboard data retrieved successfully."
        )


class CirculationTrendsAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        start_date, end_date, group_by = parse_analytics_params(
            request.query_params
        )
        trends = get_circulation_trends(start_date, end_date, group_by)
        return _success_response(
            {
                "start_date": start_date,
                "end_date": end_date,
                "group_by": group_by,
                "trends": trends,
            },
            "Circulation trends retrieved successfully.",
        )


class PopularBooksAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        raw_start = request.query_params.get("start_date")
        raw_end = request.query_params.get("end_date")
        start_date = end_date = None
        if raw_start or raw_end:
            start_date, end_date, _ = parse_analytics_params(
                request.query_params
            )

        raw_limit = request.query_params.get("limit", "10")
        try:
            limit = int(raw_limit)
        except ValueError:
            raise ValidationError({"limit": "Must be a positive integer."})
        if limit < 1 or limit > 100:
            raise ValidationError({"limit": "Must be between 1 and 100."})

        books = get_popular_books(
            start_date=start_date,
            end_date=end_date,
            limit=limit,
        )
        return _success_response(
            {"books": books},
            "Popular books analytics retrieved successfully.",
        )


class CategoryDistributionAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        categories = get_category_distribution()
        return _success_response(
            {"categories": categories},
            "Category distribution retrieved successfully.",
        )


class FineCollectionTrendsAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        start_date, end_date, group_by = parse_analytics_params(
            request.query_params
        )
        trends = get_fine_collection_trends(start_date, end_date, group_by)
        return _success_response(
            {
                "start_date": start_date,
                "end_date": end_date,
                "group_by": group_by,
                "trends": trends,
            },
            "Fine collection trends retrieved successfully.",
        )


class OverdueAnalysisAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]

    def get(self, request):
        analysis = get_overdue_analysis()
        return _success_response(
            analysis,
            "Overdue analysis retrieved successfully.",
        )
