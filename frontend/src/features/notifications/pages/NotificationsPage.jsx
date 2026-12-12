import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, RefreshCw, Settings } from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Select,
  SkeletonCard,
} from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import NotificationItem from "../components/NotificationItem";
import NotificationSummaryCards from "../components/NotificationSummaryCards";
import notificationService from "../services/notificationService";

const PAGE_SIZE = 10;

const NOTIFICATION_TYPE_OPTIONS = [
  { value: "GENERAL", label: "General" },
  { value: "ACCOUNT", label: "Account" },
  { value: "BOOK_ISSUED", label: "Book Issued" },
  { value: "BOOK_RETURNED", label: "Book Returned" },
  { value: "BOOK_RENEWED", label: "Book Renewed" },
  { value: "BOOK_DUE", label: "Book Due" },
  { value: "BOOK_OVERDUE", label: "Book Overdue" },
  { value: "DUE_REMINDER", label: "Due Reminder" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "RESERVATION", label: "Reservation" },
  { value: "RESERVATION_READY", label: "Reservation Ready" },
  { value: "RESERVATION_EXPIRED", label: "Reservation Expired" },
  { value: "RESERVATION_CANCELLED", label: "Reservation Cancelled" },
  { value: "FINE", label: "Fine" },
  { value: "FINE_GENERATED", label: "Fine Generated" },
  { value: "PAYMENT_RECEIVED", label: "Payment Received" },
  { value: "PAYMENT_REMINDER", label: "Payment Reminder" },
  { value: "SYSTEM", label: "System" },
];

const NotificationsPage = () => {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [ordering, setOrdering] = useState("-created_at");
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [markingId, setMarkingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, sumRes] = await Promise.all([
        notificationService.listMyNotifications({
          page,
          page_size: PAGE_SIZE,
          is_read: readFilter || undefined,
          notification_type: typeFilter || undefined,
          ordering,
        }),
        notificationService.getSummary(),
      ]);
      setNotifications(listRes?.results || []);
      setCount(listRes?.count || 0);
      setSummary(sumRes);
    } catch (err) {
      setError(extractApiError(err, "Failed to load notifications."));
    } finally {
      setLoading(false);
    }
  }, [page, readFilter, typeFilter, ordering]);

  useEffect(() => {
    let active = true;
    Promise.all([
      notificationService.listMyNotifications({
        page,
        page_size: PAGE_SIZE,
        is_read: readFilter || undefined,
        notification_type: typeFilter || undefined,
        ordering,
      }),
      notificationService.getSummary(),
    ])
      .then(([listRes, sumRes]) => {
        if (!active) return;
        setNotifications(listRes?.results || []);
        setCount(listRes?.count || 0);
        setSummary(sumRes);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "Failed to load notifications."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, readFilter, typeFilter, ordering]);

  const handleMarkRead = async (id) => {
    setMarkingId(id);
    try {
      const updated = await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, ...updated } : n))
      );
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              unread_notifications: Math.max(
                (prev.unread_notifications || 0) - 1,
                0
              ),
              read_notifications: (prev.read_notifications || 0) + 1,
            }
          : prev
      );
      toast.success("Notification marked as read.");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to mark notification as read."));
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead();
      toast.success("All notifications marked as read.");
      fetchAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to mark all as read."));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await notificationService.deleteNotification(deleteTarget.id);
      toast.success("Notification deleted.");
      setDeleteTarget(null);
      fetchAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to delete notification."));
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const unreadCount = summary?.unread_notifications ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={`You have ${unreadCount} unread notification(s).`}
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
              icon={Settings}
              onClick={() => navigate("/app/notifications/preferences")}
            >
              Preferences
            </Button>
            {unreadCount > 0 && (
              <Button
                size="sm"
                icon={CheckCheck}
                loading={markingAll}
                onClick={handleMarkAllRead}
              >
                Mark All Read
              </Button>
            )}
          </>
        }
      />

      <NotificationSummaryCards summary={summary} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <Select
          placeholder="All Read States"
          value={readFilter}
          onChange={(e) => {
            setReadFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: "false", label: "Unread Only" },
            { value: "true", label: "Read Only" },
          ]}
        />
        <Select
          placeholder="All Types"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          options={NOTIFICATION_TYPE_OPTIONS}
        />
        <Select
          value={ordering}
          onChange={(e) => {
            setOrdering(e.target.value);
            setPage(1);
          }}
          options={[
            { value: "-created_at", label: "Newest First" },
            { value: "created_at", label: "Oldest First" },
          ]}
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState description={error} onRetry={fetchAll} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You have no notifications matching the selected filters."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <NotificationItem
              key={n.id}
              notification={n}
              markingId={markingId}
              onView={(item) => navigate(`/app/notifications/${item.id}`)}
              onMarkRead={handleMarkRead}
              onDelete={(item) => setDeleteTarget(item)}
            />
          ))}
        </div>
      )}

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Notification"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmText="Delete"
        loading={deleting}
      />
    </div>
  );
};

export default NotificationsPage;
