import { useState } from "react";
import toast from "react-hot-toast";
import { Button, Modal } from "../../../components/common";
import { formatDate } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import circulationService from "../services/circulationService";

const RenewBookModal = ({ isOpen, onClose, loanId, onRenewed }) => {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const handleClose = () => {
    setResult(null);
    onClose?.();
  };

  const handleConfirm = async () => {
    if (!loanId) return;
    setSubmitting(true);
    try {
      const res = await circulationService.renewBook(loanId);
      setResult(res);
      toast.success("Book loan renewed successfully.");
      onRenewed?.(res);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to renew book loan."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : handleClose}
      title={result ? "Renewal Completed" : `Renew Loan #${loanId || ""}`}
      size="sm"
    >
      {result ? (
        <div className="space-y-4 text-sm">
          <p className="font-semibold text-slate-900">{result.book_title}</p>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
            <div>
              <dt className="text-xs text-slate-500">Previous Due Date</dt>
              <dd className="font-medium text-slate-900">
                {formatDate(result.previous_due_date)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">New Due Date</dt>
              <dd className="font-semibold text-indigo-600">
                {formatDate(result.new_due_date)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Renewal Count</dt>
              <dd className="font-medium text-slate-900">
                {result.renewal_count}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Remaining Renewals</dt>
              <dd className="font-medium text-slate-900">
                {result.remaining_renewals}
              </dd>
            </div>
          </dl>
          <div className="flex justify-end">
            <Button onClick={handleClose}>Done</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to renew Loan #{loanId}? The backend will
            validate renewal eligibility, limits, and active reservations.
          </p>
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirm} loading={submitting}>
              Confirm Renewal
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default RenewBookModal;
