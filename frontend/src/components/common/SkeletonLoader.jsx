export const SkeletonLine = ({ className = "h-4 w-full" }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />
);

export const SkeletonCard = ({ className = "" }) => (
  <div
    className={`rounded-2xl border border-slate-200 bg-white p-5 space-y-3 ${className}`}
  >
    <SkeletonLine className="h-4 w-1/3" />
    <SkeletonLine className="h-7 w-1/2" />
    <SkeletonLine className="h-3 w-2/3" />
  </div>
);

export const SkeletonTable = ({ rows = 5, columns = 5 }) => (
  <div className="divide-y divide-slate-200">
    {Array.from({ length: rows }).map((_, rowIdx) => (
      <div
        key={rowIdx}
        className="grid gap-4 px-4 py-3.5"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: columns }).map((__, colIdx) => (
          <SkeletonLine key={colIdx} className="h-4 w-full" />
        ))}
      </div>
    ))}
  </div>
);

export default SkeletonLoader;

function SkeletonLoader({ variant = "table", ...props }) {
  if (variant === "card") return <SkeletonCard {...props} />;
  if (variant === "line") return <SkeletonLine {...props} />;
  return <SkeletonTable {...props} />;
}
