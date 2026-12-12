import { Undo2 } from "lucide-react";
import {
  Button,
  DataTable,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
} from "../../../components/common";
import { formatDate } from "../../../utils/dateUtils";

const ORDERING_OPTIONS = [
  { value: "due_date", label: "Due Date (Oldest)" },
  { value: "-due_date", label: "Due Date (Newest)" },
  { value: "-overdue_days", label: "Most Overdue First" },
  { value: "overdue_days", label: "Least Overdue First" },
];

const OverdueLoansTable = ({
  loans = [],
  count = 0,
  page = 1,
  pageSize = 10,
  loading = false,
  error = null,
  search = "",
  ordering = "due_date",
  onSearchChange,
  onOrderingChange,
  onPageChange,
  onRetry,
  onReturnClick,
}) => {
  const columns = [
    {
      key: "loan_id",
      header: "Loan #",
      render: (row) => `#${row.loan_id}`,
    },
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
    {
      key: "book_title",
      header: "Book",
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.book_title}</p>
          <p className="text-xs text-slate-500">
            Acc: {row.accession_number}
            {row.isbn ? ` · ISBN: ${row.isbn}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "issue_date",
      header: "Issued",
      render: (row) => formatDate(row.issue_date),
    },
    {
      key: "due_date",
      header: "Due Date",
      render: (row) => formatDate(row.due_date),
    },
    {
      key: "days_overdue",
      header: "Overdue",
      render: (row) => (
        <StatusBadge
          status="overdue"
          label={`${row.days_overdue} day(s)`}
        />
      ),
    },
    {
      key: "calculated_fine_amount",
      header: "Accrued Fine",
      render: (row) => (
        <span className="font-semibold text-slate-900">
          ₹{row.calculated_fine_amount}
        </span>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <SearchInput
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onClear={() => onSearchChange?.("")}
            placeholder="Search student, ID, book title, ISBN, accession #..."
            className="w-full sm:max-w-sm"
          />
          <div className="w-full sm:w-52">
            <Select
              value={ordering}
              onChange={(e) => onOrderingChange?.(e.target.value)}
              options={ORDERING_OPTIONS}
            />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Overdue records:{" "}
          <span className="font-semibold text-slate-800">{count}</span>
        </p>
      </div>

      <DataTable
        columns={columns}
        data={loans}
        rowKey="loan_id"
        loading={loading}
        error={error}
        onRetry={onRetry}
        emptyTitle="No overdue loans"
        emptyDescription="All active loans are currently within their due dates."
        actions={(row) => (
          <Button
            variant="outline"
            size="sm"
            icon={Undo2}
            onClick={() => onReturnClick?.(row)}
          >
            Return
          </Button>
        )}
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  );
};

export default OverdueLoansTable;
