import csv
import io
from datetime import date, datetime
from decimal import Decimal

from django.http import HttpResponse, StreamingHttpResponse
from django.utils import timezone

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape, portrait
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


class _Echo:
    def write(self, value):
        return value


def _format_cell_value(value):
    if value is None:
        return ""
    if isinstance(value, datetime):
        return timezone.localtime(value).strftime("%Y-%m-%d %H:%M")
    if isinstance(value, date):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, Decimal):
        return f"{value:.2f}"
    if isinstance(value, bool):
        return "Yes" if value else "No"
    return str(value)


def export_csv_response(*, headers, rows, filename):
    def row_generator():
        pseudo_buffer = _Echo()
        writer = csv.writer(pseudo_buffer)
        # UTF-8 BOM for Excel compatibility
        yield "\ufeff"
        yield writer.writerow(headers)
        for row in rows:
            yield writer.writerow([_format_cell_value(v) for v in row])

    response = StreamingHttpResponse(
        row_generator(),
        content_type="text/csv; charset=utf-8",
    )
    response["Content-Disposition"] = f'attachment; filename="{filename}.csv"'
    return response


def export_excel_response(
    *,
    headers,
    rows,
    filename,
    sheet_name="Report",
    currency_columns=None,
):
    currency_columns = set(currency_columns or [])
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_name[:31]

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(
        start_color="1E3A8A", end_color="1E3A8A", fill_type="solid"
    )
    header_alignment = Alignment(horizontal="left", vertical="center")

    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_alignment

    col_widths = [len(str(h)) for h in headers]

    for row_idx, row in enumerate(rows, start=2):
        excel_row = []
        for col_idx, val in enumerate(row):
            if isinstance(val, datetime):
                cell_val = timezone.localtime(val).replace(tzinfo=None)
            elif isinstance(val, Decimal):
                cell_val = float(val)
            elif isinstance(val, bool):
                cell_val = "Yes" if val else "No"
            elif val is None:
                cell_val = ""
            else:
                cell_val = val
            excel_row.append(cell_val)

            display_len = len(_format_cell_value(val))
            if display_len > col_widths[col_idx]:
                col_widths[col_idx] = min(display_len, 42)

        ws.append(excel_row)

        for col_idx, val in enumerate(row, start=1):
            cell = ws.cell(row=row_idx, column=col_idx)
            if (col_idx - 1) in currency_columns and isinstance(
                val, (Decimal, int, float)
            ):
                cell.number_format = "#,##0.00"
            elif isinstance(val, datetime):
                cell.number_format = "yyyy-mm-dd hh:mm"
            elif isinstance(val, date):
                cell.number_format = "yyyy-mm-dd"

    for col_idx, width in enumerate(col_widths, start=1):
        ws.column_dimensions[get_column_letter(col_idx)].width = max(
            width + 4, 12
        )

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)

    response = HttpResponse(
        output.getvalue(),
        content_type=(
            "application/vnd.openxmlformats-officedocument."
            "spreadsheetml.sheet"
        ),
    )
    response["Content-Disposition"] = f'attachment; filename="{filename}.xlsx"'
    return response


class _NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_page_number(num_pages)
            super().showPage()
        super().save()

    def _draw_page_number(self, page_count):
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#6B7280"))
        width = self._pagesize[0]
        self.drawRightString(
            width - 15 * mm,
            10 * mm,
            f"Page {self._pageNumber} of {page_count}",
        )


def export_pdf_response(
    *,
    title,
    headers,
    rows,
    filename,
    applied_filters=None,
):
    buffer = io.BytesIO()
    pagesize = landscape(A4) if len(headers) >= 7 else portrait(A4)
    doc = SimpleDocTemplate(
        buffer,
        pagesize=pagesize,
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=14 * mm,
        bottomMargin=16 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = styles["Title"]
    title_style.fontSize = 15
    title_style.textColor = colors.HexColor("#1E3A8A")

    meta_style = ParagraphStyle(
        "ReportMeta",
        parent=styles["Normal"],
        fontSize=8.5,
        textColor=colors.HexColor("#4B5563"),
        spaceAfter=4,
    )
    cell_style = ParagraphStyle(
        "ReportCell",
        parent=styles["Normal"],
        fontSize=7.5,
        leading=9.5,
    )
    header_cell_style = ParagraphStyle(
        "ReportHeaderCell",
        parent=styles["Normal"],
        fontSize=8,
        leading=10,
        textColor=colors.white,
        fontName="Helvetica-Bold",
    )

    elements = [Paragraph(title, title_style)]
    generated_at = timezone.localtime().strftime("%Y-%m-%d %H:%M:%S %Z")
    elements.append(Paragraph(f"Generated: {generated_at}", meta_style))

    if applied_filters:
        filter_str = ", ".join(
            f"{k}={v}" for k, v in applied_filters.items() if v not in (None, "")
        )
        if filter_str:
            elements.append(
                Paragraph(f"Applied Filters: {filter_str}", meta_style)
            )

    elements.append(Spacer(1, 4 * mm))

    rows_list = list(rows)
    if not rows_list:
        elements.append(
            Paragraph(
                "No records found matching the selected criteria.",
                styles["Normal"],
            )
        )
    else:
        available_width = pagesize[0] - doc.leftMargin - doc.rightMargin
        col_width = available_width / len(headers)

        table_data = [
            [Paragraph(str(h), header_cell_style) for h in headers]
        ]
        for row in rows_list:
            table_data.append(
                [
                    Paragraph(_format_cell_value(v), cell_style)
                    for v in row
                ]
            )

        table = Table(
            table_data,
            colWidths=[col_width] * len(headers),
            repeatRows=1,
        )
        table.setStyle(
            TableStyle(
                [
                    (
                        "BACKGROUND",
                        (0, 0),
                        (-1, 0),
                        colors.HexColor("#1E3A8A"),
                    ),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    (
                        "ROWBACKGROUNDS",
                        (0, 1),
                        (-1, -1),
                        [colors.white, colors.HexColor("#F9FAFB")],
                    ),
                    (
                        "GRID",
                        (0, 0),
                        (-1, -1),
                        0.4,
                        colors.HexColor("#D1D5DB"),
                    ),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("LEFTPADDING", (0, 0), (-1, -1), 4),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(table)

    doc.build(elements, canvasmaker=_NumberedCanvas)
    buffer.seek(0)

    response = HttpResponse(buffer.getvalue(), content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="{filename}.pdf"'
    return response
