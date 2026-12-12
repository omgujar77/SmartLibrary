import { ErrorState, LoadingSpinner } from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import LibrarianDashboard from "./LibrarianDashboard";
import StudentDashboard from "./StudentDashboard";
import SuperAdminDashboard from "./SuperAdminDashboard";

const DashboardPage = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner fullHeight label="Loading dashboard..." />;
  }

  if (user?.role === "SUPER_ADMIN") {
    return <SuperAdminDashboard />;
  }

  if (user?.role === "LIBRARIAN") {
    return <LibrarianDashboard />;
  }

  if (user?.role === "STUDENT") {
    return <StudentDashboard />;
  }

  return (
    <ErrorState
      title="Unsupported Role"
      description="Your account role does not have an assigned dashboard."
    />
  );
};

export default DashboardPage;
