import { DataTable, StatusBadge } from "../../../components/common";
import { formatDateTime } from "../../../utils/dateUtils";

const PaymentHistoryTable = ({
  payments = [],
  loading = false,
  error = null,
  onRetry,
}) => {
  const columns = [
    {
      key: "id",
      header: "Payment #",
      render: (row) => `#${row.id}`,
    },
    {
      key: "fine_id",
      header: "Fine #",
      render: (row) => `#${row.fine_id}`,
    },
    {
      key: "amount",
      header: "Amount",
      render: (row) => (
        <span className="font-semibold text-emerald-700">₹{row.amount}</span>
      ),
    },
    {
      key: "payment_method",
      header: "Method",
      render: (row) => <StatusBadge status="info" label={row.payment_method} />,
    },
    {
      key: "payment_reference",
      header: "Reference",
      render: (row) => row.payment_reference || "—",
    },
    {
      key: "received_by",
      header: "Received By",
      render: (row) =>
        row.received_by?.full_name || row.received_by?.username || "—",
    },
    {
      key: "payment_date",
      header: "Payment Date",
      render: (row) => formatDateTime(row.payment_date),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={payments}
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyTitle="No payment history"
      emptyDescription="No payments have been recorded for this fine yet."
    />
  );
};

export default PaymentHistoryTable;
