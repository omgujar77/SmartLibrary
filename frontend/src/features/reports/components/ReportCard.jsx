import { ArrowRight, FileSpreadsheet, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, StatusBadge } from "../../../components/common";
import { EXPORT_FORMATS } from "../constants/reportDefinitions";

const CATEGORY_VARIANTS = {
  Inventory: "info",
  "Users & Staff": "success",
  Circulation: "warning",
  Reservations: "info",
  "Fines & Payments": "danger",
  "System Activity": "neutral",
};

const ReportCard = ({ report, onQuickExport, exportingKey = null }) => {
  const Icon = report.icon || FileText;
  const badgeVariant = CATEGORY_VARIANTS[report.category] || "neutral";

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <StatusBadge
            status={report.category}
            label={report.category}
            variant={badgeVariant}
          />
        </div>

        <h2 className="mt-4 text-base font-semibold text-slate-900">
          {report.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          {report.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 mr-1">
            Formats:
          </span>
          {EXPORT_FORMATS.map((fmt) => (
            <span
              key={fmt.key}
              className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {fmt.label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <Link
          to={`/app/reports/${report.key}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <span>Open & Preview</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>

        {onQuickExport && (
          <div className="flex items-center gap-1.5">
            {EXPORT_FORMATS.map((fmt) => {
              const busy = exportingKey === `${report.key}:${fmt.key}`;
              return (
                <Button
                  key={fmt.key}
                  type="button"
                  size="sm"
                  variant="outline"
                  icon={fmt.key === "excel" ? FileSpreadsheet : undefined}
                  isLoading={busy}
                  disabled={Boolean(exportingKey)}
                  onClick={() => onQuickExport(report, fmt.key)}
                  aria-label={`Download ${report.title} as ${fmt.label}`}
                >
                  {fmt.label}
                </Button>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
};

export default ReportCard;
