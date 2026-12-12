import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  BookOpen,
  CalendarClock,
  History,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  StatCard,
  StatusBadge,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { formatDate, formatRelativeTime } from "../../../utils/dateUtils";
import DashboardSkeleton from "../components/DashboardSkeleton";
import dashboardService from "../services/dashboardService";

const StudentDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await dashboardService.getStudentDashboard();
      setData(result);
    } catch {
      setError("Failed to load your student dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    dashboardService
      .getStudentDashboard()
      .then((result) => {
        if (active) {
          setData(result);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError("Failed to load your student dashboard.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.username ||
    "Student";

  const borrowing = data?.my_borrowing || {};
  const borrowedBooks = borrowing.currently_borrowed_books || [];
  const reservations = data?.my_reservations || [];
  const fines = data?.my_fines || {};
  const notifications = data?.my_notifications || {};

  const overdueCount = borrowedBooks.filter((b) => b.is_overdue).length;

  const borrowingColumns = [
    { key: "book_title", header: "Book Title" },
    { key: "accession_number", header: "Accession #" },
    {
      key: "due_date",
      header: "Due Date",
      render: (row) => formatDate(row.due_date),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge status={row.is_overdue ? "overdue" : "active"} />
      ),
    },
    {
      key: "days",
      header: "Timeline",
      render: (row) =>
        row.is_overdue
          ? `${row.days_overdue} day(s) overdue`
          : `${row.days_remaining} day(s) remaining`,
    },
    {
      key: "renewal_eligible",
      header: "Renewal",
      render: (row) => (
        <StatusBadge
          status={row.renewal_eligible ? "active" : "inactive"}
          label={row.renewal_eligible ? "Eligible" : "Not Eligible"}
        />
      ),
    },
  ];

  const reservationColumns = [
    { key: "book_title", header: "Book Title" },
    { key: "queue_position", header: "Queue #" },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "assigned_copy",
      header: "Assigned Copy",
      render: (row) => row.assigned_copy || "—",
    },
    {
      key: "expires_at",
      header: "Hold Expires",
      render: (row) => (row.expires_at ? formatDate(row.expires_at) : "—"),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${displayName}`}
        description="Track your borrowed books, reservations, fines, and notifications."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={loadDashboard}
              disabled={loading}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate("/app/books")}
            >
              Browse Books
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/app/reservations")}
            >
              Reservations
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/app/fines")}
            >
              My Fines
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
              title="Currently Borrowed"
              value={borrowing.currently_borrowed_count ?? 0}
              icon={BookOpen}
              description={
                overdueCount > 0
                  ? `${overdueCount} overdue loan(s)`
                  : "All borrowed books on time"
              }
            />
            <StatCard
              title="Borrowing History"
              value={borrowing.total_borrowing_history ?? 0}
              icon={History}
              description="Total books borrowed"
            />
            <StatCard
              title="Active Reservations"
              value={reservations.length}
              icon={CalendarClock}
              description="Waiting or ready for pickup"
            />
            <StatCard
              title="Outstanding Fines"
              value={`₹${fines.total_outstanding_amount ?? "0.00"}`}
              icon={Wallet}
              description={`Total paid: ₹${fines.total_amount_paid ?? "0.00"}`}
            />
          </div>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              My Borrowed Books
            </h2>
            <DataTable
              columns={borrowingColumns}
              data={borrowedBooks}
              rowKey="loan_id"
              emptyTitle="No active loans"
              emptyDescription="You do not have any books borrowed right now."
              emptyAction={
                <Button
                  size="sm"
                  onClick={() => navigate("/app/books")}
                >
                  Browse Catalog
                </Button>
              }
            />
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              My Active Reservations
            </h2>
            <DataTable
              columns={reservationColumns}
              data={reservations}
              rowKey="reservation_id"
              emptyTitle="No active reservations"
              emptyDescription="You currently have no books reserved."
            />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Recent Fine Payments
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/app/fines")}
                >
                  View all
                </Button>
              </div>
              {!(fines.recent_payment_history || []).length ? (
                <EmptyState
                  title="No fine payments"
                  description="Your recent fine payment records will appear here."
                  icon={Wallet}
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {fines.recent_payment_history.map((p) => (
                    <li
                      key={p.payment_id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-800">
                          ₹{p.amount} · {p.payment_method}
                        </p>
                        <p className="text-xs text-slate-500">
                          Ref: {p.payment_reference || `FINE-${p.fine_id}`}
                        </p>
                      </div>
                      <span className="text-xs text-slate-400">
                        {formatDate(p.payment_date)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recent Notifications
                  </h2>
                  {(notifications.unread_notifications ?? 0) > 0 && (
                    <StatusBadge
                      status="unread"
                      label={`${notifications.unread_notifications} unread`}
                    />
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/app/notifications")}
                >
                  View all
                </Button>
              </div>
              {!(notifications.recent_notifications || []).length ? (
                <EmptyState
                  title="No notifications"
                  description="You are all caught up."
                  icon={Bell}
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {notifications.recent_notifications.map((n) => (
                    <li key={n.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-slate-800">
                          {n.title}
                        </p>
                        <span className="text-xs text-slate-400 shrink-0">
                          {formatRelativeTime(n.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {n.message}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default StudentDashboard;
