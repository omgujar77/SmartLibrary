import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeftRight,
  BookCheck,
  Clock,
  Plus,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  Button,
  ErrorState,
  PageHeader,
  StatCard,
} from "../../../components/common";
import useDebounce from "../../../hooks/useDebounce";
import { extractApiError } from "../../books/services/bookService";
import dashboardService from "../../dashboard/services/dashboardService";
import OverdueLoansTable from "../components/OverdueLoansTable";
import QuickLoanActionCard from "../components/QuickLoanActionCard";
import RenewBookModal from "../components/RenewBookModal";
import ReturnBookModal from "../components/ReturnBookModal";
import circulationService from "../services/circulationService";

const PAGE_SIZE = 10;

const CirculationPage = () => {
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [circOverview, setCircOverview] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(null);

  const [overdueLoans, setOverdueLoans] = useState([]);
  const [overdueCount, setOverdueCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [ordering, setOrdering] = useState("due_date");
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError] = useState(null);

  const [returnLoan, setReturnLoan] = useState(null);
  const [renewLoanId, setRenewLoanId] = useState(null);

  const fetchSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const [ovSum, libDash] = await Promise.all([
        circulationService.getOverdueSummary(),
        dashboardService.getLibrarianDashboard().catch(() => null),
      ]);
      setSummary(ovSum);
      setCircOverview(libDash?.circulation_overview || null);
    } catch (err) {
      setSummaryError(
        extractApiError(err, "Failed to load circulation summary.")
      );
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const fetchOverdueList = useCallback(async () => {
    setTableLoading(true);
    setTableError(null);
    try {
      const res = await circulationService.listOverdueLoans({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering,
      });
      setOverdueLoans(res?.results || []);
      setOverdueCount(res?.count || 0);
    } catch (err) {
      setTableError(extractApiError(err, "Failed to load overdue loans."));
    } finally {
      setTableLoading(false);
    }
  }, [page, debouncedSearch, ordering]);

  useEffect(() => {
    let active = true;
    Promise.all([
      circulationService.getOverdueSummary(),
      dashboardService.getLibrarianDashboard().catch(() => null),
    ])
      .then(([ovSum, libDash]) => {
        if (!active) return;
        setSummary(ovSum);
        setCircOverview(libDash?.circulation_overview || null);
        setSummaryError(null);
      })
      .catch((err) => {
        if (active) {
          setSummaryError(
            extractApiError(err, "Failed to load circulation summary.")
          );
        }
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    circulationService
      .listOverdueLoans({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering,
      })
      .then((res) => {
        if (!active) return;
        setOverdueLoans(res?.results || []);
        setOverdueCount(res?.count || 0);
        setTableError(null);
      })
      .catch((err) => {
        if (active) {
          setTableError(
            extractApiError(err, "Failed to load overdue loans.")
          );
        }
      })
      .finally(() => {
        if (active) setTableLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedSearch, ordering]);

  const handleRefreshAll = () => {
    fetchSummary();
    fetchOverdueList();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Circulation Management"
        description="Issue books, process returns and renewals, and monitor overdue loans."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={handleRefreshAll}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={AlertCircle}
              onClick={() => navigate("/app/circulation/overdue")}
            >
              Overdue Books
            </Button>
            <Button
              size="sm"
              icon={Plus}
              onClick={() => navigate("/app/circulation/issue")}
            >
              Issue Book
            </Button>
          </>
        }
      />

      {summaryError ? (
        <ErrorState description={summaryError} onRetry={fetchSummary} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Active Loans"
            value={
              summaryLoading ? "—" : summary?.total_active_loans ?? 0
            }
            icon={ArrowLeftRight}
            description={
              circOverview
                ? `Today: ${circOverview.todays_issues ?? 0} issued`
                : "Currently borrowed copies"
            }
          />
          <StatCard
            title="Overdue Loans"
            value={
              summaryLoading ? "—" : summary?.total_overdue_loans ?? 0
            }
            icon={AlertCircle}
            description={
              summary
                ? `1–7d: ${summary.overdue_1_to_7_days} · 8–30d: ${summary.overdue_8_to_30_days} · 30+d: ${summary.overdue_more_than_30_days}`
                : undefined
            }
          />
          <StatCard
            title="Today's Returns"
            value={
              summaryLoading ? "—" : circOverview?.todays_returns ?? "—"
            }
            icon={BookCheck}
            description={
              circOverview
                ? `Due within 2 days: ${circOverview.loans_approaching_due_date ?? 0}`
                : "Returned today"
            }
          />
          <StatCard
            title="Accrued Overdue Fines"
            value={
              summaryLoading
                ? "—"
                : `₹${summary?.total_outstanding_overdue_fine ?? "0.00"}`
            }
            icon={Wallet}
            description="Calculated across active overdue loans"
          />
        </div>
      )}

      <QuickLoanActionCard
        onReturnLoanId={(id) => setReturnLoan({ loan_id: id })}
        onRenewLoanId={(id) => setRenewLoanId(id)}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-rose-500" />
            <h2 className="text-base font-semibold text-slate-900">
              Active Overdue Loans
            </h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/app/circulation/overdue")}
          >
            Open Full Overdue View
          </Button>
        </div>

        <OverdueLoansTable
          loans={overdueLoans}
          count={overdueCount}
          page={page}
          pageSize={PAGE_SIZE}
          loading={tableLoading}
          error={tableError}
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
          onRetry={fetchOverdueList}
          onReturnClick={(row) => setReturnLoan(row)}
        />
      </section>

      <ReturnBookModal
        isOpen={Boolean(returnLoan)}
        onClose={() => setReturnLoan(null)}
        loan={returnLoan}
        onReturned={handleRefreshAll}
      />

      <RenewBookModal
        isOpen={Boolean(renewLoanId)}
        onClose={() => setRenewLoanId(null)}
        loanId={renewLoanId}
        onRenewed={handleRefreshAll}
      />
    </div>
  );
};

export default CirculationPage;
