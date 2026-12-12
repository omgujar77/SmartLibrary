import { TrendingDown, TrendingUp } from "lucide-react";

const StatCard = ({
  title,
  value,
  icon: Icon = null,
  description,
  trend = null,
  className = "",
}) => {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500 truncate">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        {Icon && (
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>

      {(description || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {description && (
            <span className="text-slate-500 truncate">{description}</span>
          )}
          {trend && (
            <span
              className={[
                "inline-flex items-center gap-1 font-medium shrink-0",
                trend.isPositive ? "text-emerald-600" : "text-rose-600",
              ].join(" ")}
            >
              {trend.isPositive ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {trend.value}
              {trend.label ? ` ${trend.label}` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default StatCard;
