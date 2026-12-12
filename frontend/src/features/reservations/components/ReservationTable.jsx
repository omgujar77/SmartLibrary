import { Eye, XCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  DataTable,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
} from "../../../components/common";
import { formatDate, formatDateTime } from "../../../utils/dateUtils";

const STATUS_OPTIONS = [
  { value: "WAITING", label: "Waiting" },
  { value: "READY", label: "Ready" },
  { value: "FULFILLED", label: "Fulfilled" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "EXPIRED", label: "Expired" },
];

const ORDERING_OPTIONS = [
  { value: "queue_position", label: "Queue Position (Asc)" },
  { value: "-created_at", label: "Newest First" },
  { value: "created_at", label: "Oldest First" },
];

const ReservationTable = ({
  reservations = [],
  count = 0,
  page = 1,
  pageSize = 10,
  loading = false,
  error = null,
  showStudent = false,
  search = "",
  statusFilter = "",
  ordering = "queue_position",
  onSearchChange,
  onStatusChange,
  onOrderingChange,
  onPageChange,
  onRetry,
  onCancelClick,
}) => {
  const navigate = useNavigate();

  const columns = [
    {
      key: "id",
      header: "ID",
      render: (row) => `#${row.id}`,
    },
    ...(showStudent
      ? [
          {
            key: "student",
            header: "Student",
            render: (row) => (
              <div>
                <p className="font-medium text-slate-900">
                  {row.student?.full_name || row.student?.username || "—"}
                </p>
                <p className="text-xs text-slate-500">
                  {row.student?.student_id || row.student?.username || ""}
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "book",
      header: "Book",
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">
            {row.book?.title || "—"}
          </p>
          {row.book?.isbn && (
            <p className="text-xs text-slate-500">ISBN: {row.book.isbn}</p>
          )}
        </div>
      ),
    },
    {
      key: "queue_position",
      header: "Queue #",
      render: (row) =>
        row.status === "WAITING" || row.status === "READY"
          ? `#${row.queue_position}`
          : "—",
    },
    {
      key: "assigned_copy",
      header: "Assigned Copy",
      render: (row) => row.assigned_copy?.accession_number || "—",
    },
    {
      key: "expires_at",
      header: "Hold Expiry",
      render: (row) =>
        row.expires_at ? formatDateTime(row.expires_at) : "—",
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "created_at",
      header: "Reserved On",
      render: (row) => formatDate(row.created_at),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 flex-1">
          <SearchInput
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onClear={() => onSearchChange?.("")}
            placeholder={
              showStudent
                ? "Search student, ID, book title, ISBN..."
                : "Search book title..."
            }
          />
          <Select
            placeholder="All Statuses"
            value={statusFilter}
            onChange={(e) => onStatusChange?.(e.target.value)}
            options={STATUS_OPTIONS}
          />
          <Select
            value={ordering}
            onChange={(e) => onOrderingChange?.(e.target.value)}
            options={ORDERING_OPTIONS}
          />
        </div>
        <p className="text-xs text-slate-500 shrink-0">
          Total: <span className="font-semibold text-slate-800">{count}</span>
        </p>
      </div>

      <DataTable
        columns={columns}
        data={reservations}
        loading={loading}
        error={error}
        onRetry={onRetry}
        emptyTitle="No reservations found"
        emptyDescription="Reservations matching your criteria will appear here."
        actions={(row) => {
          const canCancel =
            row.status === "WAITING" || row.status === "READY";
          return (
            <div className="inline-flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                icon={Eye}
                onClick={() => navigate(`/app/reservations/${row.id}`)}
              >
                View
              </Button>
              {canCancel && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={XCircle}
                  onClick={() => onCancelClick?.(row)}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  Cancel
                </Button>
              )}
            </div>
          );
        }}
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  );
};

export default ReservationTable;
