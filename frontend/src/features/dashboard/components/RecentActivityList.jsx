import { Activity } from "lucide-react";
import { EmptyState, StatusBadge } from "../../../components/common";
import { formatRelativeTime } from "../../../utils/dateUtils";

const RecentActivityList = ({
  title = "Recent Activity",
  activities = [],
  emptyDescription = "No recent activity has been recorded yet.",
}) => {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <Activity className="h-4 w-4 text-slate-400" aria-hidden="true" />
      </div>

      {!activities.length ? (
        <EmptyState
          title="No activity yet"
          description={emptyDescription}
          icon={Activity}
        />
      ) : (
        <ul className="divide-y divide-slate-100">
          {activities.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.action} />
                  {item.actor?.username && (
                    <span className="text-xs font-medium text-slate-700">
                      {item.actor.username}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-700">
                  {item.description}
                </p>
              </div>
              <span className="shrink-0 text-xs text-slate-400">
                {formatRelativeTime(item.created_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default RecentActivityList;
