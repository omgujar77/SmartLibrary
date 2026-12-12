import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeftRight,
  BookCheck,
  BookCopy,
  BookOpen,
  CalendarClock,
  Clock,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  Button,
  ErrorState,
  PageHeader,
  StatCard,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import DashboardAnalyticsSection from "../components/DashboardAnalyticsSection";
import DashboardSkeleton from "../components/DashboardSkeleton";
import RecentActivityList from "../components/RecentActivityList";
import dashboardService from "../services/dashboardService";

const LibrarianDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await dashboardService.getLibrarianDashboard();
      setData(result);
    } catch {
      setError("Failed to load Librarian dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    dashboardService
      .getLibrarianDashboard()
      .then((result) => {
        if (active) {
          setData(result);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError("Failed to load Librarian dashboard statistics.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = () => {
    loadDashboard();
    setRefreshKey((k) => k + 1);
  };

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.username ||
    "Librarian";

  const bookStats = data?.book_statistics || {};
  const circ = data?.circulation_overview || {};
  const res = data?.reservation_overview || {};
  const fine = data?.fine_overview || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${displayName}`}
        description="Daily library operations: inventory, circulation, reservations, and collections."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={handleRefresh}
              disabled={loading}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate("/app/circulation")}
            >
              Circulation Desk
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/app/books")}
            >
              Catalog
            </Button>
          </>
        }
      />

      {loading ? (
        <DashboardSkeleton />
      ) : error ? (
        <ErrorState description={error} onRetry={loadDashboard} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Books"
              value={bookStats.total_books ?? 0}
              icon={BookOpen}
              description={`Total physical copies: ${bookStats.total_copies ?? 0}`}
            />
            <StatCard
              title="Available Copies"
              value={bookStats.available_copies ?? 0}
              icon={BookCheck}
              description={`Damaged / lost: ${bookStats.damaged_and_lost_copies ?? 0}`}
            />
            <StatCard
              title="Currently Issued"
              value={circ.currently_issued_books ?? 0}
              icon={ArrowLeftRight}
              description={`Today: ${circ.todays_issues ?? 0} issued, ${circ.todays_returns ?? 0} returned`}
            />
            <StatCard
              title="Overdue Books"
              value={circ.overdue_books ?? 0}
              icon={AlertCircle}
              description={`Due within 2 days: ${circ.loans_approaching_due_date ?? 0}`}
            />
            <StatCard
              title="Waiting Reservations"
              value={res.waiting_reservations ?? 0}
              icon={Clock}
              description="Students in FIFO queue"
            />
            <StatCard
              title="Ready Reservations"
              value={res.ready_reservations ?? 0}
              icon={CalendarClock}
              description={`Expiring within 24h: ${res.reservations_requiring_attention ?? 0}`}
            />
            <StatCard
              title="Outstanding Fines"
              value={`₹${fine.total_outstanding_fines ?? "0.00"}`}
              icon={BookCopy}
              description={`Unpaid: ${fine.unpaid_fines ?? 0} · Partial: ${fine.partially_paid_fines ?? 0}`}
            />
            <StatCard
              title="Today's Collections"
              value={`₹${fine.todays_fine_collections ?? "0.00"}`}
              icon={Wallet}
              description="Fine payments received today"
            />
          </div>

          <DashboardAnalyticsSection refreshKey={refreshKey} />

          <RecentActivityList
            title="Recent Library Activity"
            activities={data?.recent_library_activity || []}
          />
        </>
      )}
    </div>
  );
};

export default LibrarianDashboard;
