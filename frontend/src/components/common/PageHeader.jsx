import Breadcrumb from "./Breadcrumb";

const PageHeader = ({
  title,
  description,
  breadcrumb = [],
  actions = null,
  className = "",
}) => {
  return (
    <div
      className={`flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="min-w-0 space-y-1">
        {breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} />}
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl break-words">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-slate-500">{description}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
};

export default PageHeader;
