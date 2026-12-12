import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Settings } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../../contexts/AuthContext";
import { formatRelativeTime } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import notificationService, {
  NOTIFICATIONS_UPDATED_EVENT,
} from "../services/notificationService";

const NotificationBellDropdown = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recent, setRecent] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const fetchUnreadCount = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(Number(res?.unread_count) || 0);
    } catch {
      // Silently ignore background count failures
    }
  }, [isAuthenticated]);

  const fetchRecent = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingList(true);
    try {
      const res = await notificationService.listMyNotifications({
        page_size: 5,
      });
      setRecent(res?.results || []);
    } catch {
      setRecent([]);
    } finally {
      setLoadingList(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let active = true;
    notificationService
      .getUnreadCount()
      .then((res) => {
        if (active) setUnreadCount(Number(res?.unread_count) || 0);
      })
      .catch(() => {});

    const intervalId = setInterval(fetchUnreadCount, 60000);
    const handleUpdated = () => {
      fetchUnreadCount();
      if (open) fetchRecent();
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated);

    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated);
    };
  }, [isAuthenticated, fetchUnreadCount, fetchRecent, open]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      fetchRecent();
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setRecent((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success("All notifications marked as read.");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to mark all as read."));
    }
  };

  const handleOpenItem = async (item) => {
    setOpen(false);
    if (!item.is_read) {
      try {
        await notificationService.markAsRead(item.id);
      } catch {
        // Navigate to detail view even if mark-read fails
      }
    }
    navigate(`/app/notifications/${item.id}`);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <Bell size={21} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-14 z-50 w-80 max-w-[calc(100vw-2rem)] sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Notifications
              </h3>
              <p className="text-xs text-slate-500">
                {unreadCount} unread
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all
                </button>
              )}
              <Link
                to="/app/notifications/preferences"
                onClick={() => setOpen(false)}
                aria-label="Notification preferences"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loadingList ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                Loading notifications...
              </p>
            ) : recent.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                No notifications yet.
              </p>
            ) : (
              recent.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={[
                    "w-full text-left px-4 py-3 transition-colors hover:bg-slate-50",
                    !item.is_read ? "bg-indigo-50/35" : "",
                  ].join(" ")}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-1">
                      {item.title}
                    </p>
                    {!item.is_read && (
                      <span className="mt-1 h-2 w-2 rounded-full bg-indigo-600 shrink-0" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                    {item.message}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatRelativeTime(item.created_at)}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center">
            <Link
              to="/app/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBellDropdown;
