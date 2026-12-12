import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeftRight,
  BookCopy,
  BookOpen,
  CalendarClock,
  RefreshCw,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import {
  Button,
  DataTable,
  ErrorState,
  PageHeader,
  StatCard,
  StatusBadge,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { formatDate } from "../../../utils/dateUtils";
import DashboardAnalyticsSection from "../components/DashboardAnalyticsSection";
import DashboardSkeleton from "../components/DashboardSkeleton";
import RecentActivityList from "../components/RecentActivityList";
import dashboardService from "../services/dashboardService";

const SuperAdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadDashboard = useCallback(async (withSpinner = true) => {
    if (withSpinner) {
      setLoading(true);
      setError(null);
    }
    try {
      const result = await dashboardService.getSuperAdminDashboard();
      setData(result);
    } catch {
      setError("Failed to load Super Admin dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    dashboardService
      .getSuperAdminDashboard()
      .then((result) => {
        if (active) {
          setData(result);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError("Failed to load Super Admin dashboard statistics.");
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
    "Super Admin";

  const userStats = data?.user_statistics || {};
  const bookStats = data?.book_statistics || {};
  const circStats = data?.circulation_statistics || {};
  const resStats = data?.reservation_statistics || {};
  const fineStats = data?.fine_statistics || {};

  const recentUserColumns = [
    { key: "username", header: "Username" },
    { key: "email", header: "Email" },
    {
      key: "role",
      header: "Role",
      render: (row) => <StatusBadge status={row.role} />,
    },
    {
      key: "is_active",
      header: "Status",
      render: (row) => (
        <StatusBadge status={row.is_active ? "active" : "inactive"} />
      ),
    },
    {
      key: "date_joined",
      header: "Joined",
      render: (row) => formatDate(row.date_joined),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${displayName}`}
        description="System-wide overview of users, catalog, circulation, reservations, and fines."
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
              onClick={() => navigate("/app/users")}
            >
              Manage Users
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/app/reports")}
            >
              Reports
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
              title="Total Students"
              value={userStats.total_students ?? 0}
              icon={Users}
              description={`Active users: ${userStats.active_users ?? 0} / ${userStats.total_users ?? 0}`}
            />
            <StatCard
              title="Total Librarians"
              value={userStats.total_librarians ?? 0}
              icon={ShieldCheck}
              description={`Inactive accounts: ${userStats.inactive_users ?? 0}`}
            />
            <StatCard
              title="Book Titles"
              value={bookStats.total_book_titles ?? 0}
              icon={BookOpen}
              description={`Active: ${bookStats.active_books ?? 0} · Inactive: ${bookStats.inactive_books ?? 0}`}
            />
            <StatCard
              title="Physical Copies"
              value={bookStats.total_physical_copies ?? 0}
              icon={BookCopy}
              description={`Available: ${bookStats.available_copies ?? 0} · Issued: ${bookStats.issued_copies ?? 0}`}
            />
            <StatCard
              title="Active Loans"
              value={circStats.currently_active_loans ?? 0}
              icon={ArrowLeftRight}
              description={`Today: ${circStats.todays_issues ?? 0} issued, ${circStats.todays_returns ?? 0} returned`}
            />
            <StatCard
              title="Overdue Loans"
              value={circStats.overdue_loans ?? 0}
              icon={AlertCircle}
              description={`Total historical loans: ${circStats.total_issued_loans ?? 0}`}
            />
            <StatCard
              title="Active Reservations"
              value={
                (resStats.waiting_reservations ?? 0) +
                (resStats.ready_reservations ?? 0)
              }
              icon={CalendarClock}
              description={`Waiting: ${resStats.waiting_reservations ?? 0} · Ready: ${resStats.ready_reservations ?? 0}`}
            />
            <StatCard
              title="Fines Collected"
              value={`₹${fineStats.total_amount_collected ?? "0.00"}`}
              icon={Wallet}
              description={`Outstanding: ₹${fineStats.total_outstanding_amount ?? "0.00"}`}
            />
          </div>

          <DashboardAnalyticsSection refreshKey={refreshKey} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <RecentActivityList
              title="Recent System Activity"
              activities={data?.recent_activity || []}
            />
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Recently Registered Users
              </h2>
              <DataTable
                columns={recentUserColumns}
                data={userStats.recently_registered_users || []}
                emptyTitle="No recent registrations"
                emptyDescription="Newly registered users will appear here."
              />
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default SuperAdminDashboard;
