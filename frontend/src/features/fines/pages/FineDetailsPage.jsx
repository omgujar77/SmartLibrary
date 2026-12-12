import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, CreditCard } from "lucide-react";
import {
  Button,
  ErrorState,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { formatDate, formatDateTime } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import PaymentHistoryTable from "../components/PaymentHistoryTable";
import RecordPaymentModal from "../components/RecordPaymentModal";
import WaiveFineModal from "../components/WaiveFineModal";
import fineService from "../services/fineService";

const FineDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStaff =
    user?.role === "SUPER_ADMIN" || user?.role === "LIBRARIAN";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const [fine, setFine] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [payOpen, setPayOpen] = useState(false);
  const [waiveOpen, setWaiveOpen] = useState(false);

  const loadFine = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      fineService.getFine(id),
      fineService.getFinePayments(id),
    ])
      .then(([fineData, paymentList]) => {
        setFine(fineData);
        setPayments(Array.isArray(paymentList) ? paymentList : []);
      })
      .catch((err) => {
        setError(extractApiError(err, "Fine record not found or unavailable."));
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fineService.getFine(id),
      fineService.getFinePayments(id),
    ])
      .then(([fineData, paymentList]) => {
        if (!active) return;
        setFine(fineData);
        setPayments(Array.isArray(paymentList) ? paymentList : []);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(
            extractApiError(err, "Fine record not found or unavailable.")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <LoadingSpinner fullHeight label="Loading fine details..." />;
  }

  if (error || !fine) {
    return (
      <ErrorState
        title="Unable to load fine"
        description={error || "The requested fine record could not be found."}
        onRetry={loadFine}
      />
    );
  }

  const canPayOrWaive =
    fine.status === "UNPAID" || fine.status === "PARTIALLY_PAID";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Fine #${fine.id}`}
        description={fine.book_title}
        breadcrumb={[
          { label: "Fines", to: "/app/fines" },
          { label: `#${fine.id}` },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate("/app/fines")}
            >
              Back to Fines
            </Button>
            {isStaff && canPayOrWaive && (
              <Button
                size="sm"
                icon={CreditCard}
                onClick={() => setPayOpen(true)}
              >
                Record Payment
              </Button>
            )}
            {isSuperAdmin && canPayOrWaive && (
              <Button
                variant="danger"
                size="sm"
                icon={Ban}
                onClick={() => setWaiveOpen(true)}
              >
                Waive Fine
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Fine Summary
            </h2>
            <StatusBadge status={fine.status} />
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Original Amount</dt>
              <dd className="font-semibold text-slate-900">₹{fine.amount}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Paid Amount</dt>
              <dd className="font-semibold text-emerald-700">
                ₹{fine.paid_amount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Outstanding Balance</dt>
              <dd className="font-semibold text-rose-600">
                ₹{fine.outstanding_amount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Issued At</dt>
              <dd className="font-medium text-slate-900">
                {formatDateTime(fine.issued_at)}
              </dd>
            </div>
            {isStaff && (
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Student</dt>
                <dd className="font-medium text-slate-900">
                  {fine.student?.full_name || fine.student?.username}{" "}
                  {fine.student?.student_id
                    ? `(${fine.student.student_id})`
                    : ""}
                </dd>
              </div>
            )}
            <div className="col-span-2">
              <dt className="text-xs text-slate-500">Reason</dt>
              <dd className="font-medium text-slate-900">
                {fine.reason || "—"}
              </dd>
            </div>
          </dl>

          {fine.status === "WAIVED" && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1">
              <p className="font-semibold text-slate-800">
                Waiver Information
              </p>
              <p className="text-slate-600">
                Waived By:{" "}
                {fine.waived_by?.full_name ||
                  fine.waived_by?.username ||
                  "—"}{" "}
                on {formatDateTime(fine.waived_at)}
              </p>
              <p className="text-slate-600">
                Reason: {fine.waiver_reason || "—"}
              </p>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Related Loan
          </h2>
          {fine.loan ? (
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Loan ID</dt>
                <dd className="font-medium text-slate-900">
                  #{fine.loan.id}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Loan Status</dt>
                <dd>
                  <StatusBadge status={fine.loan.status} />
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Book Title</dt>
                <dd className="font-medium text-slate-900">
                  {fine.loan.book_title}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Accession #</dt>
                <dd className="font-medium text-slate-900">
                  {fine.loan.accession_number}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Issue Date</dt>
                <dd className="font-medium text-slate-900">
                  {formatDate(fine.loan.issue_date)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Due Date</dt>
                <dd className="font-medium text-slate-900">
                  {formatDate(fine.loan.due_date)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Return Date</dt>
                <dd className="font-medium text-slate-900">
                  {formatDate(fine.loan.return_date)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-slate-500">No loan information.</p>
          )}
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Payment History
        </h2>
        <PaymentHistoryTable payments={payments} />
      </section>

      {isStaff && (
        <RecordPaymentModal
          isOpen={payOpen}
          onClose={() => setPayOpen(false)}
          fine={fine}
          onPaid={loadFine}
        />
      )}

      {isSuperAdmin && (
        <WaiveFineModal
          isOpen={waiveOpen}
          onClose={() => setWaiveOpen(false)}
          fine={fine}
          onWaived={loadFine}
        />
      )}
    </div>
  );
};

export default FineDetailsPage;
