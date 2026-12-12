import { Loader2 } from "lucide-react";

const SIZE_CLASSES = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-10 w-10",
};

const LoadingSpinner = ({
  size = "md",
  label = "Loading...",
  fullHeight = false,
  className = "",
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        "flex flex-col items-center justify-center gap-2 text-slate-500",
        fullHeight ? "min-h-[240px]" : "py-4",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Loader2
        className={`animate-spin text-indigo-600 ${SIZE_CLASSES[size] || SIZE_CLASSES.md}`}
        aria-hidden="true"
      />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
};

export default LoadingSpinner;
