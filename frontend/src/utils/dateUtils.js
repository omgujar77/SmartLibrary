import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

export const formatDate = (value, format = "DD MMM YYYY", fallback = "—") => {
  if (!value) return fallback;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format(format) : fallback;
};

export const formatDateTime = (
  value,
  format = "DD MMM YYYY, hh:mm A",
  fallback = "—"
) => {
  if (!value) return fallback;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format(format) : fallback;
};

export const formatRelativeTime = (value, fallback = "—") => {
  if (!value) return fallback;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.fromNow() : fallback;
};
