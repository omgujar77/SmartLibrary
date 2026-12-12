import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { Button, PageHeader, StatCard } from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import useDebounce from "../../../hooks/useDebounce";
import { extractApiError } from "../../books/services/bookService";
import FineAnalyticsCharts from "../components/FineAnalyticsCharts";
import FineTable from "../components/FineTable";
import RecordPaymentModal from "../components/RecordPaymentModal";
import WaiveFineModal from "../components/WaiveFineModal";
import fineService from "../services/fineService";

const PAGE_SIZE = 10;

const FinesManagementPage = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const [summary, setSummary] = useState(null);
  const [fines, setFines] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [ordering, setOrdering] = useState("-created_at");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [payTarget, setPayTarget] = useState(null);
  const [waiveTarget, setWaiveTarget] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, listRes] = await Promise.all([
        fineService.getFineSummary(),
        fineService.listFines({
          page,
          page_size: PAGE_SIZE,
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          ordering,
        }),
      ]);
      setSummary(sumRes);
      setFines(listRes?.results || []);
      setCount(listRes?.count || 0);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(extractApiError(err, "Failed to load fines."));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, ordering]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fineService.getFineSummary(),
      fineService.listFines({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        ordering,
      }),
    ])
      .then(([sumRes, listRes]) => {
        if (!active) return;
        setSummary(sumRes);
        setFines(listRes?.results || []);
        setCount(listRes?.count || 0);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "Failed to load fines."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedSearch, statusFilter, ordering]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fine Management"
        description="Track overdue fines, record payments, and manage waivers."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={fetchAll}
          >
            Refresh
          </Button>
        }
      />

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Fines"
            value={summary.total_fine_records ?? 0}
            icon={AlertCircle}
            description={`Original total: ₹${summary.total_original_fine_amount ?? "0.00"}`}
          />
          <StatCard
            title="Amount Collected"
            value={`₹${summary.total_amount_collected ?? "0.00"}`}
            icon={CheckCircle2}
            description={`Paid: ${summary.paid_fine_count ?? 0} · Waived: ${summary.waived_fine_count ?? 0}`}
          />
          <StatCard
            title="Outstanding Balance"
            value={`₹${summary.total_outstanding_amount ?? "0.00"}`}
            icon={Wallet}
            description={`Unpaid: ${summary.unpaid_fine_count ?? 0} · Partial: ${summary.partially_paid_fine_count ?? 0}`}
          />
          <StatCard
            title="Pending Fines"
            value={
              (summary.unpaid_fine_count ?? 0) +
              (summary.partially_paid_fine_count ?? 0)
            }
            icon={AlertCircle}
            description="Unpaid and partially paid"
          />
        </div>
      )}

      <FineAnalyticsCharts summary={summary} refreshKey={refreshKey} />

      <FineTable
        fines={fines}
        count={count}
        page={page}
        pageSize={PAGE_SIZE}
        loading={loading}
        error={error}
        isStaff
        isSuperAdmin={isSuperAdmin}
        search={search}
        statusFilter={statusFilter}
        ordering={ordering}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onStatusChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        onOrderingChange={(val) => {
          setOrdering(val);
          setPage(1);
        }}
        onPageChange={setPage}
        onRetry={fetchAll}
        onPayClick={(row) => setPayTarget(row)}
        onWaiveClick={(row) => setWaiveTarget(row)}
      />

      <RecordPaymentModal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        fine={payTarget}
        onPaid={fetchAll}
      />

      {isSuperAdmin && (
        <WaiveFineModal
          isOpen={Boolean(waiveTarget)}
          onClose={() => setWaiveTarget(null)}
          fine={waiveTarget}
          onWaived={fetchAll}
        />
      )}
    </div>
  );
};

export default FinesManagementPage;
