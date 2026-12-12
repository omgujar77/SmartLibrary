import { useCallback, useEffect, useState } from "react";
import {
  BookCheck,
  CalendarCheck,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  Button,
  PageHeader,
  StatCard,
} from "../../../components/common";
import useDebounce from "../../../hooks/useDebounce";
import { extractApiError } from "../../books/services/bookService";
import ReservationCancelModal from "../components/ReservationCancelModal";
import ReservationTable from "../components/ReservationTable";
import reservationService from "../services/reservationService";

const PAGE_SIZE = 10;

const ReservationsManagementPage = () => {
  const [summary, setSummary] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [ordering, setOrdering] = useState("queue_position");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, listRes] = await Promise.all([
        reservationService.getReservationSummary(),
        reservationService.listReservations({
          page,
          page_size: PAGE_SIZE,
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          ordering,
        }),
      ]);
      setSummary(sumRes);
      setReservations(listRes?.results || []);
      setCount(listRes?.count || 0);
    } catch (err) {
      setError(extractApiError(err, "Failed to load reservations."));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, ordering]);

  useEffect(() => {
    let active = true;
    Promise.all([
      reservationService.getReservationSummary(),
      reservationService.listReservations({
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
        setReservations(listRes?.results || []);
        setCount(listRes?.count || 0);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load reservations."));
        }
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
        title="Reservation Management"
        description="Monitor FIFO waiting queues, ready holds, cancellations, and expirations."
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <StatCard
            title="Total Reservations"
            value={summary.total_reservations ?? 0}
            icon={CalendarCheck}
            description={`Active queues: ${summary.books_with_active_waiting_queues ?? 0} book(s)`}
          />
          <StatCard
            title="Waiting"
            value={summary.waiting_reservations ?? 0}
            icon={Clock}
          />
          <StatCard
            title="Ready for Pickup"
            value={summary.ready_reservations ?? 0}
            icon={BookCheck}
          />
          <StatCard
            title="Fulfilled"
            value={summary.fulfilled_reservations ?? 0}
            icon={CheckCircle2}
          />
          <StatCard
            title="Cancelled / Expired"
            value={`${summary.cancelled_reservations ?? 0} / ${summary.expired_reservations ?? 0}`}
            icon={XCircle}
          />
        </div>
      )}

      <ReservationTable
        reservations={reservations}
        count={count}
        page={page}
        pageSize={PAGE_SIZE}
        loading={loading}
        error={error}
        showStudent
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
        onCancelClick={(row) => setCancelTarget(row)}
      />

      <ReservationCancelModal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        reservation={cancelTarget}
        onCancelled={fetchAll}
      />
    </div>
  );
};

export default ReservationsManagementPage;
