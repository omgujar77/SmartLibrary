import { Ban, CreditCard, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  DataTable,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
} from "../../../components/common";
import { formatDate } from "../../../utils/dateUtils";

const STATUS_OPTIONS = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PARTIALLY_PAID", label: "Partially Paid" },
  { value: "PAID", label: "Paid" },
  { value: "WAIVED", label: "Waived" },
];

const ORDERING_OPTIONS = [
  { value: "-created_at", label: "Newest First" },
  { value: "created_at", label: "Oldest First" },
  { value: "-amount", label: "Highest Amount" },
  { value: "amount", label: "Lowest Amount" },
];

const FineTable = ({
  fines = [],
  count = 0,
  page = 1,
  pageSize = 10,
  loading = false,
  error = null,
  isSuperAdmin = false,
  isStaff = false,
  search = "",
  statusFilter = "",
  ordering = "-created_at",
  onSearchChange,
  onStatusChange,
  onOrderingChange,
  onPageChange,
  onRetry,
  onPayClick,
  onWaiveClick,
}) => {
  const navigate = useNavigate();

  const columns = [
    { key: "id", header: "Fine #", render: (row) => `#${row.id}` },
    ...(isStaff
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
      key: "book_title",
      header: "Book & Loan",
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.book_title}</p>
          <p className="text-xs text-slate-500">
            Loan #{row.loan_id} · Acc: {row.accession_number}
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Fine",
      render: (row) => `₹${row.amount}`,
    },
    {
      key: "paid_amount",
      header: "Paid",
      render: (row) => `₹${row.paid_amount}`,
    },
    {
      key: "outstanding_amount",
      header: "Outstanding",
      render: (row) => (
        <span className="font-semibold text-slate-900">
          ₹{row.outstanding_amount}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "created_at",
      header: "Created",
      render: (row) => formatDate(row.created_at),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return (
    <div className="space-y-4">
      {isStaff && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 flex-1">
            <SearchInput
              value={search}
              onChange={(e) => onSearchChange?.(e.target.value)}
              onClear={() => onSearchChange?.("")}
              placeholder="Search student, ID, book title, ISBN..."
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
      )}

      <DataTable
        columns={columns}
        data={fines}
        loading={loading}
        error={error}
        onRetry={onRetry}
        emptyTitle="No fines found"
        emptyDescription="Fine records will appear here when overdue books are returned."
        actions={(row) => {
          const canPayOrWaive =
            row.status === "UNPAID" || row.status === "PARTIALLY_PAID";
          return (
            <div className="inline-flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                icon={Eye}
                onClick={() => navigate(`/app/fines/${row.id}`)}
              >
                View
              </Button>
              {isStaff && canPayOrWaive && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={CreditCard}
                  onClick={() => onPayClick?.(row)}
                >
                  Pay
                </Button>
              )}
              {isSuperAdmin && canPayOrWaive && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Ban}
                  onClick={() => onWaiveClick?.(row)}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  Waive
                </Button>
              )}
            </div>
          );
        }}
      />

      {isStaff && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
};

export default FineTable;
