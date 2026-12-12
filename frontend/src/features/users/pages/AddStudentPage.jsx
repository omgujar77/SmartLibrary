import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { PageHeader } from "../../../components/common";
import { extractApiError } from "../../books/services/bookService";
import StudentCreateForm from "../components/StudentCreateForm";
import userService from "../services/userService";

const AddStudentPage = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      const created = await userService.createStudent(payload);
      toast.success("Student account created successfully.");
      if (created?.id) {
        navigate(`/app/users/${created.id}`);
      } else {
        navigate("/app/users");
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create student account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Student"
        description="Register a new student account and academic profile."
        breadcrumb={[
          { label: "User Management", to: "/app/users" },
          { label: "Add Student" },
        ]}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <StudentCreateForm
          onSubmit={handleSubmit}
          onCancel={() => navigate("/app/users")}
          submitting={submitting}
        />
      </div>
    </div>
  );
};

export default AddStudentPage;
