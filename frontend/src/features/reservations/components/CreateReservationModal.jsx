import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import {
  Button,
  Modal,
  SearchInput,
  Select,
  StatusBadge,
} from "../../../components/common";
import useDebounce from "../../../hooks/useDebounce";
import bookService, { extractApiError } from "../../books/services/bookService";
import reservationService from "../services/reservationService";

const reservationSchema = z.object({
  book_id: z
    .string()
    .min(1, "Please select a book to reserve.")
    .refine((val) => /^\d+$/.test(val), "Invalid book selection."),
});

const CreateReservationModal = ({ isOpen, onClose, onCreated }) => {
  const [bookSearch, setBookSearch] = useState("");
  const debouncedSearch = useDebounce(bookSearch, 300);
  const [books, setBooks] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(reservationSchema),
    defaultValues: { book_id: "" },
  });

  const selectedBookId = watch("book_id");
  const selectedBook = books.find((b) => String(b.id) === selectedBookId);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    bookService
      .listBooks({
        search: debouncedSearch || undefined,
        page_size: 30,
      })
      .then((res) => {
        if (active) setBooks(res?.results || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, debouncedSearch]);

  const handleClose = () => {
    setBookSearch("");
    setCreatedResult(null);
    reset({ book_id: "" });
    onClose?.();
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const res = await reservationService.createReservation({
        book_id: Number(values.book_id),
      });
      setCreatedResult(res);
      toast.success("Book reservation created.");
      onCreated?.(res);
    } catch (err) {
      toast.error(extractApiError(err, "Unable to create reservation."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : handleClose}
      title={createdResult ? "Reservation Confirmed" : "Reserve a Book"}
      description={
        createdResult
          ? undefined
          : "Reservations are placed in a FIFO waiting queue when all active copies are currently issued."
      }
      size="md"
    >
      {createdResult ? (
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">
              {createdResult.book?.title}
            </span>
            <StatusBadge status={createdResult.status} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
            <p>
              <strong>Reservation ID:</strong> #{createdResult.id}
            </p>
            <p>
              <strong>Queue Position:</strong> #{createdResult.queue_position}
            </p>
            <p className="text-xs text-slate-500">
              You will be notified when a copy is returned and becomes ready for
              collection.
            </p>
          </div>
          <div className="flex justify-end">
            <Button onClick={handleClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <SearchInput
            value={bookSearch}
            onChange={(e) => setBookSearch(e.target.value)}
            onClear={() => setBookSearch("")}
            placeholder="Search books by title or ISBN..."
          />

          <Select
            label="Select Book"
            required
            placeholder="Choose a book"
            options={books.map((b) => ({
              value: String(b.id),
              label: `${b.title}${b.isbn ? ` (${b.isbn})` : ""}`,
            }))}
            error={errors.book_id?.message}
            {...register("book_id")}
          />

          {selectedBook && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">
                {selectedBook.title}
              </p>
              <p>
                Authors:{" "}
                {(selectedBook.authors_details || [])
                  .map((a) => a.name)
                  .join(", ") || "—"}
              </p>
              <p>Category: {selectedBook.category_details?.name || "—"}</p>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Reservation
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default CreateReservationModal;
