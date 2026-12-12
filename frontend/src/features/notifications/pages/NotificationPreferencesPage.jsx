import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  Checkbox,
  ErrorState,
  LoadingSpinner,
  PageHeader,
} from "../../../components/common";
import { formatDateTime } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import notificationService from "../services/notificationService";

const PREFERENCE_FIELDS = [
  {
    key: "in_app_notifications_enabled",
    label: "In-App Notifications",
    description: "Receive notifications inside the Smart Library web interface.",
  },
  {
    key: "email_notifications_enabled",
    label: "Email Notifications",
    description: "Receive email alerts for important library events.",
  },
  {
    key: "due_date_reminders_enabled",
    label: "Due Date Reminders",
    description: "Get reminded before your borrowed books are due.",
  },
  {
    key: "overdue_reminders_enabled",
    label: "Overdue Alerts",
    description: "Receive alerts when borrowed books pass their due date.",
  },
  {
    key: "reservation_notifications_enabled",
    label: "Reservation Updates",
    description: "Receive updates when reserved books are ready, cancelled, or expired.",
  },
  {
    key: "fine_payment_notifications_enabled",
    label: "Fine & Payment Notifications",
    description: "Receive notifications for generated fines, payments, and reminders.",
  },
];

const NotificationPreferencesPage = () => {
  const navigate = useNavigate();

  const [prefs, setPrefs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadPreferences = useCallback(() => {
    setLoading(true);
    setError(null);
    notificationService
      .getPreferences()
      .then((res) => setPrefs(res))
      .catch((err) =>
        setError(extractApiError(err, "Failed to load notification preferences."))
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    notificationService
      .getPreferences()
      .then((res) => {
        if (active) {
          setPrefs(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            extractApiError(err, "Failed to load notification preferences.")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggle = (key) => {
    setPrefs((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!prefs) return;
    setSaving(true);
    try {
      const payload = {};
      PREFERENCE_FIELDS.forEach((f) => {
        payload[f.key] = Boolean(prefs[f.key]);
      });
      const updated = await notificationService.updatePreferences(payload);
      setPrefs(updated);
      toast.success("Notification preferences saved.");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to save preferences."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Preferences"
        description="Choose how and which library notifications you want to receive."
        breadcrumb={[
          { label: "Notifications", to: "/app/notifications" },
          { label: "Preferences" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate("/app/notifications")}
          >
            Back to Notifications
          </Button>
        }
      />

      {loading ? (
        <LoadingSpinner fullHeight label="Loading preferences..." />
      ) : error || !prefs ? (
        <ErrorState
          description={error || "Unable to load preferences."}
          onRetry={loadPreferences}
        />
      ) : (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
        >
          <div className="divide-y divide-slate-100">
            {PREFERENCE_FIELDS.map((field) => (
              <div key={field.key} className="py-3.5 first:pt-0 last:pb-0">
                <Checkbox
                  label={field.label}
                  description={field.description}
                  checked={Boolean(prefs[field.key])}
                  onChange={() => handleToggle(field.key)}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <p className="text-xs text-slate-400">
              Last updated: {formatDateTime(prefs.updated_at)}
            </p>
            <Button type="submit" icon={Save} loading={saving}>
              Save Preferences
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

export default NotificationPreferencesPage;
