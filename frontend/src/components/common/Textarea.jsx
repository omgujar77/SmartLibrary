import { forwardRef, useId } from "react";
import FormField from "./FormField";

const Textarea = forwardRef(
  (
    {
      label,
      id,
      rows = 4,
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
    const textareaId = id || generatedId;

    return (
      <FormField
        label={label}
        htmlFor={textareaId}
        required={required}
        error={error}
        helperText={helperText}
        className={wrapperClassName}
      >
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={Boolean(error) || undefined}
          className={[
            "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900",
            "placeholder:text-slate-400 transition-colors",
            "focus:outline-none focus:ring-2",
            "disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed",
            error
              ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
              : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...rest}
        />
      </FormField>
    );
  }
);

Textarea.displayName = "Textarea";

export default Textarea;
