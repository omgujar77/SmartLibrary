import { ArrowLeft, CalendarRange } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Button,
  ErrorState,
  PageHeader,
  StatusBadge,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { extractApiError } from "../../books/services/bookService";
import ReportExportActions from "../components/ReportExportActions";
import ReportFilters from "../components/ReportFilters";
import ReportPreview from "../components/ReportPreview";
import { getReportDefinition } from "../constants/reportDefinitions";
import reportService from "../services/reportService";

const FILTER_KEYS = [
  "search",
  "status",
  "category",
  "department",
  "book_id",
  "student_id",
  "start_date",
  "end_date",
];

const PAGE_SIZE = 20;

const parseFiltersFromSearchParams = (searchParams) => {
  const result = {};
  FILTER_KEYS.forEach((key) => {
    const val = searchParams.get(key);
    if (val) result[key] = val;
  });
  return result;
};

const ReportDetailPage = () => {
  const { reportKey } = useParams();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const report = useMemo(() => getReportDefinition(reportKey), [reportKey]);
  const isAuthorized = Boolean(
    report && user?.role && report.allowedRoles.includes(user.role)
  );

  const appliedFilters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  );

  const page = useMemo(() => {
    const raw = Number(searchParams.get("page"));
    return Number.isInteger(raw) && raw > 0 ? raw : 1;
  }, [searchParams]);

  const [rows, setRows] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!isAuthorized || !report) return;
    let active = true;

    reportService
      .fetchReportPreview(report.endpoint, {
        ...appliedFilters,
        page,
        page_size: PAGE_SIZE,
      })
      .then((res) => {
        if (!active) return;
        setRows(res.results);
        setTotalCount(res.count);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 403) {
          setError("You do not have permission to view this report.");
        } else {
          setError(extractApiError(err, "Failed to load report preview."));
        }
        setRows([]);
        setTotalCount(0);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isAuthorized, report, appliedFilters, page, reloadToken]);

  const handleApplyFilters = useCallback(
    (nextFilters) => {
      const next = new URLSearchParams();
      FILTER_KEYS.forEach((key) => {
        const val = nextFilters[key];
        if (val !== undefined && val !== null && String(val).trim() !== "") {
          next.set(key, String(val).trim());
        }
      });
      next.set("page", "1");
      setLoading(true);
      setSearchParams(next);
    },
    [setSearchParams]
  );

  const handleResetFilters = useCallback(() => {
    setLoading(true);
    setSearchParams({});
  }, [setSearchParams]);

  const handlePageChange = useCallback(
    (nextPage) => {
      const next = new URLSearchParams(searchParams);
      next.set("page", String(nextPage));
      setLoading(true);
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  if (!report) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Report Not Found"
          description="The requested report does not exist."
          actions={
            <Link to="/app/reports">
              <Button variant="outline" size="sm" icon={ArrowLeft}>
                Back to Reports
              </Button>
            </Link>
          }
        />
        <ErrorState
          title="Unknown report"
          description="Select a valid report from the Reports Center."
        />
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={report.title}
          description={report.description}
          actions={
            <Link to="/app/reports">
              <Button variant="outline" size="sm" icon={ArrowLeft}>
                Back to Reports
              </Button>
            </Link>
          }
        />
        <ErrorState
          title="Access Denied"
          description="You do not have permission to view or export this report."
        />
      </div>
    );
  }

  const activeFilterEntries = Object.entries(appliedFilters);

  return (
    <div className="space-y-6">
      <PageHeader
        title={report.title}
        description={report.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/app/reports">
              <Button variant="outline" size="sm" icon={ArrowLeft}>
                All Reports
              </Button>
            </Link>
            <ReportExportActions
              report={report}
              filters={appliedFilters}
              disabled={Boolean(error)}
            />
          </div>
        }
      />

      <ReportFilters
        key={JSON.stringify(appliedFilters)}
        report={report}
        userRole={user?.role}
        appliedFilters={appliedFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
      />

      {activeFilterEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-2.5 text-xs text-indigo-900">
          <CalendarRange className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span className="font-semibold">Active Filters:</span>
          {activeFilterEntries.map(([key, val]) => (
            <StatusBadge
              key={key}
              status={key}
              label={`${key.replace(/_/g, " ")}: ${val}`}
              variant="info"
            />
          ))}
        </div>
      )}

      <ReportPreview
        columns={report.columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={handleRetry}
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={totalCount}
        onPageChange={handlePageChange}
      />
    </div>
  );
};

export default ReportDetailPage;
