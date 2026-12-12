import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ErrorState,
  LoadingSpinner,
  PageHeader,
} from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import UserEditForm from "../components/UserEditForm";
import userService from "../services/userService";

const UserEditPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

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
          setError(extractApiError(err, "Unable to load user."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      await userService.updateUser(id, payload);
      toast.success("User updated successfully.");
      navigate(`/app/users/${id}`);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update user."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit User"
        description="Update user account email and personal name."
        breadcrumb={[
          { label: "User Management", to: "/app/users" },
          ...(userData
            ? [{ label: userData.username, to: `/app/users/${id}` }]
            : []),
          { label: "Edit" },
        ]}
      />

      {loading ? (
        <LoadingSpinner fullHeight label="Loading user..." />
      ) : error ? (
        <ErrorState
          description={error}
          onRetry={() => navigate("/app/users")}
          retryLabel="Back to Users"
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <UserEditForm
            userData={userData}
            onSubmit={handleSubmit}
            onCancel={() => navigate(`/app/users/${id}`)}
            submitting={submitting}
          />
        </div>
      )}
    </div>
  );
};

export default UserEditPage;
