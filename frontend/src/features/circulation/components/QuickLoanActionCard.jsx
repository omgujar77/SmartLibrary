import { useState } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { Button, Input } from "../../../components/common";

const QuickLoanActionCard = ({ onReturnLoanId, onRenewLoanId }) => {
  const [loanIdInput, setLoanIdInput] = useState("");
  const [error, setError] = useState("");

  const getValidLoanId = () => {
    const trimmed = loanIdInput.trim();
    if (!/^\d+$/.test(trimmed) || Number(trimmed) <= 0) {
      setError("Enter a valid numeric Loan ID.");
      return null;
    }
    setError("");
    return Number(trimmed);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Process Return or Renewal by Loan ID
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Enter an active Loan ID to process a book return or extend its due
          date.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Input
          type="number"
          placeholder="Enter Loan ID (e.g. 12)"
          value={loanIdInput}
          onChange={(e) => {
            setLoanIdInput(e.target.value);
            if (error) setError("");
          }}
          error={error}
          wrapperClassName="flex-1"
        />
        <div className="flex items-center gap-2 sm:pt-0.5">
          <Button
            variant="primary"
            icon={Undo2}
            onClick={() => {
              const id = getValidLoanId();
              if (id) onReturnLoanId?.(id);
            }}
          >
            Return Book
          </Button>
          <Button
            variant="outline"
            icon={RotateCcw}
            onClick={() => {
              const id = getValidLoanId();
              if (id) onRenewLoanId?.(id);
            }}
          >
            Renew Loan
          </Button>
        </div>
      </div>
    </section>
  );
};

export default QuickLoanActionCard;
