import { forwardRef, useId } from "react";

const Checkbox = forwardRef(
  (
    {
      label,
      description,
      id,
      error,
      className = "",
      wrapperClassName = "",
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const checkboxId = id || generatedId;

    return (
      <div className={`space-y-1 ${wrapperClassName}`}>
        <label
          htmlFor={checkboxId}
          className="inline-flex items-start gap-2.5 cursor-pointer select-none"
        >
          <input
            ref={ref}
            id={checkboxId}
            type="checkbox"
            aria-invalid={Boolean(error) || undefined}
            className={[
              "mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600",
              "focus:ring-2 focus:ring-indigo-500/30",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
            {...rest}
          />
          <span>
            {label && (
              <span className="block text-sm font-medium text-slate-700">
                {label}
              </span>
            )}
            {description && (
              <span className="block text-xs text-slate-500">
                {description}
              </span>
            )}
          </span>
        </label>
        {error && (
          <p className="text-xs text-rose-600" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Checkbox.displayName = "Checkbox";

export default Checkbox;
