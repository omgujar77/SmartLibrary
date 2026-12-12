import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FileChartColumn, Pencil } from "lucide-react";
import {
  Avatar,
  Button,
  ErrorState,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
} from "../../../components/common";
import { formatDate } from "../../../utils/dateUtils";
import { extractApiError } from "../../books/services/bookService";
import UserStatusActions from "../components/UserStatusActions";
import userService from "../services/userService";

const UserDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadUser = useCallback(() => {
    setLoading(true);
    setError(null);
    userService
      .getUser(id)
      .then((res) => setUserData(res))
      .catch((err) =>
        setError(extractApiError(err, "User not found or unavailable."))
      )
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    let active = true;
    userService
      .getUser(id)
      .then((res) => {
        if (active) {
          setUserData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(extractApiError(err, "User not found or unavailable."));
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
    return <LoadingSpinner fullHeight label="Loading user details..." />;
  }

  if (error || !userData) {
    return (
      <ErrorState
        title="Unable to load user"
        description={error || "The requested user could not be found."}
        onRetry={loadUser}
      />
    );
  }

  const fullName =
    [userData.first_name, userData.last_name].filter(Boolean).join(" ") ||
    userData.username;

  return (
    <div className="space-y-6">
      <PageHeader
        title={fullName}
        description={`@${userData.username} · ${userData.email}`}
        breadcrumb={[
          { label: "User Management", to: "/app/users" },
          { label: fullName },
        ]}
        actions={
          <>
            {userData.role === "STUDENT" && (
              <Button
                variant="outline"
                size="sm"
                icon={FileChartColumn}
                onClick={() =>
                  navigate(`/app/reports/circulation?student_id=${userData.id}`)
                }
              >
                Circulation Report
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={Pencil}
              onClick={() => navigate(`/app/users/${userData.id}/edit`)}
            >
              Edit User
            </Button>
            <UserStatusActions
              targetUser={userData}
              onStatusChanged={(res) =>
                setUserData((prev) => ({
                  ...prev,
                  is_active: res?.is_active,
                }))
              }
            />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={fullName} size="lg" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {fullName}
              </h2>
              <p className="text-xs text-slate-500">@{userData.username}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <StatusBadge status={userData.role} />
                {typeof userData.is_active === "boolean" && (
                  <StatusBadge
                    status={userData.is_active ? "active" : "inactive"}
                  />
                )}
              </div>
            </div>
          </div>

          <dl className="space-y-3 border-t border-slate-100 pt-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{userData.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">First Name</dt>
              <dd className="font-medium text-slate-900">
                {userData.first_name || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Last Name</dt>
              <dd className="font-medium text-slate-900">
                {userData.last_name || "—"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-2">
          {userData.role === "STUDENT" && userData.student_profile && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Student Profile
              </h2>
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Student ID</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.student_profile.student_id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.student_profile.department || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Course</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.student_profile.course || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Year of Study</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.student_profile.year_of_study || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.student_profile.phone || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Enrollment Date</dt>
                  <dd className="font-medium text-slate-900">
                    {formatDate(userData.student_profile.enrollment_date)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Address</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.student_profile.address || "—"}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {userData.role === "LIBRARIAN" && userData.librarian_profile && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Librarian Profile
              </h2>
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Employee ID</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.librarian_profile.employee_id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Designation</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.librarian_profile.designation || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.librarian_profile.phone || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Joining Date</dt>
                  <dd className="font-medium text-slate-900">
                    {formatDate(userData.librarian_profile.joining_date)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Address</dt>
                  <dd className="font-medium text-slate-900">
                    {userData.librarian_profile.address || "—"}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserDetailsPage;
