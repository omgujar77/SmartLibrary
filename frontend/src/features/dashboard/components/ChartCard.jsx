import { EmptyState, ErrorState, LoadingSpinner } from "../../../components/common";

const ChartCard = ({
  title,
  subtitle,
  loading = false,
  error = null,
  isEmpty = false,
  emptyTitle = "No chart data available",
  emptyDescription = "Data will appear here once records exist.",
  onRetry,
  action = null,
  children,
  className = "",
}) => {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {loading ? (
        <LoadingSpinner fullHeight label="Loading chart..." />
      ) : error ? (
        <ErrorState
          title="Unable to load chart"
          description={error}
          onRetry={onRetry}
        />
      ) : isEmpty ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="h-72 w-full">{children}</div>
      )}
    </section>
  );
};

export default ChartCard;
