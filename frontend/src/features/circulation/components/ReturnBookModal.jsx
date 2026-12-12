import { useState } from "react";
import toast from "react-hot-toast";
import {
  Button,
  Modal,
  StatusBadge,
  Textarea,
} from "../../../components/common";
import { formatDate } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import circulationService from "../services/circulationService";

const ReturnBookModal = ({
  isOpen,
  onClose,
  loan = null, // { loan_id, student, book_title, accession_number, due_date, days_overdue }
  onReturned,
}) => {
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const handleClose = () => {
    setRemarks("");
    setResult(null);
    onClose?.();
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!loan?.loan_id) return;
    setSubmitting(true);
    try {
      const payload = remarks.trim() ? { remarks: remarks.trim() } : {};
      const res = await circulationService.returnBook(loan.loan_id, payload);
      setResult(res);
      toast.success("Book returned successfully.");
      onReturned?.(res);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to return book."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : handleClose}
      title={result ? "Return Completed" : `Return Book — Loan #${loan?.loan_id || ""}`}
      size="md"
    >
      {result ? (
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">
              {result.book_title}
            </span>
            <StatusBadge status={result.status} />
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
            <div>
              <dt className="text-xs text-slate-500">Student</dt>
              <dd className="font-medium text-slate-900">
                {result.student?.full_name || result.student?.username}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Accession #</dt>
              <dd className="font-medium text-slate-900">
                {result.accession_number}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Return Date</dt>
              <dd className="font-medium text-slate-900">
                {formatDate(result.return_date)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Overdue / Fine</dt>
              <dd className="font-medium text-slate-900">
                {result.overdue_days} day(s) · ₹{result.fine_amount}
              </dd>
            </div>
          </dl>
          <div className="flex justify-end">
            <Button onClick={handleClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-4">
          {loan?.book_title && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-1.5">
              <p className="font-semibold text-slate-900">{loan.book_title}</p>
              <p className="text-xs text-slate-600">
                Student: {loan.student?.full_name || loan.student?.username || "—"} ·
                Accession: {loan.accession_number || "—"}
              </p>
              {loan.due_date && (
                <p className="text-xs text-slate-600">
                  Due Date: {formatDate(loan.due_date)}
                  {loan.days_overdue > 0 && (
                    <span className="ml-2 font-medium text-rose-600">
                      ({loan.days_overdue} day(s) overdue)
                    </span>
                  )}
                </p>
              )}
            </div>
          )}

          <Textarea
            label="Return Remarks (Optional)"
            rows={3}
            placeholder="e.g. Returned in good condition"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Confirm Return
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default ReturnBookModal;
