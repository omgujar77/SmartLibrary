import {
  DataTable,
  Pagination,
  StatusBadge,
} from "../../../components/common";
import { formatDate, formatDateTime } from "../../../utils/dateUtils";

const formatCurrency = (val) => {
  if (val === null || val === undefined || val === "") return "—";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const renderCellValue = (col, row) => {
  const value = row?.[col.key];
  if (value === null || value === undefined || value === "") {
    return <span className="text-slate-400">—</span>;
  }

  switch (col.type) {
    case "status":
      return <StatusBadge status={value} />;
    case "date":
      return formatDate(value);
    case "datetime":
      return formatDateTime(value);
    case "currency":
      return (
        <span className="font-medium text-slate-900 tabular-nums">
          {formatCurrency(value)}
        </span>
      );
    case "number":
      return <span className="tabular-nums">{value}</span>;
    case "mono":
      return <span className="font-mono text-xs text-slate-700">{value}</span>;
    default:
      return value;
  }
};

const ReportPreview = ({
  columns = [],
  rows = [],
  loading = false,
  error = null,
  onRetry,
  page = 1,
  pageSize = 20,
  totalCount = 0,
  onPageChange,
}) => {
  const tableColumns = columns.map((col) => ({
    key: col.key,
    header: col.label,
    render: (row) => renderCellValue(col, row),
  }));

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          {loading
            ? "Loading preview..."
            : `Showing ${rows.length} of ${totalCount} matching record${
                totalCount === 1 ? "" : "s"
              }`}
        </p>
      </div>

      <DataTable
        columns={tableColumns}
        data={rows}
        rowKey={(_, idx) => `report-row-${page}-${idx}`}
        loading={loading}
        error={error}
        onRetry={onRetry}
        emptyTitle="No matching records"
        emptyDescription="No report records matched your current filters."
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  );
};

export default ReportPreview;
