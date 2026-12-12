const VARIANT_STYLES = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  danger: "bg-rose-50 text-rose-700 ring-rose-600/20",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/20",
  info: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  neutral: "bg-slate-100 text-slate-700 ring-slate-600/15",
};

const STATUS_TO_VARIANT = {
  active: "success",
  available: "success",
  returned: "success",
  approved: "success",
  fulfilled: "success",
  paid: "success",
  read: "neutral",
  inactive: "neutral",
  cancelled: "neutral",
  expired: "neutral",
  issued: "info",
  ready: "info",
  unread: "info",
  pending: "warning",
  waiting: "warning",
  partially_paid: "warning",
  maintenance: "warning",
  overdue: "danger",
  unpaid: "danger",
  damaged: "danger",
  lost: "danger",
  waived: "neutral",
};

const formatStatusLabel = (status) => {
  if (!status) return "Unknown";
  return String(status)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const StatusBadge = ({
  status = "",
  label,
  variant,
  className = "",
}) => {
  const normalized = String(status).trim().toLowerCase();
  const resolvedVariant =
    variant || STATUS_TO_VARIANT[normalized] || "neutral";
  const resolvedLabel = label || formatStatusLabel(status);

  return (
    <span
      className={[
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        VARIANT_STYLES[resolvedVariant] || VARIANT_STYLES.neutral,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {resolvedLabel}
    </span>
  );
};

export default StatusBadge;
