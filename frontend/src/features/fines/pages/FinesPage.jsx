import { LoadingSpinner } from "../../../components/common";
import { useAuth } from "../../../contexts/AuthContext";
import FinesManagementPage from "./FinesManagementPage";
import MyFinesPage from "./MyFinesPage";

const FinesPage = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner fullHeight label="Loading fines..." />;
  }

  if (user?.role === "SUPER_ADMIN" || user?.role === "LIBRARIAN") {
    return <FinesManagementPage />;
  }

  return <MyFinesPage />;
};

export default FinesPage;
