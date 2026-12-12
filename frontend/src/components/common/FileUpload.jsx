import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FileText, Loader2, Trash2, UploadCloud } from "lucide-react";

const FileUpload = ({
  label,
  accept = "image/jpeg,image/png,image/webp",
  maxSizeBytes = 5 * 1024 * 1024,
  value = null,
  onChange,
  error: externalError,
  helperText,
  disabled = false,
  uploading = false,
  className = "",
}) => {
  const inputId = useId();
  const inputRef = useRef(null);
  const [localError, setLocalError] = useState("");

  const previewUrl = useMemo(() => {
    if (value instanceof File && value.type.startsWith("image/")) {
      return URL.createObjectURL(value);
    }
    return "";
  }, [value]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const validateAndSelect = (file) => {
    if (!file) return;
    setLocalError("");

    const acceptedTypes = accept
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    if (
      acceptedTypes.length > 0 &&
      !acceptedTypes.some(
        (type) =>
          file.type === type ||
          (type.startsWith(".") &&
            file.name.toLowerCase().endsWith(type.toLowerCase()))
      )
    ) {
      setLocalError("Unsupported file type selected.");
      return;
    }

    if (maxSizeBytes && file.size > maxSizeBytes) {
      const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(1);
      setLocalError(`File size must not exceed ${maxMb} MB.`);
      return;
    }

    onChange?.(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    validateAndSelect(file);
  };

  const handleRemove = () => {
    setLocalError("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onChange?.(null);
  };

  const displayError = externalError || localError;
  const isDisabled = disabled || uploading;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-700"
        >
          {label}
        </label>
      )}

      {!value ? (
        <label
          htmlFor={inputId}
          className={[
            "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
            isDisabled
              ? "cursor-not-allowed bg-slate-50 border-slate-200 opacity-60"
              : "cursor-pointer border-slate-300 bg-white hover:border-indigo-400 hover:bg-indigo-50/30",
          ].join(" ")}
        >
          {uploading ? (
            <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
          ) : (
            <UploadCloud className="h-8 w-8 text-slate-400" />
          )}
          <span className="mt-2 text-sm font-medium text-slate-700">
            {uploading ? "Uploading..." : "Click to select a file"}
          </span>
          <span className="mt-1 text-xs text-slate-500">
            {helperText ||
              `Accepted: ${accept} (Max ${(maxSizeBytes / (1024 * 1024)).toFixed(0)} MB)`}
          </span>
        </label>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-3 min-w-0">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={value.name}
                className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
                <FileText className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">
                {value.name}
              </p>
              <p className="text-xs text-slate-500">
                {(value.size / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isDisabled}
            onClick={handleRemove}
            aria-label="Remove selected file"
            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        disabled={isDisabled}
        onChange={handleFileChange}
        className="sr-only"
      />

      {displayError && (
        <p className="text-xs text-rose-600" role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
};

export default FileUpload;
