import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { Button, PageHeader } from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import useDebounce from "../../../hooks/useDebounce";
import { extractApiError } from "../../books/services/bookService";
import CreateReservationModal from "../components/CreateReservationModal";
import ReservationCancelModal from "../components/ReservationCancelModal";
import ReservationTable from "../components/ReservationTable";
import reservationService from "../services/reservationService";

const PAGE_SIZE = 10;

const MyReservationsPage = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "STUDENT";

  const [reservations, setReservations] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [ordering, setOrdering] = useState("-created_at");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

  const fetchMyReservations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await reservationService.listMyReservations({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        ordering,
      });
      setReservations(res?.results || []);
      setCount(res?.count || 0);
    } catch (err) {
      setError(extractApiError(err, "Failed to load your reservations."));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, ordering]);

  useEffect(() => {
    let active = true;
    reservationService
      .listMyReservations({
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        ordering,
      })
      .then((res) => {
        if (!active) return;
        setReservations(res?.results || []);
        setCount(res?.count || 0);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load your reservations."));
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
        title="My Reservations"
        description="Track your book reservation queue positions, pickup deadlines, and history."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={fetchMyReservations}
            >
              Refresh
            </Button>
            {isStudent && (
              <Button
                size="sm"
                icon={Plus}
                onClick={() => setCreateOpen(true)}
              >
                Reserve Book
              </Button>
            )}
          </>
        }
      />

      <ReservationTable
        reservations={reservations}
        count={count}
        page={page}
        pageSize={PAGE_SIZE}
        loading={loading}
        error={error}
        showStudent={false}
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
        onRetry={fetchMyReservations}
        onCancelClick={(row) => setCancelTarget(row)}
      />

      {isStudent && (
        <CreateReservationModal
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={fetchMyReservations}
        />
      )}

      <ReservationCancelModal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        reservation={cancelTarget}
        onCancelled={fetchMyReservations}
      />
    </div>
  );
};

export default MyReservationsPage;
