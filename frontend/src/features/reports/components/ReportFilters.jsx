import { Filter, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Input, SearchInput, Select } from "../../../components/common";
import bookService from "../../books/services/bookService";

const ReportFilters = ({
  report,
  userRole,
  appliedFilters = {},
  onApply,
  onReset,
}) => {
  const [draft, setDraft] = useState(appliedFilters);
  const [categories, setCategories] = useState([]);
  const [dateError, setDateError] = useState("");

  const filterConfig = report?.filters || {};
  const showStudentFilter =
    Boolean(filterConfig.student_id) && userRole !== "STUDENT";

  useEffect(() => {
    if (!filterConfig.category) return;
    let active = true;
    bookService
      .getCategories({ page_size: 100 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.results || [];
        setCategories(
          list.map((cat) => ({
            value: String(cat.id),
            label: cat.name,
          }))
        );
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, [filterConfig.category]);

  const updateField = (key, value) => {
    setDateError("");
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (
      draft.start_date &&
      draft.end_date &&
      draft.start_date > draft.end_date
    ) {
      setDateError("Start date cannot be after end date.");
      return;
    }
    setDateError("");
    onApply(draft);
  };

  const handleReset = () => {
    setDateError("");
    setDraft({});
    onReset();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Filter className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span>Report Filters</span>
        </div>
        {dateError && (
          <p className="text-xs font-medium text-rose-600">{dateError}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filterConfig.search && (
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Search
            </label>
            <SearchInput
              value={draft.search || ""}
              onChange={(e) => updateField("search", e.target.value)}
              onClear={() => updateField("search", "")}
              placeholder={filterConfig.search.placeholder || "Search..."}
            />
          </div>
        )}

        {filterConfig.status && (
          <Select
            label="Status"
            value={draft.status || ""}
            onChange={(e) => updateField("status", e.target.value)}
            placeholder="All statuses"
            options={filterConfig.status}
          />
        )}

        {filterConfig.category && (
          <Select
            label="Category"
            value={draft.category || ""}
            onChange={(e) => updateField("category", e.target.value)}
            placeholder="All categories"
            options={categories}
          />
        )}

        {filterConfig.department && (
          <Input
            label="Department"
            placeholder="e.g. Computer Science"
            value={draft.department || ""}
            onChange={(e) => updateField("department", e.target.value)}
          />
        )}

        {filterConfig.book_id && (
          <Input
            label="Book ID"
            type="number"
            min="1"
            placeholder="Filter by Book ID"
            value={draft.book_id || ""}
            onChange={(e) => updateField("book_id", e.target.value)}
          />
        )}

        {showStudentFilter && (
          <Input
            label="Student User ID"
            type="number"
            min="1"
            placeholder="Filter by Student User ID"
            value={draft.student_id || ""}
            onChange={(e) => updateField("student_id", e.target.value)}
          />
        )}

        {filterConfig.dateRange && (
          <>
            <Input
              label={`${filterConfig.dateRange.label} (From)`}
              type="date"
              value={draft.start_date || ""}
              onChange={(e) => updateField("start_date", e.target.value)}
            />
            <Input
              label={`${filterConfig.dateRange.label} (To)`}
              type="date"
              value={draft.end_date || ""}
              onChange={(e) => updateField("end_date", e.target.value)}
            />
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={RotateCcw}
          onClick={handleReset}
        >
          Reset
        </Button>
        <Button type="submit" size="sm" icon={Filter}>
          Apply Filters
        </Button>
      </div>
    </form>
  );
};

export default ReportFilters;
