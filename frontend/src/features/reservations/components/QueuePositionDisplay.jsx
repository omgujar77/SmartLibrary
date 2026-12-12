import dayjs from "dayjs";
import { BookCheck, Clock, ListOrdered } from "lucide-react";
import { StatusBadge } from "../../../components/common";
import { formatDateTime, formatRelativeTime } from "../../../utils/dateUtils";

const QueuePositionDisplay = ({ reservation }) => {
  if (!reservation) return null;

  const { status, queue_position: queuePos, assigned_copy: copy, expires_at: expiresAt } =
    reservation;

  if (status === "READY") {
    const isPastExpiry = expiresAt ? dayjs(expiresAt).isBefore(dayjs()) : false;
    return (
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-indigo-900 font-semibold text-sm">
            <BookCheck className="h-4 w-4 text-indigo-600" />
            <span>Ready for Collection</span>
          </div>
          <StatusBadge status="READY" />
        </div>
        <p className="text-xs text-indigo-800">
          Assigned Copy:{" "}
          <strong>{copy?.accession_number || "Assigned"}</strong>
        </p>
        {expiresAt && (
          <p
            className={`text-xs font-medium ${
              isPastExpiry ? "text-rose-600" : "text-indigo-700"
            }`}
          >
            Collection Deadline: {formatDateTime(expiresAt)} (
            {formatRelativeTime(expiresAt)})
          </p>
        )}
      </div>
    );
  }

  if (status === "WAITING") {
    const aheadCount = Math.max((Number(queuePos) || 1) - 1, 0);
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
            <ListOrdered className="h-4 w-4 text-amber-600" />
            <span>FIFO Queue Position #{queuePos}</span>
          </div>
          <StatusBadge status="WAITING" />
        </div>
        <div className="flex items-center gap-2 text-xs text-amber-800">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {aheadCount === 0
              ? "You are next in line when a copy is returned."
              : `${aheadCount} reservation(s) ahead of you in the queue.`}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between">
      <span className="text-sm font-medium text-slate-700">
        Reservation Status
      </span>
      <StatusBadge status={status} />
    </div>
  );
};

export default QueuePositionDisplay;
