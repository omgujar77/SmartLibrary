import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "../../../components/common";
import { EXPORT_FORMATS } from "../constants/reportDefinitions";
import reportService from "../services/reportService";

const FORMAT_ICONS = {
  csv: Download,
  excel: FileSpreadsheet,
  pdf: FileText,
};

const ReportExportActions = ({ report, filters = {}, disabled = false }) => {
  const [downloadingFormat, setDownloadingFormat] = useState(null);

  const handleDownload = async (formatKey) => {
    if (!report || downloadingFormat) return;
    setDownloadingFormat(formatKey);
    try {
      const filename = await reportService.downloadReportExport({
        endpoint: report.endpoint,
        format: formatKey,
        filters,
        fallbackBaseName: report.filename,
      });
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err?.message || "Failed to download report.");
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {EXPORT_FORMATS.map((fmt) => {
        const Icon = FORMAT_ICONS[fmt.key] || Download;
        const isLoading = downloadingFormat === fmt.key;
        return (
          <Button
            key={fmt.key}
            type="button"
            variant={fmt.key === "pdf" ? "primary" : "outline"}
            size="sm"
            icon={Icon}
            isLoading={isLoading}
            disabled={disabled || Boolean(downloadingFormat)}
            onClick={() => handleDownload(fmt.key)}
          >
            Export {fmt.label}
          </Button>
        );
      })}
    </div>
  );
};

export default ReportExportActions;
