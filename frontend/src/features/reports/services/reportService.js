import api from "../../../services/api";
import { EXPORT_FORMATS } from "../constants/reportDefinitions";

const buildCleanParams = (filters = {}) => {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params[key] = typeof value === "string" ? value.trim() : value;
    }
  });
  return params;
};

const parseFilenameFromHeader = (contentDisposition) => {
  if (!contentDisposition || typeof contentDisposition !== "string") {
    return null;
  }
  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, "").trim());
    } catch {
      return utf8Match[1].replace(/["']/g, "").trim();
    }
  }
  const simpleMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
  return simpleMatch?.[1]?.trim() || null;
};

const extractBlobErrorMessage = async (err, fallback) => {
  const responseData = err?.response?.data;
  if (responseData instanceof Blob) {
    try {
      const text = await responseData.text();
      const parsed = JSON.parse(text);
      if (parsed?.detail) return String(parsed.detail);
      if (typeof parsed === "object" && parsed !== null) {
        const firstKey = Object.keys(parsed)[0];
        const firstVal = parsed[firstKey];
        if (Array.isArray(firstVal)) return String(firstVal[0]);
        if (typeof firstVal === "string") return firstVal;
      }
    } catch {
      // Ignore parse failure and fall back to status-based messages.
    }
  }

  if (err?.response?.status === 403) {
    return "You do not have permission to access this report.";
  }
  if (err?.response?.status === 401) {
    return "Your session has expired. Please sign in again.";
  }
  return fallback;
};

export const fetchReportPreview = async (endpoint, filters = {}) => {
  const params = {
    ...buildCleanParams(filters),
    format: "json",
  };
  const response = await api.get(endpoint, { params });
  const data = response.data || {};
  return {
    count: typeof data.count === "number" ? data.count : 0,
    next: data.next || null,
    previous: data.previous || null,
    results: Array.isArray(data.results) ? data.results : [],
  };
};

export const downloadReportExport = async ({
  endpoint,
  format,
  filters = {},
  fallbackBaseName = "report",
}) => {
  const formatMeta = EXPORT_FORMATS.find((item) => item.key === format);
  if (!formatMeta) {
    throw new Error(`Unsupported export format: ${format}`);
  }

  const params = {
    ...buildCleanParams(filters),
    format,
  };
  delete params.page;
  delete params.page_size;

  let response;
  try {
    response = await api.get(endpoint, {
      params,
      responseType: "blob",
    });
  } catch (err) {
    const message = await extractBlobErrorMessage(
      err,
      `Failed to export ${formatMeta.label} report.`
    );
    const wrapped = new Error(message);
    wrapped.status = err?.response?.status;
    throw wrapped;
  }

  const blob = response.data;
  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error("The server returned an empty file.");
  }

  if (blob.type && blob.type.includes("application/json")) {
    const text = await blob.text();
    let msg = `Failed to export ${formatMeta.label} report.`;
    try {
      const parsed = JSON.parse(text);
      msg = parsed?.detail || msg;
    } catch {
      // keep default message
    }
    throw new Error(msg);
  }

  const headerFilename = parseFilenameFromHeader(
    response.headers?.["content-disposition"]
  );
  const filename =
    headerFilename || `${fallbackBaseName}.${formatMeta.extension}`;

  const objectUrl = window.URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.URL.revokeObjectURL(objectUrl);
  }

  return filename;
};

const reportService = {
  fetchReportPreview,
  downloadReportExport,
};

export default reportService;
