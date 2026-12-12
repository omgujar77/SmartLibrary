import { AlertTriangle, RefreshCw } from "lucide-react";
import Button from "./Button";

const ErrorState = ({
  title = "Something went wrong",
  description,
  message,
  onRetry,
  retryLabel = "Retry",
  className = "",
}) => {
  const resolvedDescription =
    description ?? message ?? "Unable to load data. Please try again.";

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/40 px-6 py-10 text-center ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      {resolvedDescription && (
        <p className="mt-1 max-w-md text-sm text-slate-600">
          {resolvedDescription}
        </p>
      )}
      {onRetry && (
        <div className="mt-5">
          <Button variant="outline" icon={RefreshCw} onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
};

export default ErrorState;
