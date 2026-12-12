import EmptyState from "./EmptyState";
import ErrorState from "./ErrorState";
import { SkeletonTable } from "./SkeletonLoader";

const DataTable = ({
  columns = [],
  data = [],
  rowKey = "id",
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filter criteria.",
  emptyAction = null,
  actions = null,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  className = "",
}) => {
  const getRowId = (row, idx) =>
    typeof rowKey === "function" ? rowKey(row, idx) : row?.[rowKey] ?? idx;

  if (loading) {
    return (
      <div
        className={`overflow-hidden rounded-2xl border border-slate-200 bg-white ${className}`}
      >
        <SkeletonTable rows={5} columns={Math.max(columns.length, 4)} />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        description={
          typeof error === "string"
            ? error
            : "Unable to load records. Please try again."
        }
        onRetry={onRetry}
        className={className}
      />
    );
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        className={className}
      />
    );
  }

  const allRowIds = data.map((row, idx) => getRowId(row, idx));
  const allSelected =
    selectable &&
    allRowIds.length > 0 &&
    allRowIds.every((id) => selectedKeys.includes(id));

  const toggleAll = () => {
    if (!onSelectionChange) return;
    onSelectionChange(allSelected ? [] : allRowIds);
  };

  const toggleRow = (id) => {
    if (!onSelectionChange) return;
    if (selectedKeys.includes(id)) {
      onSelectionChange(selectedKeys.filter((k) => k !== id));
    } else {
      onSelectionChange([...selectedKeys, id]);
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs ${className}`}
    >
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              {selectable && (
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all rows"
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/30"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-600 whitespace-nowrap ${col.headerClassName || ""}`}
                >
                  {col.header}
                </th>
              ))}
              {actions && (
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-600 whitespace-nowrap"
                >
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {data.map((row, rowIdx) => {
              const id = getRowId(row, rowIdx);
              const isSelected = selectable && selectedKeys.includes(id);

              return (
                <tr
                  key={id}
                  className={
                    isSelected
                      ? "bg-indigo-50/40"
                      : "hover:bg-slate-50/80 transition-colors"
                  }
                >
                  {selectable && (
                    <td className="px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(id)}
                        aria-label={`Select row ${id}`}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/30"
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3.5 text-slate-700 align-middle ${col.cellClassName || ""}`}
                    >
                      {col.render ? col.render(row, rowIdx) : row?.[col.key] ?? "—"}
                    </td>
                  ))}
                  {actions && (
                    <td className="px-4 py-3.5 text-right whitespace-nowrap align-middle">
                      {actions(row, rowIdx)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DataTable;
