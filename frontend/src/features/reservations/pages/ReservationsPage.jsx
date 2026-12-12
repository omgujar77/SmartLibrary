import { LoadingSpinner } from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import MyReservationsPage from "./MyReservationsPage";
import ReservationsManagementPage from "./ReservationsManagementPage";

const ReservationsPage = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner fullHeight label="Loading reservations..." />;
  }

  if (user?.role === "SUPER_ADMIN" || user?.role === "LIBRARIAN") {
    return <ReservationsManagementPage />;
  }

  return <MyReservationsPage />;
};

export default ReservationsPage;
