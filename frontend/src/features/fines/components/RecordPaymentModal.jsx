import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import fineService from "../services/fineService";

const PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "OTHER", label: "Other" },
];

const paymentSchema = z.object({
  amount: z
    .string()
    .trim()
    .min(1, "Payment amount is required.")
    .refine(
      (val) => !Number.isNaN(Number(val)) && Number(val) > 0,
      "Amount must be greater than zero."
    ),
  payment_method: z.enum(["CASH", "UPI", "CARD", "BANK_TRANSFER", "OTHER"]),
  payment_reference: z.string().trim().max(100).optional().or(z.literal("")),
  remarks: z.string().optional().or(z.literal("")),
});

const RecordPaymentModal = ({ isOpen, onClose, fine = null, onPaid }) => {
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: "",
      payment_method: "CASH",
      payment_reference: "",
      remarks: "",
    },
  });

  useEffect(() => {
    if (isOpen && fine) {
      reset({
        amount: fine.outstanding_amount || "",
        payment_method: "CASH",
        payment_reference: "",
        remarks: "",
      });
    }
  }, [isOpen, fine, reset]);

  const onSubmit = async (values) => {
    if (!fine?.id) return;
    setSubmitting(true);
    try {
      await fineService.recordFinePayment(fine.id, {
        amount: values.amount,
        payment_method: values.payment_method,
        payment_reference: values.payment_reference || "",
        remarks: values.remarks || "",
      });
      toast.success("Fine payment recorded successfully.");
      onPaid?.();
      onClose?.();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to record fine payment."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      title={`Record Payment — Fine #${fine?.id || ""}`}
      description={
        fine
          ? `Outstanding Balance: ₹${fine.outstanding_amount}`
          : undefined
      }
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Payment Amount (₹)"
          type="number"
          step="0.01"
          required
          placeholder="e.g. 50.00"
          error={errors.amount?.message}
          {...register("amount")}
        />
        <Select
          label="Payment Method"
          required
          options={PAYMENT_METHODS}
          error={errors.payment_method?.message}
          {...register("payment_method")}
        />
        <Input
          label="Payment Reference"
          placeholder="e.g. CASH-001 or UPI Ref"
          error={errors.payment_reference?.message}
          {...register("payment_reference")}
        />
        <Textarea
          label="Remarks (Optional)"
          rows={2}
          placeholder="Optional payment note"
          error={errors.remarks?.message}
          {...register("remarks")}
        />

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Record Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default RecordPaymentModal;
