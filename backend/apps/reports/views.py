from rest_framework.permissions import IsAuthenticated
from rest_framework.renderers import JSONRenderer
from rest_framework.views import APIView

from apps.accounts.permissions import IsSuperAdmin, IsSuperAdminOrLibrarian
from .exporters import (
    _format_cell_value,
    export_csv_response,
    export_excel_response,
    export_pdf_response,
)
from .pagination import ReportPagination
from .services import (
    build_activity_report,
    build_book_copies_report,
    build_books_report,
    build_circulation_report,
    build_fine_payments_report,
    build_fines_report,
    build_librarians_report,
    build_overdue_report,
    build_reservations_report,
    build_students_report,
    parse_report_filters,
)


class BaseReportView(APIView):
    renderer_classes = [JSONRenderer]
    report_builder = None

    def perform_content_negotiation(self, request, force=False):
        return (self.get_renderers()[0], "application/json")

    def get(self, request):
        filters = parse_report_filters(request.query_params)
        report = self.report_builder(filters, request.user)

        headers = report["headers"]
        queryset = report["queryset"]
        row_mapper = report["row_mapper"]
        export_format = filters["format"]

        if export_format == "csv":
            rows = (
                row_mapper(obj) for obj in queryset.iterator(chunk_size=500)
            )
            return export_csv_response(
                headers=headers,
                rows=rows,
                filename=report["filename"],
            )

        if export_format == "excel":
            rows = (
                row_mapper(obj) for obj in queryset.iterator(chunk_size=500)
            )
            return export_excel_response(
                headers=headers,
                rows=rows,
                filename=report["filename"],
                sheet_name=report["sheet_name"],
                currency_columns=report.get("currency_columns"),
            )

        if export_format == "pdf":
            rows = [
                row_mapper(obj) for obj in queryset.iterator(chunk_size=500)
            ]
            applied = {
                k: v
                for k, v in filters.items()
                if k != "format" and v not in (None, "")
            }
            return export_pdf_response(
                title=report["title"],
                headers=headers,
                rows=rows,
                filename=report["filename"],
                applied_filters=applied,
            )

        # Default: paginated JSON preview
        paginator = ReportPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        keys = [h.lower().replace(" ", "_") for h in headers]
        data = [
            {
                key: _format_cell_value(val)
                for key, val in zip(keys, row_mapper(obj))
            }
            for obj in page
        ]
        return paginator.get_paginated_response(data)


class BooksReportView(BaseReportView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    report_builder = staticmethod(build_books_report)


class BookCopiesReportView(BaseReportView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    report_builder = staticmethod(build_book_copies_report)


class StudentsReportView(BaseReportView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    report_builder = staticmethod(build_students_report)


class LibrariansReportView(BaseReportView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    report_builder = staticmethod(build_librarians_report)


class CirculationReportView(BaseReportView):
    permission_classes = [IsAuthenticated]
    report_builder = staticmethod(build_circulation_report)


class OverdueReportView(BaseReportView):
    permission_classes = [IsAuthenticated]
    report_builder = staticmethod(build_overdue_report)


class ReservationsReportView(BaseReportView):
    permission_classes = [IsAuthenticated]
    report_builder = staticmethod(build_reservations_report)


class FinesReportView(BaseReportView):
    permission_classes = [IsAuthenticated]
    report_builder = staticmethod(build_fines_report)


class FinePaymentsReportView(BaseReportView):
    permission_classes = [IsAuthenticated]
    report_builder = staticmethod(build_fine_payments_report)


class ActivityReportView(BaseReportView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    report_builder = staticmethod(build_activity_report)
