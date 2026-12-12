import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "../components/layout/AppLayout";
import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import AuthorsPage from "../features/books/pages/AuthorsPage";
import BookCopiesPage from "../features/books/pages/BookCopiesPage";
import BookDetailsPage from "../features/books/pages/BookDetailsPage";
import BookFormPage from "../features/books/pages/BookFormPage";
import BooksListPage from "../features/books/pages/BooksListPage";
import CategoriesPage from "../features/books/pages/CategoriesPage";
import PublishersPage from "../features/books/pages/PublishersPage";
import CirculationPage from "../features/circulation/pages/CirculationPage";
import IssueBookPage from "../features/circulation/pages/IssueBookPage";
import OverdueBooksPage from "../features/circulation/pages/OverdueBooksPage";
import DashboardPage from "../features/dashboard/pages/DashboardPage";
import FineDetailsPage from "../features/fines/pages/FineDetailsPage";
import FinesPage from "../features/fines/pages/FinesPage";
import MyFinesPage from "../features/fines/pages/MyFinesPage";
import NotificationDetailsPage from "../features/notifications/pages/NotificationDetailsPage";
import NotificationPreferencesPage from "../features/notifications/pages/NotificationPreferencesPage";
import NotificationsPage from "../features/notifications/pages/NotificationsPage";
import ProfilePage from "../features/profile/pages/ProfilePage";
import ReportDetailPage from "../features/reports/pages/ReportDetailPage";
import ReportsPage from "../features/reports/pages/ReportsPage";
import MyReservationsPage from "../features/reservations/pages/MyReservationsPage";
import ReservationDetailsPage from "../features/reservations/pages/ReservationDetailsPage";
import ReservationsPage from "../features/reservations/pages/ReservationsPage";
import AddLibrarianPage from "../features/users/pages/AddLibrarianPage";
import AddStudentPage from "../features/users/pages/AddStudentPage";
import UserDetailsPage from "../features/users/pages/UserDetailsPage";
import UserEditPage from "../features/users/pages/UserEditPage";
import UsersListPage from "../features/users/pages/UsersListPage";
import NotFoundPage from "../pages/NotFoundPage";
import UnauthorizedPage from "../pages/UnauthorizedPage";
import ProtectedRoute from "./ProtectedRoute";

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Navigate to="/app/dashboard" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Protected app routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route
            element={<ProtectedRoute allowedRoles={["SUPER_ADMIN"]} />}
          >
            <Route path="users" element={<UsersListPage />} />
            <Route path="users/students/new" element={<AddStudentPage />} />
            <Route
              path="users/librarians/new"
              element={<AddLibrarianPage />}
            />
            <Route path="users/:id" element={<UserDetailsPage />} />
            <Route path="users/:id/edit" element={<UserEditPage />} />
          </Route>
          <Route path="books" element={<BooksListPage />} />
          <Route path="books/:id" element={<BookDetailsPage />} />
          <Route
            element={
              <ProtectedRoute allowedRoles={["SUPER_ADMIN", "LIBRARIAN"]} />
            }
          >
            <Route path="books/new" element={<BookFormPage />} />
            <Route path="books/:id/edit" element={<BookFormPage />} />
            <Route path="books/:id/copies" element={<BookCopiesPage />} />
            <Route path="books/categories" element={<CategoriesPage />} />
            <Route path="books/authors" element={<AuthorsPage />} />
            <Route path="books/publishers" element={<PublishersPage />} />
            <Route path="circulation" element={<CirculationPage />} />
            <Route path="circulation/issue" element={<IssueBookPage />} />
            <Route
              path="circulation/overdue"
              element={<OverdueBooksPage />}
            />
          </Route>
          <Route path="reports" element={<ReportsPage />} />
          <Route path="reports/:reportKey" element={<ReportDetailPage />} />
          <Route path="reservations" element={<ReservationsPage />} />
          <Route path="reservations/my" element={<MyReservationsPage />} />
          <Route
            path="reservations/:id"
            element={<ReservationDetailsPage />}
          />
          <Route path="fines" element={<FinesPage />} />
          <Route path="fines/my" element={<MyFinesPage />} />
          <Route path="fines/:id" element={<FineDetailsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route
            path="notifications/preferences"
            element={<NotificationPreferencesPage />}
          />
          <Route
            path="notifications/:id"
            element={<NotificationDetailsPage />}
          />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

export default AppRoutes;
