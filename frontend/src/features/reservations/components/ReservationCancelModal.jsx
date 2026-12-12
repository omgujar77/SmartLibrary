import { useState } from "react";
import toast from "react-hot-toast";
import { ConfirmationDialog } from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import reservationService from "../services/reservationService";

const ReservationCancelModal = ({
  isOpen,
  onClose,
  reservation = null,
  onCancelled,
}) => {
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!reservation?.id) return;
    setSubmitting(true);
    try {
      const res = await reservationService.cancelReservation(reservation.id);
      toast.success("Reservation cancelled successfully.");
      onCancelled?.(res);
      onClose?.();
    } catch (err) {
      toast.error(extractApiError(err, "Unable to cancel reservation."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ConfirmationDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title="Cancel Reservation"
      message={`Are you sure you want to cancel the reservation for "${
        reservation?.book?.title || "this book"
      }"${
        reservation?.status === "READY"
          ? "? Its assigned copy will be released to the next waiting student."
          : "?"
      }`}
      confirmText="Cancel Reservation"
      variant="danger"
      loading={submitting}
    />
  );
};

export default ReservationCancelModal;
