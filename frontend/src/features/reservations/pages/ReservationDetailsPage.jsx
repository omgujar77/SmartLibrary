import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, XCircle } from "lucide-react";
import {
  Button,
  ErrorState,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
} from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import { formatDateTime } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import QueuePositionDisplay from "../components/QueuePositionDisplay";
import ReservationCancelModal from "../components/ReservationCancelModal";
import reservationService from "../services/reservationService";

const ReservationDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStaff =
    user?.role === "SUPER_ADMIN" || user?.role === "LIBRARIAN";

  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const loadReservation = useCallback(() => {
    setLoading(true);
    setError(null);
    reservationService
      .getReservation(id)
      .then((res) => setReservation(res))
      .catch((err) =>
        setError(extractApiError(err, "Reservation not found or unavailable."))
      )
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    let active = true;
    reservationService
      .getReservation(id)
      .then((res) => {
        if (active) {
          setReservation(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            extractApiError(err, "Reservation not found or unavailable.")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <LoadingSpinner fullHeight label="Loading reservation..." />;
  }

  if (error || !reservation) {
    return (
      <ErrorState
        title="Unable to load reservation"
        description={error || "The requested reservation could not be found."}
        onRetry={loadReservation}
      />
    );
  }

  const canCancel =
    reservation.status === "WAITING" || reservation.status === "READY";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Reservation #${reservation.id}`}
        description={reservation.book?.title || "Reservation Details"}
        breadcrumb={[
          { label: "Reservations", to: "/app/reservations" },
          { label: `#${reservation.id}` },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate("/app/reservations")}
            >
              Back
            </Button>
            {canCancel && (
              <Button
                variant="danger"
                size="sm"
                icon={XCircle}
                onClick={() => setCancelOpen(true)}
              >
                Cancel Reservation
              </Button>
            )}
          </>
        }
      />

      <QueuePositionDisplay reservation={reservation} />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Reservation Information
          </h2>
          <StatusBadge status={reservation.status} />
        </div>

        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Book Title</dt>
            <dd className="font-medium text-slate-900">
              {reservation.book?.title || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">ISBN</dt>
            <dd className="font-medium text-slate-900">
              {reservation.book?.isbn || "—"}
            </dd>
          </div>
          {isStaff && (
            <div>
              <dt className="text-xs text-slate-500">Student</dt>
              <dd className="font-medium text-slate-900">
                {reservation.student?.full_name ||
                  reservation.student?.username}{" "}
                {reservation.student?.student_id
                  ? `(${reservation.student.student_id})`
                  : ""}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-slate-500">Queue Position</dt>
            <dd className="font-medium text-slate-900">
              #{reservation.queue_position}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Assigned Copy</dt>
            <dd className="font-medium text-slate-900">
              {reservation.assigned_copy?.accession_number || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Reserved At</dt>
            <dd className="font-medium text-slate-900">
              {formatDateTime(reservation.reserved_at)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Ready At</dt>
            <dd className="font-medium text-slate-900">
              {formatDateTime(reservation.ready_at)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Hold Expires At</dt>
            <dd className="font-medium text-slate-900">
              {formatDateTime(reservation.expires_at)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Fulfilled At</dt>
            <dd className="font-medium text-slate-900">
              {formatDateTime(reservation.fulfilled_at)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Cancelled At</dt>
            <dd className="font-medium text-slate-900">
              {formatDateTime(reservation.cancelled_at)}
            </dd>
          </div>
        </dl>
      </div>

      <ReservationCancelModal
        isOpen={cancelOpen}
        onClose={() => setCancelOpen(false)}
        reservation={reservation}
        onCancelled={loadReservation}
      />
    </div>
  );
};

export default ReservationDetailsPage;
