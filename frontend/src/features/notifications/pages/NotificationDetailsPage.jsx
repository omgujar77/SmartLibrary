import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  ConfirmationDialog,
  ErrorState,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
} from "../../../components/common";
import { formatDateTime } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import notificationService from "../services/notificationService";

const NotificationDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadNotification = useCallback(() => {
    setLoading(true);
    setError(null);
    notificationService
      .getNotification(id)
      .then(async (res) => {
        if (!res.is_read) {
          try {
            const marked = await notificationService.markAsRead(res.id);
            setNotification(marked);
            return;
          } catch {
            // Fall back to fetched notification
          }
        }
        setNotification(res);
      })
      .catch((err) => {
        setError(
          extractApiError(err, "Notification not found or unavailable.")
        );
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    let active = true;
    notificationService
      .getNotification(id)
      .then(async (res) => {
        if (!active) return;
        if (!res.is_read) {
          try {
            const marked = await notificationService.markAsRead(res.id);
            if (active) setNotification(marked);
            return;
          } catch {
            // Fall back to fetched notification
          }
        }
        if (active) setNotification(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            extractApiError(err, "Notification not found or unavailable.")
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

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await notificationService.deleteNotification(id);
      toast.success("Notification deleted.");
      navigate("/app/notifications");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to delete notification."));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullHeight label="Loading notification..." />;
  }

  if (error || !notification) {
    return (
      <ErrorState
        title="Unable to load notification"
        description={error || "The requested notification could not be found."}
        onRetry={loadNotification}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={notification.title}
        breadcrumb={[
          { label: "Notifications", to: "/app/notifications" },
          { label: `#${notification.id}` },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate("/app/notifications")}
            >
              Back
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => setConfirmDeleteOpen(true)}
            >
              Delete
            </Button>
          </>
        }
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={notification.notification_type} />
          <StatusBadge status={notification.is_read ? "read" : "unread"} />
        </div>

        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {notification.message}
        </p>

        <dl className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Received At</dt>
            <dd className="font-medium text-slate-900">
              {formatDateTime(notification.created_at)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Read At</dt>
            <dd className="font-medium text-slate-900">
              {formatDateTime(notification.read_at)}
            </dd>
          </div>
        </dl>
      </div>

      <ConfirmationDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Notification"
        message="Are you sure you want to delete this notification?"
        confirmText="Delete"
        loading={deleting}
      />
    </div>
  );
};

export default NotificationDetailsPage;
