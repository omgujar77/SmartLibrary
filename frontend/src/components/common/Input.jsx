import { forwardRef, useId } from "react";
import FormField from "./FormField";

const Input = forwardRef(
  (
    {
      label,
      id,
      type = "text",
      required = false,
      error,
      helperText,
      icon: Icon = null,
      className = "",
      wrapperClassName = "",
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;

    return (
      <FormField
        label={label}
        htmlFor={inputId}
        required={required}
        error={error}
        helperText={helperText}
        className={wrapperClassName}
      >
        <div className="relative">
          {Icon && (
            <Icon
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
          )}
          <input
            ref={ref}
            id={inputId}
            type={type}
            aria-invalid={Boolean(error) || undefined}
            className={[
              "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900",
              "placeholder:text-slate-400 transition-colors",
              "focus:outline-none focus:ring-2",
              "disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed",
              Icon ? "pl-10" : "",
              error
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
            {...rest}
          />
        </div>
      </FormField>
    );
  }
);

Input.displayName = "Input";

export default Input;
