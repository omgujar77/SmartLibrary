import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, Wallet } from "lucide-react";
import {
  Button,
  ErrorState,
  PageHeader,
  StatCard,
} from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import FineTable from "../components/FineTable";
import PaymentHistoryTable from "../components/PaymentHistoryTable";
import fineService from "../services/fineService";

const MyFinesPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMyFines = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fineService.getMyFines();
      setData(res);
    } catch (err) {
      setError(extractApiError(err, "Failed to load your fine history."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fineService
      .getMyFines()
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load your fine history."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fines = data?.fines || [];
  const payments = data?.payment_history || [];

  const totalOriginal = fines.reduce(
    (acc, f) => acc + (Number(f.amount) || 0),
    0
  );
  const totalPaid = fines.reduce(
    (acc, f) => acc + (Number(f.paid_amount) || 0),
    0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Fines"
        description="View your library fines, outstanding balance, and payment history."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={fetchMyFines}
          >
            Refresh
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={fetchMyFines} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Fines"
              value={loading ? "—" : data?.total_fines ?? 0}
              icon={AlertCircle}
              description={
                data
                  ? `Unpaid: ${data.unpaid_fines} · Partial: ${data.partially_paid_fines}`
                  : undefined
              }
            />
            <StatCard
              title="Total Fine Amount"
              value={loading ? "—" : `₹${totalOriginal.toFixed(2)}`}
              icon={Wallet}
            />
            <StatCard
              title="Total Paid"
              value={loading ? "—" : `₹${totalPaid.toFixed(2)}`}
              icon={CheckCircle2}
              description={
                data
                  ? `Paid: ${data.paid_fines} · Waived: ${data.waived_fines}`
                  : undefined
              }
            />
            <StatCard
              title="Remaining Balance"
              value={
                loading
                  ? "—"
                  : `₹${data?.total_outstanding_amount ?? "0.00"}`
              }
              icon={Wallet}
            />
          </div>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              My Fine Records
            </h2>
            <FineTable
              fines={fines}
              loading={loading}
              isStaff={false}
              isSuperAdmin={false}
            />
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              My Payment History
            </h2>
            <PaymentHistoryTable payments={payments} loading={loading} />
          </section>
        </>
      )}
    </div>
  );
};

export default MyFinesPage;
