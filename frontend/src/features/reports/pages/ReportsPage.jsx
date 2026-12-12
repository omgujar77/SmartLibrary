import { FileChartColumn } from "lucide-react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  EmptyState,
  PageHeader,
  SearchInput,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import ReportCard from "../components/ReportCard";
import {
  EXPORT_FORMATS,
  getPermittedReports,
} from "../constants/reportDefinitions";
import reportService from "../services/reportService";

const ReportsPage = () => {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [exportingKey, setExportingKey] = useState(null);

  const permittedReports = useMemo(
    () => getPermittedReports(user?.role),
    [user?.role]
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(permittedReports.map((r) => r.category)));
    return ["ALL", ...unique];
  }, [permittedReports]);

  const filteredReports = useMemo(() => {
    const query = search.trim().toLowerCase();
    return permittedReports.filter((report) => {
      const matchesCategory =
        selectedCategory === "ALL" || report.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        report.title.toLowerCase().includes(query) ||
        report.description.toLowerCase().includes(query) ||
        report.category.toLowerCase().includes(query)
      );
    });
  }, [permittedReports, search, selectedCategory]);

  const handleQuickExport = async (report, formatKey) => {
    const lockKey = `${report.key}:${formatKey}`;
    if (exportingKey) return;
    setExportingKey(lockKey);
    try {
      const filename = await reportService.downloadReportExport({
        endpoint: report.endpoint,
        format: formatKey,
        fallbackBaseName: report.filename,
      });
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err?.message || "Failed to export report.");
    } finally {
      setExportingKey(null);
    }
  };

  const roleSubtitle =
    user?.role === "STUDENT"
      ? "Preview and export your personal borrowing, reservation, and fine reports."
      : "Preview live library datasets and export formatted reports in CSV, Excel, and PDF.";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Exports"
        description={roleSubtitle}
        actions={
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs">
            <FileChartColumn
              className="h-4 w-4 text-indigo-600"
              aria-hidden="true"
            />
            <span>
              {permittedReports.length} Available Report
              {permittedReports.length === 1 ? "" : "s"}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-500">
              {EXPORT_FORMATS.map((f) => f.label).join(" · ")}
            </span>
          </div>
        }
      />

      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={[
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200",
                ].join(" ")}
              >
                {cat === "ALL" ? "All Categories" : cat}
              </button>
            );
          })}
        </div>

        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch("")}
          placeholder="Search reports..."
          className="w-full sm:w-72"
        />
      </div>

      {filteredReports.length === 0 ? (
        <EmptyState
          title="No reports found"
          description="Try clearing your search or selecting another category."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredReports.map((report) => (
            <ReportCard
              key={report.key}
              report={report}
              onQuickExport={handleQuickExport}
              exportingKey={exportingKey}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
