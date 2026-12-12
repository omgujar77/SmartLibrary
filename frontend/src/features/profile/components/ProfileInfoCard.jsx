const formatDisplayValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  return String(value);
};

const ProfileInfoCard = ({
  title,
  description,
  icon: Icon,
  items = [],
  footerNote,
}) => {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            {description && (
              <p className="text-xs text-slate-500">{description}</p>
            )}
          </div>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.label}
            className={item.fullWidth ? "sm:col-span-2" : undefined}
          >
            <dt className="text-xs font-medium text-slate-500">{item.label}</dt>
            <dd
              className={[
                "mt-1 text-sm text-slate-900 break-words",
                item.mono ? "font-mono text-xs sm:text-sm" : "font-medium",
              ].join(" ")}
            >
              {item.render ? item.render : formatDisplayValue(item.value)}
            </dd>
          </div>
        ))}
      </dl>

      {footerNote && (
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
          {footerNote}
        </p>
      )}
    </section>
  );
};

export default ProfileInfoCard;
