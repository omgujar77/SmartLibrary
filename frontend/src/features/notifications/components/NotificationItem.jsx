import { Check, Eye, Trash2 } from "lucide-react";
import { Button, StatusBadge } from "../../../components/common";
import { formatRelativeTime } from "../../../utils/dateUtils";

const TYPE_VARIANTS = {
  GENERAL: "neutral",
  ACCOUNT: "info",
  BOOK_ISSUED: "info",
  BOOK_RETURNED: "success",
  BOOK_RENEWED: "info",
  BOOK_DUE: "warning",
  DUE_REMINDER: "warning",
  BOOK_OVERDUE: "danger",
  OVERDUE: "danger",
  RESERVATION: "info",
  RESERVATION_READY: "success",
  RESERVATION_EXPIRED: "danger",
  RESERVATION_CANCELLED: "neutral",
  FINE: "warning",
  FINE_GENERATED: "danger",
  PAYMENT_RECEIVED: "success",
  PAYMENT_REMINDER: "warning",
  SYSTEM: "neutral",
};

const NotificationItem = ({
  notification,
  onView,
  onMarkRead,
  onDelete,
  markingId = null,
}) => {
  const isUnread = !notification.is_read;

  return (
    <div
      className={[
        "rounded-2xl border p-4 transition-colors",
        isUnread
          ? "border-indigo-200 bg-indigo-50/40"
          : "border-slate-200 bg-white",
      ].join(" ")}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isUnread && (
              <span
                className="h-2 w-2 rounded-full bg-indigo-600 shrink-0"
                aria-label="Unread"
              />
            )}
            <button
              type="button"
              onClick={() => onView?.(notification)}
              className="text-left text-sm font-semibold text-slate-900 hover:text-indigo-600"
            >
              {notification.title}
            </button>
            <StatusBadge
              status={notification.notification_type}
              variant={
                TYPE_VARIANTS[notification.notification_type] || "neutral"
              }
            />
          </div>

          <p className="text-sm text-slate-600 line-clamp-2">
            {notification.message}
          </p>

          <p className="text-xs text-slate-400">
            {formatRelativeTime(notification.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            icon={Eye}
            onClick={() => onView?.(notification)}
          >
            View
          </Button>
          {isUnread && (
            <Button
              variant="outline"
              size="sm"
              icon={Check}
              loading={markingId === notification.id}
              onClick={() => onMarkRead?.(notification.id)}
            >
              Mark Read
            </Button>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              onClick={() => onDelete(notification)}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              aria-label="Delete notification"
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default NotificationItem;
