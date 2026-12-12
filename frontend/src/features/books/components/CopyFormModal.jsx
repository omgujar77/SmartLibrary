import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Modal } from "../../../components/common";

const copySchema = z.object({
  accession_number: z
    .string()
    .trim()
    .min(1, "Accession number is required.")
    .max(50),
  barcode: z.string().trim().max(100).optional().or(z.literal("")),
  shelf_location: z.string().trim().max(100).optional().or(z.literal("")),
  purchase_date: z.string().optional().or(z.literal("")),
  purchase_price: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => val === "" || (!Number.isNaN(Number(val)) && Number(val) >= 0),
      "Purchase price must be a non-negative number."
    ),
});

const CopyFormModal = ({
  isOpen,
  onClose,
  bookId,
  initialCopy = null,
  onSubmit,
  submitting = false,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(copySchema),
    defaultValues: {
      accession_number: "",
      barcode: "",
      shelf_location: "",
      purchase_date: "",
      purchase_price: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        accession_number: initialCopy?.accession_number || "",
        barcode: initialCopy?.barcode || "",
        shelf_location: initialCopy?.shelf_location || "",
        purchase_date: initialCopy?.purchase_date || "",
        purchase_price: initialCopy?.purchase_price
          ? String(initialCopy.purchase_price)
          : "",
      });
    }
  }, [isOpen, initialCopy, reset]);

  const handleFormSubmit = (values) => {
    const payload = {
      accession_number: values.accession_number,
      barcode: values.barcode ? values.barcode : null,
      shelf_location: values.shelf_location || "",
      purchase_date: values.purchase_date ? values.purchase_date : null,
      purchase_price: values.purchase_price ? values.purchase_price : null,
    };
    if (!initialCopy) {
      payload.book_id = Number(bookId);
    }
    onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      title={initialCopy ? "Edit Physical Copy" : "Add Physical Copy"}
      size="md"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        <Input
          label="Accession Number"
          required
          placeholder="e.g. ACC-2026-001"
          error={errors.accession_number?.message}
          {...register("accession_number")}
        />
        <Input
          label="Barcode"
          placeholder="Optional barcode"
          error={errors.barcode?.message}
          {...register("barcode")}
        />
        <Input
          label="Shelf Location"
          placeholder="e.g. Rack A-12"
          error={errors.shelf_location?.message}
          {...register("shelf_location")}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Purchase Date"
            type="date"
            error={errors.purchase_date?.message}
            {...register("purchase_date")}
          />
          <Input
            label="Purchase Price"
            type="number"
            step="0.01"
            placeholder="e.g. 499.00"
            error={errors.purchase_price?.message}
            {...register("purchase_price")}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {initialCopy ? "Update Copy" : "Add Copy"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default CopyFormModal;
