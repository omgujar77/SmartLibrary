import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  Button,
  PageHeader,
  StatCard,
} from "../../../components/common";
import useDebounce from "../../../hooks/useDebounce";
import { extractApiError } from "../../books/services/bookService";
import OverdueLoansTable from "../components/OverdueLoansTable";
import ReturnBookModal from "../components/ReturnBookModal";
import circulationService from "../services/circulationService";

const PAGE_SIZE = 10;

const OverdueBooksPage = () => {
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [loans, setLoans] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [ordering, setOrdering] = useState("-overdue_days");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [returnLoan, setReturnLoan] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, listRes] = await Promise.all([
        circulationService.getOverdueSummary(),
        circulationService.listOverdueLoans({
          page,
          page_size: PAGE_SIZE,
          search: debouncedSearch || undefined,
          ordering,
        }),
      ]);
      setSummary(sumRes);
      setLoans(listRes?.results || []);
      setCount(listRes?.count || 0);
    } catch (err) {
      setError(extractApiError(err, "Failed to load overdue books."));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, ordering]);

  useEffect(() => {
    let active = true;
    Promise.all([
      circulationService.getOverdueSummary(),
      circulationService.listOverdueLoans({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering,
      }),
    ])
      .then(([sumRes, listRes]) => {
        if (!active) return;
        setSummary(sumRes);
        setLoans(listRes?.results || []);
        setCount(listRes?.count || 0);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load overdue books."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedSearch, ordering]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overdue Books"
        description="Monitor active overdue loans, age buckets, and accrued fines."
        breadcrumb={[
          { label: "Circulation", to: "/app/circulation" },
          { label: "Overdue Books" },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={fetchAll}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate("/app/circulation")}
            >
              Back to Circulation
            </Button>
          </>
        }
      />

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Overdue Loans"
            value={summary.total_overdue_loans ?? 0}
            icon={AlertCircle}
            description={`Out of ${summary.total_active_loans ?? 0} active loans`}
          />
          <StatCard
            title="1–7 Days Overdue"
            value={summary.overdue_1_to_7_days ?? 0}
            icon={Clock}
          />
          <StatCard
            title="8–30 / 30+ Days"
            value={`${summary.overdue_8_to_30_days ?? 0} / ${summary.overdue_more_than_30_days ?? 0}`}
            icon={Clock}
            description="8–30 days / more than 30 days"
          />
          <StatCard
            title="Total Accrued Fines"
            value={`₹${summary.total_outstanding_overdue_fine ?? "0.00"}`}
            icon={Wallet}
          />
        </div>
      )}

      <OverdueLoansTable
        loans={loans}
        count={count}
        page={page}
        pageSize={PAGE_SIZE}
        loading={loading}
        error={error}
        search={search}
        ordering={ordering}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onOrderingChange={(val) => {
          setOrdering(val);
          setPage(1);
        }}
        onPageChange={setPage}
        onRetry={fetchAll}
        onReturnClick={(row) => setReturnLoan(row)}
      />

      <ReturnBookModal
        isOpen={Boolean(returnLoan)}
        onClose={() => setReturnLoan(null)}
        loan={returnLoan}
        onReturned={fetchAll}
      />
    </div>
  );
};

export default OverdueBooksPage;
