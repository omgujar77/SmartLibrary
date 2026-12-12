import { forwardRef, useId } from "react";
import FormField from "./FormField";

const Select = forwardRef(
  (
    {
      label,
      id,
      options = [],
      placeholder,
      required = false,
      error,
      helperText,
      className = "",
      wrapperClassName = "",
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const selectId = id || generatedId;

    return (
      <FormField
        label={label}
        htmlFor={selectId}
        required={required}
        error={error}
        helperText={helperText}
        className={wrapperClassName}
      >
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error) || undefined}
          className={[
            "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900",
            "transition-colors focus:outline-none focus:ring-2",
            "disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed",
            error
              ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
              : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...rest}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </FormField>
    );
  }
);

Select.displayName = "Select";

export default Select;
