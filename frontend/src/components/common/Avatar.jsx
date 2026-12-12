const SIZE_CLASSES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
};

const getInitials = (name) => {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const Avatar = ({
  src,
  name = "",
  alt,
  size = "md",
  className = "",
}) => {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (src) {
    return (
      <img
        src={src}
        alt={alt || name || "Avatar"}
        className={[
          "rounded-full object-cover border border-slate-200 shrink-0",
          sizeClass,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      />
    );
  }

  return (
    <span
      aria-label={alt || name || "User avatar"}
      className={[
        "inline-flex items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-semibold shrink-0",
        sizeClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {getInitials(name)}
    </span>
  );
};

export default Avatar;
