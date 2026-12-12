import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { Button, Modal, Textarea } from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import fineService from "../services/fineService";

const waiveSchema = z.object({
  reason: z.string().trim().min(1, "Waiver reason is required."),
});

const WaiveFineModal = ({ isOpen, onClose, fine = null, onWaived }) => {
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(waiveSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (isOpen) {
      reset({ reason: "" });
    }
  }, [isOpen, reset]);

  const onSubmit = async (values) => {
    if (!fine?.id) return;
    setSubmitting(true);
    try {
      await fineService.waiveFine(fine.id, values.reason);
      toast.success("Fine waived successfully.");
      onWaived?.();
      onClose?.();
    } catch (err) {
      toast.error(extractApiError(err, "Unable to waive fine."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      title={`Waive Fine #${fine?.id || ""}`}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {fine && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-1">
            <p className="font-semibold text-slate-900">{fine.book_title}</p>
            <p className="text-xs text-slate-600">
              Student: {fine.student?.full_name || fine.student?.username} ·
              Outstanding: <strong>₹{fine.outstanding_amount}</strong>
            </p>
          </div>
        )}

        <Textarea
          label="Waiver Reason"
          required
          rows={3}
          placeholder="Enter approval reason for waiving this fine..."
          error={errors.reason?.message}
          {...register("reason")}
        />

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={submitting}>
            Confirm Waiver
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default WaiveFineModal;
